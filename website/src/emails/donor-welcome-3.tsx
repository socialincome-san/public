import {
	LetterButton,
	LetterImage,
	LetterParagraph,
	LetterSubheading,
	LetterTestimonial,
	imageBaseUrl,
	websiteUrl,
} from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';
import { WelcomeLetter, createEmailTranslator, highlight, linkTo, type WelcomeLetterInput } from './welcome-letter';

export const renderDonorWelcome3 = (input: WelcomeLetterInput): Promise<RenderedEmailContent> => {
	const { language } = input;
	const t = createEmailTranslator(input);
	const videosUrl = `${websiteUrl}/${language}/videos#edward`;
	const journalUrl = `${websiteUrl}/${language}/journal`;

	return renderEmail(
		t('donor-welcome-3.subject'),
		<WelcomeLetter
			{...input}
			step={3}
			preview={t('donor-welcome-3.preview')}
			title={t.rich('donor-welcome-3.title', { highlight })}
		>
			<LetterParagraph>{t('donor-welcome-3.intro')}</LetterParagraph>
			<LetterTestimonial quote={t('donor-welcome-3.quote')} source={t('donor-welcome-3.quote-source')} />
			<LetterParagraph>{t.rich('donor-welcome-3.freedom', { highlight })}</LetterParagraph>
			<LetterImage src={`${imageBaseUrl}/market-scene.jpg`} href={videosUrl} alt={t('donor-welcome-3.image-alt')} />
			<LetterButton href={videosUrl}>{t('donor-welcome-3.videos-button')}</LetterButton>
			<LetterParagraph>{t.rich('donor-welcome-3.listening', { highlight })}</LetterParagraph>
			<LetterParagraph>
				{t.rich('donor-welcome-3.field-notes', { link: linkTo(`${journalUrl}?type=field-notes`) })}
			</LetterParagraph>
			<LetterSubheading>{t('donor-welcome-3.fairness-title')}</LetterSubheading>
			<LetterParagraph>{t('donor-welcome-3.fairness')}</LetterParagraph>
			<LetterParagraph>
				{t.rich('donor-welcome-3.selection', {
					recipients: linkTo(`${websiteUrl}/${language}/recipient-selection`),
					partners: linkTo(`${journalUrl}/how-we-select-our-partner-organizations`),
				})}
			</LetterParagraph>
			<LetterParagraph>{t('donor-welcome-3.next')}</LetterParagraph>
			<LetterParagraph>{t('donor-welcome.thanks')}</LetterParagraph>
		</WelcomeLetter>,
	);
};
