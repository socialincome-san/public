import type { AnySearchParams } from '@/app/page-props';
import { blockMargins } from '@/components/content-blocks/block-margins';
import { JournalTypeTiles } from '@/components/storyblok/journal/journal-type-tiles';
import { loadJournalOverview } from '@/components/storyblok/journal/load-journal-overview';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { Suspense } from 'react';

// Mirrors the `journalArticleTypeFilter` component in Storyblok. Replace it with the generated type the next time
// the Storyblok types are regenerated.
export type JournalArticleTypeFilterBlok = {
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'journalArticleTypeFilter';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

type Props = {
	blok: JournalArticleTypeFilterBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams?: Promise<AnySearchParams>;
};

const TilesForSearchParams = async ({ lang, currency, searchParams }: Omit<Props, 'blok'>) => {
	const result = await loadJournalOverview(lang, currency, (await searchParams) ?? {});

	return result.success ? <JournalTypeTiles overview={result.data} lang={lang} currency={currency} /> : null;
};

export const JournalArticleTypeFilterBlock = ({ blok, lang, currency, searchParams }: Props) => (
	<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
		<Suspense>
			<TilesForSearchParams lang={lang} currency={currency} searchParams={searchParams} />
		</Suspense>
	</BlockWrapper>
);
