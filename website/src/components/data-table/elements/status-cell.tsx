'use client';

import { CellType } from '@/components/data-table/elements/types';
import { ContributionStatus, PayoutStatus, SubscriptionStatus, SurveyStatus } from '@/generated/prisma/enums';

import { BooleanBadge } from '@/components/badges/boolean-badge';
import { CampaignStatusBadge } from '@/components/badges/campaign-status-badge';
import { ContributionStatusBadge } from '@/components/badges/contribution-status-badge';
import { PayoutStatusBadge } from '@/components/badges/payout-status-badge';
import { RecipientStatusBadge } from '@/components/badges/recipient-status-badge';
import { SubscriptionStatusBadge } from '@/components/badges/subscription-status-badge';
import { SurveyStatusBadge } from '@/components/badges/survey-status-badge';
import type { RecipientLifecycleStatus } from '@/modules/recipients/recipient.types';
import type { RowData } from '@tanstack/react-table';

const RECIPIENT_LIFECYCLE_STATUSES = [
	'future',
	'active',
	'suspended',
	'interrupted',
	'completed',
] as const satisfies readonly RecipientLifecycleStatus[];

const isOneOf = <T extends string>(options: readonly T[], value: unknown): value is T =>
	options.some((option) => option === value);

type StatusVariant = 'contribution' | 'payout' | 'recipient' | 'survey' | 'campaign' | 'subscription' | 'boolean';

type Props<TData extends RowData, TValue> = CellType<TData, TValue> & {
	variant: StatusVariant;
	label?: string;
};

export const StatusCell = <TData extends RowData, TValue>({ ctx, variant, label }: Props<TData, TValue>) => {
	const value = ctx.getValue();

	switch (variant) {
		case 'contribution':
			return isOneOf(Object.values(ContributionStatus), value) ? <ContributionStatusBadge status={value} /> : null;
		case 'payout':
			return isOneOf(Object.values(PayoutStatus), value) ? <PayoutStatusBadge status={value} /> : null;
		case 'recipient':
			return isOneOf(RECIPIENT_LIFECYCLE_STATUSES, value) ? <RecipientStatusBadge status={value} /> : null;
		case 'survey':
			return isOneOf(Object.values(SurveyStatus), value) ? <SurveyStatusBadge status={value} /> : null;
		case 'campaign':
			return <CampaignStatusBadge status={!!value} />;
		case 'subscription':
			return isOneOf(Object.values(SubscriptionStatus), value) ? (
				<SubscriptionStatusBadge status={value} label={label ?? value} />
			) : null;
		case 'boolean':
			return <BooleanBadge value={!!value} />;
		default:
			return null;
	}
};
