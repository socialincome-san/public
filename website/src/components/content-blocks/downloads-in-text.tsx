import { DownloadsBlock } from '@/components/content-blocks/downloads';
import { getStoryUuids } from '@/components/content-blocks/overview-grid.utils';
import type { Downloads } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getDocumentsByUuidsAction } from '@/modules/storyblok-content/storyblok-content.actions';

type Props = {
	blok: Downloads;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

/** The Downloads block inside a running text, i.e. a text block or a journal article */
export const DownloadsInText = async ({ blok, lang, currency }: Props) => {
	// Journal articles are loaded without resolving the documents, so they arrive as uuids
	const uuids = getStoryUuids(blok.documents);
	const documentsResult = uuids.length ? await getDocumentsByUuidsAction({ language: lang, values: uuids }) : undefined;
	if (!documentsResult?.success || !documentsResult.data.length) {
		return null;
	}

	return (
		// `not-prose` keeps the article's text styles off the list. The page spacing and width of the block are reset.
		<div className="not-prose my-8 text-left [&>*]:m-0 [&>*]:w-full [&>*]:max-w-none [&>*]:px-0">
			<DownloadsBlock
				// The filters live in the URL, where they would also change other lists of the page
				blok={{ ...blok, documents: documentsResult.data, showFilters: false }}
				lang={lang}
				currency={currency}
			/>
		</div>
	);
};
