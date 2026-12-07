/**
 * Backfill of metadata.checkoutSessionId on Stripe payment events, the key GA4 receives as transaction_id.
 * Dry-run by default (exit 1 if anything would be updated). Pass `--apply` to write.
 * A fresh checkout has no generated Prisma client yet: run `npm run db:generate` first.
 *
 * Usage (from website/):
 *   DATABASE_URL=... STRIPE_SECRET_KEY=sk_live_... npm run db:backfill:checkout-session-ids
 *   DATABASE_URL=... STRIPE_SECRET_KEY=sk_live_... npm run db:backfill:checkout-session-ids -- --limit=10 --apply
 */

import { PaymentEventType, Prisma } from '@/generated/prisma/client';
import {
	resolveStripeCheckoutSessionIdForCharge,
	retrieveStripeCharge,
	retrieveStripeSubscriptionForCharge,
} from '@/integrations/stripe/stripe.integration';
import { prisma } from '@/lib/database/prisma';
import {
	assertDatabaseUrl,
	exitCodeForCreateOnlyScript,
	getDatabaseHost,
	log,
	mapWithConcurrency,
	parseBackfillCliOptions,
	printSummary,
} from '../shared/backfill-shared';

type Summary = {
	seen: number;
	updated: number;
	skippedNonStripeId: number;
	skippedNoSession: number;
	errors: number;
};

type PaymentEventRow = {
	id: string;
	transactionId: string;
};

const createSummary = (): Summary => ({
	seen: 0,
	updated: 0,
	skippedNonStripeId: 0,
	skippedNoSession: 0,
	errors: 0,
});

const assertStripeSecretKey = () => {
	if (!process.env.STRIPE_SECRET_KEY?.startsWith('sk_')) {
		throw new Error('Missing or invalid STRIPE_SECRET_KEY (expected sk_...)');
	}
};

const printBanner = (options: { apply: boolean; limit: number | null; concurrency: number }) => {
	const dbHost = getDatabaseHost(process.env.DATABASE_URL ?? '');

	log('=== Stripe checkout session ID backfill ===');
	log(`Mode: ${options.apply ? 'APPLY (writes enabled)' : 'DRY-RUN (no writes)'}`);
	log(`Stripe key mode: ${process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_') ? 'live' : 'test'}`);
	log(`Database host: ${dbHost}`);
	log(`Limit: ${options.limit ?? 'none'} (newest payment events first)`);
	log(`Concurrency: ${options.concurrency}`);
	log('');
};

const isJsonObject = (value: Prisma.JsonValue): value is Prisma.JsonObject =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

const loadPaymentEventsWithoutCheckoutSessionId = async (limit: number | null): Promise<PaymentEventRow[]> => {
	const paymentEvents = await prisma.paymentEvent.findMany({
		where: { type: PaymentEventType.stripe },
		select: { id: true, transactionId: true, metadata: true },
		orderBy: { createdAt: 'desc' },
	});
	const missing = paymentEvents.filter(
		({ metadata }) => !isJsonObject(metadata) || typeof metadata.checkoutSessionId !== 'string',
	);

	return limit === null ? missing : missing.slice(0, limit);
};

// The unique_transaction_id migration left `legacy_<id>` and `<charge id>_prod_dup_<id>` values that Stripe does not know.
const isStripeChargeId = (transactionId: string): boolean =>
	(transactionId.startsWith('ch_') || transactionId.startsWith('py_')) && !transactionId.includes('_prod_dup_');

const mergeCheckoutSessionId = async (paymentEventId: string, checkoutSessionId: string) => {
	// Read again: the webhook may have rewritten the metadata while this run was calling Stripe.
	const { metadata } = await prisma.paymentEvent.findUniqueOrThrow({
		where: { id: paymentEventId },
		select: { metadata: true },
	});
	if (metadata !== null && !isJsonObject(metadata)) {
		throw new Error('metadata is not a JSON object');
	}

	// Write only while the metadata is still what was read, so a webhook write in between is never overwritten.
	const { count } = await prisma.paymentEvent.updateMany({
		where: { id: paymentEventId, metadata: { equals: metadata ?? Prisma.AnyNull } },
		data: { metadata: { ...metadata, checkoutSessionId } },
	});
	if (count === 0) {
		throw new Error('metadata changed while it was being updated; run the backfill again');
	}
};

const processPaymentEvent = async (apply: boolean, summary: Summary, paymentEvent: PaymentEventRow) => {
	const { id, transactionId } = paymentEvent;
	summary.seen += 1;

	if (!isStripeChargeId(transactionId)) {
		summary.skippedNonStripeId += 1;
		log(`skip non-Stripe id ${transactionId}`);

		return;
	}

	const chargeResult = await retrieveStripeCharge(transactionId);
	if (!chargeResult.success) {
		throw new Error(chargeResult.error);
	}

	const subscriptionResult = await retrieveStripeSubscriptionForCharge(chargeResult.data, {
		failOnInvoiceLookupError: true,
	});
	if (!subscriptionResult.success) {
		throw new Error(subscriptionResult.error);
	}

	const subscriptionId = subscriptionResult.data?.id ?? null;
	const sessionResult = await resolveStripeCheckoutSessionIdForCharge(chargeResult.data, subscriptionId);
	if (!sessionResult.success) {
		throw new Error(sessionResult.error);
	}
	if (!sessionResult.data) {
		summary.skippedNoSession += 1;
		log(`skip no session ${transactionId} (subscription=${subscriptionId ?? 'none'})`);

		return;
	}

	if (apply) {
		await mergeCheckoutSessionId(id, sessionResult.data);
	}

	summary.updated += 1;
	log(
		`${apply ? 'wrote' : 'would write'} ${transactionId} → checkoutSessionId=${sessionResult.data} subscription=${subscriptionId ?? 'none'}`,
	);
};

const main = async () => {
	assertDatabaseUrl();
	assertStripeSecretKey();
	const { apply, limit, concurrency } = parseBackfillCliOptions(process.argv.slice(2));
	printBanner({ apply, limit, concurrency });

	const summary = createSummary();
	const paymentEvents = await loadPaymentEventsWithoutCheckoutSessionId(limit);
	log(`Loaded ${paymentEvents.length} Stripe payment events without checkoutSessionId`);
	log('');

	await mapWithConcurrency(paymentEvents, concurrency, async (paymentEvent) => {
		try {
			await processPaymentEvent(apply, summary, paymentEvent);
		} catch (error) {
			summary.errors += 1;
			log(`error processing ${paymentEvent.transactionId}: ${error instanceof Error ? error.message : String(error)}`);
		}
	});

	printSummary(summary);
	process.exitCode = exitCodeForCreateOnlyScript({ errors: summary.errors, recordsToCreate: summary.updated }, apply);
};

main()
	.catch((error) => {
		console.error(error);
		process.exitCode = 1;
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
