import { blockMargins } from '@/components/content-blocks/block-margins';
import { WIDE_BREAKOUT_CLASSES } from '@/components/storyblok/journal/rich-text/image-with-caption';
import type { SelectionFunnel } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { getSelectionFunnelStatsAction } from '@/modules/transparency/transparency.actions';
import type { SelectionFunnelStats } from '@/modules/transparency/transparency.types';
import { cn } from '@socialincome/design-system/cn';
import { SelectionFunnel as SelectionFunnelView } from '@socialincome/design-system/data-display/selection-funnel/selection-funnel';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

type Props = {
	blok: SelectionFunnel;
	lang: WebsiteLanguage;
	// On a page the block has margins of its own, in a journal article it sits in the text column
	placement?: 'page' | 'article';
};

// The map shows seven stages; further steps would have no picture
const MAX_STEPS = 7;

// The map's countries, in the order of the title; the fourth step shows them as flags after its name
const COUNTRY_CODES = ['SL', 'GH', 'LR'];
const COUNTRIES_STEP = 3;

// Nothing records communities, so editors type that number in
type CountKey = keyof SelectionFunnelStats | 'communityCount';

const PLACEHOLDER_REGEX = /\{(partnerCount|communityCount|poolCount|recipientCount|programCount)\}/g;

const isCountKey = (key: string): key is CountKey =>
	key === 'partnerCount' ||
	key === 'communityCount' ||
	key === 'poolCount' ||
	key === 'recipientCount' ||
	key === 'programCount';

// A live number of 0 means the data is missing rather than that nobody is there, so the editor's number stands in
const pickCount = (live: number | null | undefined, fallback: string | undefined) => {
	if (live !== null && live !== undefined && live > 0) {
		return live;
	}
	// Editors may type a separator, as in 1,200 or 1'200
	const digits = fallback?.replace(/\D/g, '') ?? '';
	const number = Number(digits);

	return digits !== '' && number > 0 ? number : null;
};

export const SelectionFunnelBlock = async ({ blok, lang, placement = 'page' }: Props) => {
	const steps = (blok.steps ?? []).slice(0, MAX_STEPS);
	if (steps.length === 0) {
		return null;
	}

	const [statsResult, t] = await Promise.all([getSelectionFunnelStatsAction(), getTranslations('website-common')]);
	const stats = statsResult.success ? statsResult.data : null;
	const counts: Record<CountKey, number | null> = {
		partnerCount: pickCount(stats?.partnerCount, blok.partnerCount),
		communityCount: pickCount(null, blok.communityCount),
		poolCount: pickCount(stats?.poolCount, blok.poolCount),
		recipientCount: pickCount(stats?.recipientCount, blok.recipientCount),
		programCount: pickCount(stats?.programCount, blok.programCount),
	};
	const format = new Intl.NumberFormat(lang);
	const regionNames = new Intl.DisplayNames(lang, { type: 'region' });
	const countries = COUNTRY_CODES.map((code) => ({ code: code.toLowerCase(), name: regionNames.of(code) ?? code }));
	// The flags stand for the country names on screen; the next button reads them out
	const spokenName = (index: number) =>
		index === COUNTRIES_STEP
			? `${steps[index].name} ${new Intl.ListFormat(lang).format(countries.map(({ name }) => name))}`
			: steps[index].name;
	// Editors write {poolCount} and the like into the texts; a number nobody knows keeps its placeholder, so they see it
	const fill = (text = '') =>
		text.replace(PLACEHOLDER_REGEX, (placeholder, key: string) => {
			const count = isCountKey(key) ? counts[key] : null;

			return count === null ? placeholder : format.format(count);
		});

	const funnel = (
		<SelectionFunnelView
			title={blok.heading}
			description={blok.intro}
			appearance={blok.appearance === 'light' ? 'light' : 'dark'}
			countries={countries}
			steps={steps.map((step, index) => ({
				name: step.name,
				number: fill(step.number),
				title: fill(step.title),
				text: fill(step.text),
				nextLabel: steps[index + 1] ? t('selection-funnel.next', { name: spokenName(index + 1) }) : undefined,
			}))}
			labels={{
				previous: t('selection-funnel.previous'),
				next: t('selection-funnel.next-step'),
				startOver: t('selection-funnel.start-over'),
				programs: t('selection-funnel.programs'),
			}}
		/>
	);

	if (placement === 'article') {
		// `not-prose` keeps the article's text styles off the card
		return (
			<div className={cn('not-prose my-10', blok.wide && WIDE_BREAKOUT_CLASSES)} {...storyblokEditable(blok)}>
				{funnel}
			</div>
		);
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{funnel}
		</BlockWrapper>
	);
};
