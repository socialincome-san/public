import { renderToStaticMarkup } from 'react-dom/server';
import { JournalArticleList } from './journal-article-list';

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

jest.mock('@/lib/hooks/use-is-mobile', () => ({ useIsMobile: () => false }));

jest.mock('./article-card', () => ({ JournalArticleCard: () => null }));

test('renders the count and the search, without article type filters', () => {
	const markup = renderToStaticMarkup(
		<JournalArticleList articles={[]} initialQuery="" lang="en" currency="USD" videoLabel="Video" />,
	);

	expect(markup).toContain('overview.article-count');
	expect(markup).toContain('overview.search');
	expect(markup).not.toContain('<a');
});
