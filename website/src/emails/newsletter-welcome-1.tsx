import {
	LetterImage,
	LetterList,
	LetterListItem,
	LetterParagraph,
	LetterQuote,
	LetterSubheading,
	imageBaseUrl,
	websiteUrl,
} from './letter-layout';
import {
	NewsletterWelcomeLetter,
	createEmailTranslator,
	highlight,
	linkTo,
	strong,
	type NewsletterWelcomeInput,
} from './newsletter-welcome-letter';
import { renderEmail, type RenderedEmailContent } from './render-email';

export const renderNewsletterWelcome1 = (input: NewsletterWelcomeInput): Promise<RenderedEmailContent> => {
	const { language, firstName, unsubscribe } = input;
	const t = createEmailTranslator(input);

	return renderEmail(
		firstName ? t('newsletter-welcome-1.subject', { name: firstName }) : t('newsletter-welcome-1.subject-without-name'),
		<NewsletterWelcomeLetter
			{...input}
			preview={
				firstName ? t('newsletter-welcome-1.preview', { name: firstName }) : t('newsletter-welcome-1.preview-without-name')
			}
			title={t('newsletter-welcome-1.title')}
			notice={t.rich('newsletter-welcome-1.series-note', { b: strong, link: linkTo(unsubscribe.preferencesUrl) })}
		>
			<LetterParagraph>{t('newsletter-welcome-1.intro')}</LetterParagraph>
			<LetterList>
				<LetterListItem>{t.rich('newsletter-welcome-1.connecting', { b: strong })}</LetterListItem>
				<LetterListItem>{t.rich('newsletter-welcome-1.solidarity', { b: strong })}</LetterListItem>
				<LetterListItem>
					{t.rich('newsletter-welcome-1.technology', {
						b: strong,
						link: linkTo('https://github.com/socialincome-san/public'),
					})}
				</LetterListItem>
			</LetterList>
			<LetterSubheading>{t('newsletter-welcome-1.achieved-title')}</LetterSubheading>
			<LetterParagraph>
				{t.rich('newsletter-welcome-1.achieved', {
					link: linkTo(`${websiteUrl}/${language}/transparency`),
					highlight,
				})}
			</LetterParagraph>
			<LetterParagraph>{t('newsletter-welcome-1.recipients')}</LetterParagraph>
			<LetterImage
				src={`${imageBaseUrl}/testimonial-video.gif`}
				href={`${websiteUrl}/testimonial-video`}
				alt={t('newsletter-welcome-1.video-alt')}
			/>
			<LetterQuote>{t('newsletter-welcome-1.quote')}</LetterQuote>
		</NewsletterWelcomeLetter>,
	);
};
