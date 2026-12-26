import { BlockButton, hasBlockButton } from '@/components/content-blocks/block-button';
import { blockMargins } from '@/components/content-blocks/block-margins';
import { WIDE_BREAKOUT_CLASSES } from '@/components/storyblok/journal/rich-text/image-with-caption';
import type { SelectionFunnel } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getWebsitePublicPath } from '@/lib/storyblok/storyblok-paths';
import { formatCompactNumberLocale } from '@/lib/utils/string-utils';
import { getSelectionFunnelStatsAction } from '@/modules/transparency/transparency.actions';
import { cn } from '@socialincome/design-system/cn';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import { SelectionFunnel as SelectionFunnelView } from '@socialincome/design-system/data-display/selection-funnel/selection-funnel';
import { PeopleIcon } from '@socialincome/design-system/icons/custom-icons/custom-icons';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';
import NextLink from 'next/link';
import Markdown from 'react-markdown';

type Props = {
	blok: SelectionFunnel;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// On a page the block has margins of its own, in a journal article it sits in the text column
	placement?: 'page' | 'article';
};

// The map shows seven stages; further steps would have no picture
const MAX_STEPS = 7;

// Nothing records communities yet; on average a local partner nominates this many
const COMMUNITIES_PER_PARTNER = 1.4;

// What editors may write in braces, as in {poolCount}
const COUNT_KEYS = [
	'partnerCount',
	'communityCount',
	'candidateCount',
	'poolCount',
	'recipientCount',
	'programCount',
] as const;
type CountKey = (typeof COUNT_KEYS)[number];

const PLACEHOLDER_REGEX = new RegExp(`\\{(${COUNT_KEYS.join('|')})\\}`, 'g');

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

export const SelectionFunnelBlock = async ({ blok, lang, currency, placement = 'page' }: Props) => {
	const steps = (blok.steps ?? []).slice(0, MAX_STEPS);
	if (steps.length === 0) {
		return null;
	}

	const [statsResult, t] = await Promise.all([getSelectionFunnelStatsAction(lang), getTranslations('website-common')]);
	const stats = statsResult.success ? statsResult.data : null;
	const poolCount = pickCount(stats?.poolCount, blok.poolCount);
	const recipientCount = pickCount(stats?.recipientCount, blok.recipientCount);
	const counts: Record<CountKey, number | null> = {
		partnerCount: pickCount(stats?.partnerCount, blok.partnerCount),
		communityCount: pickCount(
			stats?.partnerCount ? Math.round(stats.partnerCount * COMMUNITIES_PER_PARTNER) : null,
			blok.communityCount,
		),
		// Everyone who was ever a candidate: those still in the pool and those the draw has picked since
		candidateCount: poolCount !== null && recipientCount !== null ? poolCount + recipientCount : null,
		poolCount,
		recipientCount,
		programCount: pickCount(stats?.programCount, blok.programCount),
	};
	// German follows Swiss conventions: 1’200
	const locale = lang === 'de' ? 'de-CH' : lang;
	const format = new Intl.NumberFormat(locale);
	const regionNames = new Intl.DisplayNames(lang, { type: 'region' });
	const listFormat = new Intl.ListFormat(lang);
	// Editors type country codes ("SL, GH, LR"); the card shows their flags and reads out their names
	const flagsOf = (countryCodes = '') => {
		const codes = countryCodes.split(/[^A-Za-z]+/).filter((code) => code.length === 2);

		const countries = codes.map((code) => ({
			code: code.toLowerCase(),
			name: regionNames.of(code.toUpperCase()) ?? code,
		}));

		return countries.length > 0 ? { countries, label: listFormat.format(countries.map(({ name }) => name)) } : undefined;
	};
	const spokenLabel = (index: number) =>
		[steps[index].name, flagsOf(steps[index].countryCodes)?.label].filter(Boolean).join(' ');
	// Editors write {poolCount} and the like into the texts; a number nobody knows keeps its placeholder, so they see it
	const fill = (text = '') =>
		text.replace(PLACEHOLDER_REGEX, (placeholder, key: string) => {
			const countKey = COUNT_KEYS.find((candidate) => candidate === key);
			const count = countKey ? counts[countKey] : null;

			return count === null ? placeholder : format.format(count);
		});

	// For the bar behind a step: the live count when the number is one of the placeholders, else what editors typed
	const valueOf = ({ number = '', value }: (typeof steps)[number]) => {
		const countKey = COUNT_KEYS.find((candidate) => number.trim() === `{${candidate}}`);

		return (countKey ? counts[countKey] : null) ?? pickCount(null, value) ?? undefined;
	};

	// From a million on, a short form for the row of steps, where the number as written may take two lines: 8.3B,
	// 8.3 Mrd., 8,3 Md, 8,3 Mld
	const shortNumberOf = (step: (typeof steps)[number]) => {
		const value = valueOf(step);

		return value !== undefined && value >= 1_000_000 ? formatCompactNumberLocale(value, locale) : undefined;
	};

	// A step's button, as in other blocks: it follows its link or opens a form such as the donation form
	const actionOf = ({ button, buttonAction }: (typeof steps)[number]) =>
		!blok.hideFooter && hasBlockButton(button?.[0], buttonAction, lang, currency) ? (
			<BlockButton button={button?.[0]} action={buttonAction} variant="secondary" lang={lang} currency={currency} />
		) : undefined;

	// Markdown, so a word can link somewhere: [donations](/get-involved) leads to that page in the visitor's language
	const renderText = (text: string) => (
		<Markdown
			components={{
				p: ({ children }) => <>{children}</>,
				a: ({ href = '', children }) =>
					href.startsWith('/') ? (
						<NextLink href={getWebsitePublicPath(lang, currency, href.replace(/^\/+/, ''))}>{children}</NextLink>
					) : (
						<a href={href} target="_blank" rel="noopener noreferrer">
							{children}
						</a>
					),
			}}
		>
			{text}
		</Markdown>
	);

	// `Backticks` in the title mark a badge, e.g. the number of recipients
	const renderTitle = (title: string) => (
		<Markdown
			components={{
				p: ({ children }) => <>{children}</>,
				code: ({ children }) => (
					<Badge variant="gradient-outline" size="xl">
						<PeopleIcon />
						{children}
					</Badge>
				),
			}}
		>
			{title}
		</Markdown>
	);

	const funnel = (
		<SelectionFunnelView
			cardTitle={blok.cardTitle ? renderTitle(fill(blok.cardTitle)) : undefined}
			cardText={blok.cardText ? renderText(fill(blok.cardText)) : undefined}
			stepPrefix={blok.stepPrefix}
			steps={steps.map((step, index) => ({
				label: step.name,
				number: fill(step.number),
				shortNumber: shortNumberOf(step),
				value: valueOf(step),
				text: blok.hideFooter || !step.text ? undefined : renderText(fill(step.text)),
				action: actionOf(step),
				source: step.source,
				sourceNote: step.sourceNote,
				flags: flagsOf(step.countryCodes),
				nextLabel: steps[index + 1] ? t('selection-funnel.next', { name: spokenLabel(index + 1) }) : undefined,
			}))}
			labels={{
				previous: t('selection-funnel.previous'),
				next: t('selection-funnel.next-step'),
				startOver: t('selection-funnel.start-over'),
				pool: t('selection-funnel.pool'),
				candidates: t('selection-funnel.candidates'),
				recipients: t('selection-funnel.recipients'),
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
