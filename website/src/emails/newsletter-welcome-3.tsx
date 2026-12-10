import { newsletterWelcomeSender } from '@/modules/mail/mail.types';
import { LetterImage, LetterParagraph, LetterSubheading, imageBaseUrl, websiteUrl } from './letter-layout';
import {
	NewsletterWelcomeLetter,
	createEmailTranslator,
	highlight,
	linkTo,
	strong,
	type NewsletterWelcomeInput,
} from './newsletter-welcome-letter';
import { renderEmail, type RenderedEmailContent } from './render-email';

export const renderNewsletterWelcome3 = (input: NewsletterWelcomeInput): Promise<RenderedEmailContent> => {
	const { language, firstName } = input;
	const t = createEmailTranslator(input);
	const transparencyUrl = `${websiteUrl}/${language}/transparency`;
	const teamUrl = `${websiteUrl}/${language}/mission`;

	return renderEmail(
		t('newsletter-welcome-3.subject'),
		<NewsletterWelcomeLetter
			{...input}
			preview={
				firstName ? t('newsletter-welcome-3.preview', { name: firstName }) : t('newsletter-welcome-3.preview-without-name')
			}
			title={t('newsletter-welcome-3.title')}
		>
			<LetterParagraph>{t.rich('newsletter-welcome-3.trust', { highlight })}</LetterParagraph>
			<LetterParagraph>{t.rich('newsletter-welcome-3.finances', { link: linkTo(transparencyUrl) })}</LetterParagraph>
			<LetterSubheading>{t('newsletter-welcome-3.present-title')}</LetterSubheading>
			<LetterParagraph>{t.rich('newsletter-welcome-3.field-workers', { link: linkTo(teamUrl), b: strong })}</LetterParagraph>
			<LetterImage src={`${imageBaseUrl}/team-sierra-leone.png`} href={teamUrl} alt={t('newsletter-welcome-3.team-alt')} />
			<LetterParagraph>{t.rich('newsletter-welcome-3.volunteers', { link: linkTo(teamUrl), highlight })}</LetterParagraph>
			<LetterImage src={`${imageBaseUrl}/volunteers.png`} href={teamUrl} alt={t('newsletter-welcome-3.volunteers-alt')} />
			<LetterParagraph>
				{t.rich('newsletter-welcome-3.volunteer-hours', { link: linkTo(transparencyUrl), highlight })}
			</LetterParagraph>
			<LetterSubheading>{t('newsletter-welcome-3.skills-title')}</LetterSubheading>
			<LetterParagraph>
				{t.rich('newsletter-welcome-3.skills', { link: linkTo(`mailto:${newsletterWelcomeSender.email}`), highlight })}
			</LetterParagraph>
		</NewsletterWelcomeLetter>,
	);
};
