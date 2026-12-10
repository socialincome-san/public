import {
	LetterImage,
	LetterList,
	LetterListItem,
	LetterParagraph,
	LetterSourceLink,
	LetterSubheading,
	imageBaseUrl,
	websiteUrl,
} from './letter-layout';
import {
	NewsletterWelcomeLetter,
	createEmailTranslator,
	highlight,
	strong,
	type NewsletterWelcomeInput,
} from './newsletter-welcome-letter';
import { renderEmail, type RenderedEmailContent } from './render-email';

const incomeSourceUrl = 'https://en.wikipedia.org/wiki/List_of_countries_by_GDP_(nominal)_per_capita';

export const renderNewsletterWelcome2 = (input: NewsletterWelcomeInput): Promise<RenderedEmailContent> => {
	const { firstName } = input;
	const t = createEmailTranslator(input);

	return renderEmail(
		t('newsletter-welcome-2.subject'),
		<NewsletterWelcomeLetter
			{...input}
			preview={
				firstName ? t('newsletter-welcome-2.preview', { name: firstName }) : t('newsletter-welcome-2.preview-without-name')
			}
			title={t('newsletter-welcome-2.title')}
		>
			<LetterParagraph>{t.rich('newsletter-welcome-2.question', { highlight })}</LetterParagraph>
			<LetterList>
				<LetterListItem>{t.rich('newsletter-welcome-2.born-lucky', { b: strong })}</LetterListItem>
				<LetterListItem>{t.rich('newsletter-welcome-2.dare-to-care', { b: strong })}</LetterListItem>
				<LetterListItem>{t.rich('newsletter-welcome-2.now-not-later', { b: strong })}</LetterListItem>
				<LetterListItem>{t.rich('newsletter-welcome-2.self-fulfillment', { b: strong })}</LetterListItem>
			</LetterList>
			<LetterParagraph>{t.rich('newsletter-welcome-2.in-short', { b: strong })}</LetterParagraph>
			<LetterImage
				src={`${imageBaseUrl}/bus-in-the-rain.gif`}
				href={websiteUrl}
				alt={t('newsletter-welcome-2.website-alt')}
			/>
			<LetterSubheading>{t('newsletter-welcome-2.involved-title')}</LetterSubheading>
			<LetterParagraph>{t('newsletter-welcome-2.involved')}</LetterParagraph>
			<LetterParagraph>
				{t.rich('newsletter-welcome-2.insignificant', {
					highlight,
					source: (chunks) => <LetterSourceLink href={incomeSourceUrl}>{chunks}</LetterSourceLink>,
				})}
			</LetterParagraph>
		</NewsletterWelcomeLetter>,
	);
};
