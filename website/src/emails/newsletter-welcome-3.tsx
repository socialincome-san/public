import { welcomeSender } from '@/modules/mail/mail.types';
import { LetterImage, LetterParagraph, LetterSubheading, imageBaseUrl, websiteUrl } from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';
import { WelcomeLetter, createEmailTranslator, highlight, linkTo, type WelcomeLetterInput } from './welcome-letter';

export const renderNewsletterWelcome3 = (input: WelcomeLetterInput): Promise<RenderedEmailContent> => {
	const { language, firstName } = input;
	const t = createEmailTranslator(input);
	const transparencyUrl = `${websiteUrl}/${language}/transparency`;
	const teamUrl = `${websiteUrl}/${language}/mission`;
	const countryLink = (slug: string) => linkTo(`${websiteUrl}/${language}/countries/${slug}`);

	return renderEmail(
		t('newsletter-welcome-3.subject'),
		<WelcomeLetter
			{...input}
			step={3}
			preview={
				firstName ? t('newsletter-welcome-3.preview', { name: firstName }) : t('newsletter-welcome-3.preview-without-name')
			}
			title={t('newsletter-welcome-3.title')}
		>
			<LetterParagraph>{t.rich('newsletter-welcome-3.trust', { highlight })}</LetterParagraph>
			<LetterParagraph>{t.rich('newsletter-welcome-3.finances', { link: linkTo(transparencyUrl) })}</LetterParagraph>
			<LetterSubheading>{t('newsletter-welcome-3.present-title')}</LetterSubheading>
			<LetterParagraph>
				{t.rich('newsletter-welcome-3.field-workers', {
					sierraLeone: countryLink('sierra-leone'),
					ghana: countryLink('ghana'),
					liberia: countryLink('liberia'),
				})}
			</LetterParagraph>
			<LetterParagraph>{t.rich('newsletter-welcome-3.volunteers', { link: linkTo(teamUrl), highlight })}</LetterParagraph>
			<LetterImage
				src={`${imageBaseUrl}/volunteers-2027.png`}
				href={teamUrl}
				alt={t('newsletter-welcome-3.volunteers-alt')}
			/>
			<LetterParagraph>
				{t.rich('newsletter-welcome-3.volunteer-hours', { link: linkTo(transparencyUrl), highlight })}
			</LetterParagraph>
			<LetterSubheading>{t('newsletter-welcome-3.skills-title')}</LetterSubheading>
			<LetterParagraph>
				{t.rich('newsletter-welcome-3.skills', { link: linkTo(`mailto:${welcomeSender.email}`), highlight })}
			</LetterParagraph>
		</WelcomeLetter>,
	);
};
