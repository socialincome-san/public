import { LetterCard, LetterImage, LetterParagraph, imageBaseUrl, websiteUrl } from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';
import { WelcomeLetter, createEmailTranslator, highlight, linkTo, strong, type WelcomeLetterInput } from './welcome-letter';

export const renderDonorWelcome1 = (input: WelcomeLetterInput): Promise<RenderedEmailContent> => {
	const { language, unsubscribe } = input;
	const t = createEmailTranslator(input);
	const programsUrl = `${websiteUrl}/${language}/programs`;
	const videoUrl = `${websiteUrl}/${language}/videos#changes`;

	return renderEmail(
		t('donor-welcome-1.subject'),
		<WelcomeLetter
			{...input}
			step={1}
			preview={t('donor-welcome-1.preview')}
			title={t.rich('donor-welcome-1.title', { highlight })}
			notice={t.rich('welcome-letter.series-note', { b: strong, link: linkTo(unsubscribe.preferencesUrl) })}
		>
			<LetterParagraph>{t.rich('donor-welcome-1.intro', { highlight })}</LetterParagraph>
			<LetterCard label={t('donor-welcome-1.day-1-label')} title={t('donor-welcome-1.day-1-title')}>
				{t('donor-welcome-1.day-1')}
			</LetterCard>
			<LetterCard label={t('donor-welcome-1.day-5-label')} title={t('donor-welcome-1.day-5-title')}>
				{t.rich('donor-welcome-1.day-5', {
					ebola: linkTo(`${programsUrl}/ebola-survivors-program`),
					mothers: linkTo(`${programsUrl}/mother-and-newborn-program`),
					skills: linkTo(`${programsUrl}/skills-program`),
				})}
			</LetterCard>
			<LetterCard label={t('donor-welcome-1.payout-label')} title={t('donor-welcome-1.payout-title')}>
				{t.rich('donor-welcome-1.payout', { highlight })}
			</LetterCard>
			<LetterParagraph>{t.rich('donor-welcome-1.summary', { highlight })}</LetterParagraph>
			<LetterImage src={`${imageBaseUrl}/testimonial-video.gif`} href={videoUrl} alt={t('donor-welcome-1.video-alt')} />
			<LetterParagraph>
				{t.rich('donor-welcome-1.next', { link: linkTo(`${websiteUrl}/${language}/journal`) })}
			</LetterParagraph>
			<LetterParagraph>{t('donor-welcome.thanks')}</LetterParagraph>
		</WelcomeLetter>,
	);
};
