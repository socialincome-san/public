import { FocusSdgs } from '@/components/storyblok/focus/focus-sdgs';
import { getFocusSlug, getFocusTitle } from '@/components/storyblok/focus/focus.utils';
import type { LocalPartnerStory } from '@/components/storyblok/local-partner/local-partner.types';
import { getLocalPartnerSlug } from '@/components/storyblok/local-partner/local-partner.utils';
import { ProgramWallet } from '@/components/storyblok/program/program-wallet';
import { getProgramPortalSlug, getProgramTitle } from '@/components/storyblok/program/program.utils';
import { getWebsiteBasePath, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { resolveWalletPayoutDisplaysAction } from '@/modules/currency-display/currency-display.actions';
import { getPublicLocalPartnersByProgramIdAction } from '@/modules/local-partners/local-partner.actions';
import {
	getProgramSlugByIdAction,
	getPublicProgramStatsByIdAction,
	getPublicTargetFocusesByProgramIdAction,
} from '@/modules/programs/program.actions';
import {
	getFocusesAction,
	getLocalPartnersAction,
	getProgramsAction,
} from '@/modules/storyblok-content/storyblok-content.actions';
import { cn } from '@socialincome/design-system/cn';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

type Props = {
	programId: string;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

type TeaserMetaItem = {
	id: string;
	name: string;
	href?: string;
};

type TeaserMetaRowProps = {
	label: string;
	items: TeaserMetaItem[];
	showDivider?: boolean;
};

const TeaserMetaRow = ({ label, items, showDivider = false }: TeaserMetaRowProps) => (
	<div className={cn('grid gap-3 py-4 sm:grid-cols-[140px_1fr] sm:items-center', showDivider && 'border-border border-t')}>
		<p className="text-muted-foreground text-sm font-medium">{label}</p>
		<div className="flex flex-wrap gap-2">
			{items.map((item) => {
				const badge = <Badge size="lg">{item.name}</Badge>;

				if (!item.href) {
					return <div key={item.id}>{badge}</div>;
				}

				return (
					<Link
						key={item.id}
						href={item.href}
						className="focus-visible:outline-foreground rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
					>
						{badge}
					</Link>
				);
			})}
		</div>
	</div>
);

export const CampaignProgramTeaser = async ({ programId, lang, currency }: Props) => {
	const programSlugResult = await getProgramSlugByIdAction(programId);
	if (!programSlugResult.success) {
		return null;
	}

	const programPortalSlug = programSlugResult.data;
	const [
		programsResult,
		statsResult,
		targetFocusesResult,
		localPartnersResult,
		focusStoriesResult,
		localPartnerStoriesResult,
		t,
		tCommon,
	] = await Promise.all([
		getProgramsAction(lang),
		getPublicProgramStatsByIdAction(programId),
		getPublicTargetFocusesByProgramIdAction(programId),
		getPublicLocalPartnersByProgramIdAction(programId),
		getFocusesAction(lang),
		getLocalPartnersAction(lang),
		getTranslations('website-campaign'),
		getTranslations('website-common'),
	]);
	if (!programsResult.success) {
		return null;
	}

	const program = programsResult.data.find(
		(programStory) => getProgramPortalSlug(programStory.content) === programPortalSlug,
	);
	if (!program) {
		return null;
	}

	const targetFocuses = targetFocusesResult.success ? targetFocusesResult.data : [];
	const focusStoriesByPortalSlug = new Map(
		(focusStoriesResult.success ? focusStoriesResult.data : []).map((focusStory) => [
			focusStory.content.portalSlug.trim(),
			focusStory,
		]),
	);
	const focuses = targetFocuses.map((focus) => {
		const focusStory = focusStoriesByPortalSlug.get(focus.slug);

		return {
			id: focus.id,
			name: focusStory ? getFocusTitle(focusStory.content) : focus.name,
			sdgs: focusStory?.content.sdgs ?? [],
			href: focusStory ? `${getWebsiteBasePath(lang, currency)}/focuses/${getFocusSlug(focusStory)}` : undefined,
		};
	});
	const localPartnerStoriesByPortalSlug = new Map(
		(localPartnerStoriesResult.success ? localPartnerStoriesResult.data : [])
			.map((localPartnerStory) => {
				const portalSlug = localPartnerStory.content.portalSlug?.trim();

				return portalSlug ? ([portalSlug, localPartnerStory] as const) : null;
			})
			.filter((entry): entry is readonly [string, LocalPartnerStory] => entry !== null),
	);
	const localPartners = (localPartnersResult.success ? localPartnersResult.data : []).map((localPartner) => {
		const localPartnerStory = localPartnerStoriesByPortalSlug.get(localPartner.slug);

		return {
			id: localPartner.id,
			name: localPartner.name,
			href: localPartnerStory
				? `${getWebsiteBasePath(lang, currency)}/local-partners/${getLocalPartnerSlug(localPartnerStory)}`
				: undefined,
		};
	});
	const sdgValues = focuses.flatMap(({ sdgs }) => sdgs);
	const hasFocuses = focuses.length > 0;
	const hasLocalPartners = localPartners.length > 0;
	const hasSdgs = sdgValues.length > 0;
	const programDescription = program.content.description.trim();
	const stats = statsResult.success ? statsResult.data : undefined;
	const walletDisplaysResult = stats
		? await resolveWalletPayoutDisplaysAction({
				payouts: [
					{
						totalPayoutsSum: stats.totalPayoutsSum,
						totalPayoutsSumChf: stats.totalPayoutsSumChf,
						payoutCurrency: stats.payoutCurrency,
					},
				],
				displayCurrency: currency,
			})
		: null;

	return (
		<BlockWrapper marginTop="lg" marginBottom="lg">
			<section className="bg-card grid gap-8 rounded-2xl p-6 shadow-sm md:grid-cols-[minmax(0,4fr)_minmax(280px,2fr)] md:gap-12 md:p-3 md:pl-10">
				<div className="min-w-0 py-8">
					<p className="text-muted-foreground text-sm font-medium">{t('campaign.program-teaser.heading')}</p>
					<h2 className="text-foreground mt-3 text-4xl leading-tight font-bold text-pretty">
						{getProgramTitle(program.content)}
					</h2>
					{programDescription ? (
						<p className="text-muted-foreground mt-5 max-w-2xl text-base leading-7">{programDescription}</p>
					) : null}
					{hasFocuses || hasLocalPartners || hasSdgs ? (
						<div className="border-border mt-8 border-y">
							{hasFocuses ? <TeaserMetaRow label={t('campaign.program-teaser.focus-areas')} items={focuses} /> : null}
							{hasLocalPartners ? (
								<TeaserMetaRow
									label={t('campaign.program-teaser.local-partners')}
									items={localPartners}
									showDivider={hasFocuses}
								/>
							) : null}
							{hasSdgs ? (
								<div className={hasFocuses || hasLocalPartners ? 'border-border border-t' : undefined}>
									<FocusSdgs
										values={sdgValues}
										label={tCommon('focuses-page.sdgs')}
										layout="row"
										lang={lang}
										currency={currency}
									/>
								</div>
							) : null}
						</div>
					) : null}
				</div>
				{/* Grid, not flex: only a grid lets min-h-min grow past the cap when the wallet content is taller */}
				<div className="grid h-full w-full min-w-0 md:max-h-[32rem] md:min-h-min">
					<ProgramWallet
						program={program}
						stats={stats}
						walletDisplay={walletDisplaysResult?.success ? walletDisplaysResult.data[0] : undefined}
						lang={lang}
						currency={currency}
					/>
				</div>
			</section>
		</BlockWrapper>
	);
};
