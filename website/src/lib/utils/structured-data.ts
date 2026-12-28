import { WEBSITE_ORIGIN } from '@/lib/utils/metadata-image';

const organization = {
	'@type': 'NGO',
	'@id': `${WEBSITE_ORIGIN}/#organization`,
	name: 'Social Income',
	url: WEBSITE_ORIGIN,
	logo: `${WEBSITE_ORIGIN}/assets/logos_si/logo_color@2x.png`,
};

export const getOrganizationStructuredData = (sameAs: string[]) => ({
	'@context': 'https://schema.org',
	...organization,
	...(sameAs.length > 0 ? { sameAs } : {}),
});

export const getWebPageStructuredData = (page: { url: string; name: string; description?: string; inLanguage: string }) => ({
	'@context': 'https://schema.org',
	'@type': 'WebPage',
	url: page.url,
	name: page.name,
	...(page.description ? { description: page.description } : {}),
	inLanguage: page.inLanguage,
	// The home page describes the organization, so other pages only point to it.
	publisher: { '@id': organization['@id'] },
});

export const getArticleStructuredData = (article: {
	url: string;
	headline: string;
	description?: string;
	image: string;
	datePublished: string;
	dateModified: string;
	authors: { name: string; url: string }[];
}) => ({
	'@context': 'https://schema.org',
	'@type': 'Article',
	mainEntityOfPage: article.url,
	headline: article.headline,
	...(article.description ? { description: article.description } : {}),
	image: [article.image],
	...(article.datePublished ? { datePublished: article.datePublished } : {}),
	...(article.dateModified ? { dateModified: article.dateModified } : {}),
	author: article.authors.map((author) => ({ '@type': 'Person', ...author })),
	publisher: organization,
});

export type FaqStructuredDataItem = {
	question: string;
	answer: string;
};

export const getFaqPageStructuredData = (items: FaqStructuredDataItem[]) => ({
	'@context': 'https://schema.org',
	'@type': 'FAQPage',
	mainEntity: items.map((item) => ({
		'@type': 'Question',
		name: item.question,
		acceptedAnswer: {
			'@type': 'Answer',
			text: item.answer,
		},
	})),
});
