import { LetterCard, LetterImage, LetterParagraph, imageBaseUrl, websiteUrl } from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';
import { WelcomeLetter, createEmailTranslator, highlight, linkTo, type WelcomeLetterInput } from './welcome-letter';

export const renderDonorWelcome4 = (input: WelcomeLetterInput): Promise<RenderedEmailContent> => {
	const { language } = input;
	const t = createEmailTranslator(input);
	const homeUrl = `${websiteUrl}/${language}`;
	const peopleUrl = `${websiteUrl}/${language}/people`;

	return renderEmail(
		t('donor-welcome-4.subject'),
		<WelcomeLetter
			{...input}
			step={4}
			preview={t('donor-welcome-4.preview')}
			title={t.rich('donor-welcome-4.title', { highlight })}
		>
			<LetterParagraph>{t.rich('donor-welcome-4.intro', { highlight })}</LetterParagraph>
			<LetterCard
				title={t('donor-welcome-4.share-title')}
				actions={[{ href: homeUrl, label: t('donor-welcome-4.share-button') }]}
			>
				{t('donor-welcome-4.share')}
			</LetterCard>
			<LetterCard
				title={t('donor-welcome-4.follow-title')}
				actions={[
					{ href: 'https://www.instagram.com/so_income/', label: t('donor-welcome-4.instagram-button') },
					{ href: 'https://www.linkedin.com/company/socialincome', label: t('donor-welcome-4.linkedin-button') },
				]}
			>
				{t('donor-welcome-4.follow')}
			</LetterCard>
			<LetterCard
				title={t('donor-welcome-4.skills-title')}
				// Offers of help go to the shared inbox, as in Lea's draft, not to the signer.
				actions={[{ href: 'mailto:hello@socialincome.org', label: t('donor-welcome-4.skills-button') }]}
			>
				{t.rich('donor-welcome-4.skills', { link: linkTo(peopleUrl) })}
			</LetterCard>
			<LetterCard
				title={t('donor-welcome-4.recurring-title')}
				actions={[{ href: homeUrl, label: t('donor-welcome-4.recurring-button') }]}
			>
				{t('donor-welcome-4.recurring')}
			</LetterCard>
			<LetterImage src={`${imageBaseUrl}/volunteer-meeting.jpg`} href={peopleUrl} alt={t('donor-welcome-4.image-alt')} />
			<LetterParagraph>{t('donor-welcome-4.closing')}</LetterParagraph>
		</WelcomeLetter>,
	);
};
