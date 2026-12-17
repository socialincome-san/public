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
import { renderEmail, type RenderedEmailContent } from './render-email';
import { WelcomeLetter, createEmailTranslator, highlight, strong, type WelcomeLetterInput } from './welcome-letter';

const incomeSourceUrl = 'https://data.worldbank.org/indicator/NY.GNP.PCAP.CD?locations=SL';

export const renderNewsletterWelcome2 = (input: WelcomeLetterInput): Promise<RenderedEmailContent> => {
	const { firstName } = input;
	const t = createEmailTranslator(input);

	return renderEmail(
		t('newsletter-welcome-2.subject'),
		<WelcomeLetter
			{...input}
			step={2}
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
		</WelcomeLetter>,
	);
};
