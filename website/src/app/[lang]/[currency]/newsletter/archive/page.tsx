import type { DefaultLayoutProps } from '@/app/[lang]/[currency]';
import {
	formatNewsletterDate,
	getNewsletterArchiveEntries,
} from '@/app/[lang]/[currency]/newsletter/archive/newsletter-archive';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { ShowMoreToggle } from '@socialincome/design-system/actions/show-more-toggle/show-more-toggle';
import { LinkCard } from '@socialincome/design-system/data-display/link-card/link-card';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { PageIntro } from '@socialincome/design-system/layout/page-intro/page-intro';
import { getTranslations } from 'next-intl/server';

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = toWebsiteLanguage((await params).lang);
	const t = await getTranslations({ locale: lang, namespace: 'website-newsletter' });

	return getPageMetadata(lang, 'newsletter/archive', {
		title: t('archive.title'),
		description: t('archive.description'),
	});
};

export default async function NewsletterArchivePage({ params }: DefaultLayoutProps) {
	const { lang: langSegment, currency } = await params;
	const lang = toWebsiteLanguage(langSegment);
	const [entries, t] = await Promise.all([
		getNewsletterArchiveEntries(),
		getTranslations({ locale: lang, namespace: 'website-newsletter' }),
	]);
	const archivePath = `${getWebsiteBasePath(lang, toWebsiteCurrency(currency))}/newsletter/archive`;

	return (
		<BlockWrapper marginTop="lg" marginBottom="lg">
			<div className="flex w-full flex-col gap-8">
				<PageIntro title={t('archive.title')} description={t('archive.description')} />
				<ShowMoreToggle
					layout="grid"
					initialCount={12}
					showMoreLabel={t('archive.show-all', { count: entries.length })}
					showLessLabel={t('archive.show-fewer')}
				>
					{entries.map((entry) => (
						<LinkCard
							key={entry.id}
							title={entry.title}
							description={formatNewsletterDate(entry.id, lang)}
							href={`${archivePath}/${entry.id}`}
						/>
					))}
				</ShowMoreToggle>
			</div>
		</BlockWrapper>
	);
}
