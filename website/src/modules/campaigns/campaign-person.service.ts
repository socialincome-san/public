import { Currency } from '@/generated/prisma/enums';
import type { WebsiteCurrency } from '@/lib/i18n/utils';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { getWebsitePathTailFromStoryblokSlug, getWebsitePublicPath } from '@/lib/storyblok/storyblok-paths';
import { getLatestRateForCurrency } from '@/modules/exchange-rates/exchange-rate.service';
import { getCampaigns } from '@/modules/storyblok-content/storyblok-content.cache';
import * as campaignRepository from './campaign.repository.read';
import { campaignOwnersSchema } from './campaign.schemas';
import { getCampaignsForCmsJoin } from './campaign.service';
import type { PersonCampaigns } from './campaign.types';

const isOwnedBy = (owners: unknown, personUuid: string) => {
	const parsed = campaignOwnersSchema.safeParse(owners);

	return parsed.success && parsed.data.some((owner) => (typeof owner === 'string' ? owner : owner.uuid) === personUuid);
};

const getRaisedAmount = async (campaignIds: string[], currency: WebsiteCurrency): Promise<Result<number>> => {
	const [campaigns, rateResult] = await Promise.all([
		campaignRepository.findCampaignsForPublicStats(campaignIds),
		currency === Currency.CHF ? resultOk({ rate: 1 }) : getLatestRateForCurrency(currency),
	]);
	if (!rateResult.success) {
		return rateResult;
	}
	const { rate } = rateResult.data;
	if (!Number.isFinite(rate) || rate <= 0) {
		return resultFail('Invalid exchange rate.');
	}
	const raisedChf = campaigns
		.flatMap(({ contributions, additionalAmountChf }) => [
			Number(additionalAmountChf ?? 0),
			...contributions.map(({ amountChf }) => Number(amountChf)),
		])
		.reduce((sum, amount) => sum + amount, 0);

	return resultOk(raisedChf * rate);
};

/** The listed campaigns a person owns, running ones first, and what they raised together in the given currency. */
export const getPersonCampaigns = async (
	personUuid: string,
	language: string,
	currency: WebsiteCurrency,
): Promise<Result<PersonCampaigns>> => {
	try {
		const storiesResult = await getCampaigns(language);
		if (!storiesResult.success) {
			return resultFail('Could not load the person campaigns.');
		}
		const stories = storiesResult.data.filter((story) => isOwnedBy(story.content.owners, personUuid));
		if (stories.length === 0) {
			return resultOk({ raisedAmount: 0, items: [] });
		}

		const campaignsResult = await getCampaignsForCmsJoin({ activity: 'all' });
		if (!campaignsResult.success) {
			return resultFail('Could not load the person campaigns.');
		}
		const campaignsBySlug = new Map(campaignsResult.data.map((campaign) => [campaign.slug, campaign]));
		const owned = stories
			.flatMap((story) => {
				const campaign = campaignsBySlug.get(story.content.portalSlug?.trim());

				return campaign ? [{ story, campaign }] : [];
			})
			.sort(
				(a, b) =>
					Number(b.campaign.isActive) - Number(a.campaign.isActive) ||
					b.campaign.endDate.getTime() - a.campaign.endDate.getTime(),
			);
		if (owned.length === 0) {
			return resultOk({ raisedAmount: 0, items: [] });
		}

		const raisedResult = await getRaisedAmount(
			owned.map(({ campaign }) => campaign.id),
			currency,
		);
		if (!raisedResult.success) {
			return resultFail('Could not load the person campaigns.');
		}

		return resultOk({
			raisedAmount: raisedResult.data,
			items: owned.map(({ story, campaign }) => ({
				id: campaign.id,
				title: story.content.title.trim() || campaign.slug,
				href: getWebsitePublicPath(language, currency, getWebsitePathTailFromStoryblokSlug(story.full_slug)),
				isActive: campaign.isActive,
			})),
		});
	} catch (error) {
		console.error('Could not load the person campaigns', { personUuid, error });

		return resultFail('Could not load the person campaigns.');
	}
};
