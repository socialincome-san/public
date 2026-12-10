import { LetterButton, LetterImage, LetterParagraph, LetterSubheading, imageBaseUrl, websiteUrl } from './letter-layout';
import {
	NewsletterWelcomeLetter,
	createEmailTranslator,
	highlight,
	linkTo,
	type NewsletterWelcomeInput,
} from './newsletter-welcome-letter';
import { renderEmail, type RenderedEmailContent } from './render-email';

export const renderNewsletterWelcome4 = (input: NewsletterWelcomeInput): Promise<RenderedEmailContent> => {
	const { language, firstName } = input;
	const t = createEmailTranslator(input);
	const donateUrl = `${websiteUrl}/${language}`;
	const videoUrl = `${websiteUrl}/${language}/videos`;

	return renderEmail(
		t('newsletter-welcome-4.subject'),
		<NewsletterWelcomeLetter
			{...input}
			preview={
				firstName ? t('newsletter-welcome-4.preview', { name: firstName }) : t('newsletter-welcome-4.preview-without-name')
			}
			title={firstName ? t('newsletter-welcome-4.title', { name: firstName }) : t('newsletter-welcome-4.title-without-name')}
		>
			<LetterParagraph>{t.rich('newsletter-welcome-4.option', { highlight })}</LetterParagraph>
			<LetterParagraph>{t.rich('newsletter-welcome-4.social-income', { highlight })}</LetterParagraph>
			<LetterSubheading>{t('newsletter-welcome-4.action-title')}</LetterSubheading>
			<LetterParagraph>{t.rich('newsletter-welcome-4.action', { highlight })}</LetterParagraph>
			<LetterButton
				href={donateUrl}
				icon={{ src: `${imageBaseUrl}/payment-methods.gif`, alt: t('newsletter-welcome-4.payment-alt') }}
			>
				{t('newsletter-welcome-4.donate')}
			</LetterButton>
			<LetterSubheading>{t('newsletter-welcome-4.video-title')}</LetterSubheading>
			<LetterParagraph>{t.rich('newsletter-welcome-4.video', { highlight, link: linkTo(videoUrl) })}</LetterParagraph>
			<LetterImage src={`${imageBaseUrl}/explainer-video.gif`} href={videoUrl} alt={t('newsletter-welcome-4.video-alt')} />
		</NewsletterWelcomeLetter>,
	);
};
