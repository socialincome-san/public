import {
	LetterButton,
	LetterDivider,
	LetterImage,
	LetterList,
	LetterListItem,
	LetterParagraph,
	imageBaseUrl,
	websiteUrl,
} from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';
import { WelcomeLetter, createEmailTranslator, highlight, linkTo, strong, type WelcomeLetterInput } from './welcome-letter';

export const renderDonorWelcome2 = (input: WelcomeLetterInput): Promise<RenderedEmailContent> => {
	const { language } = input;
	const t = createEmailTranslator(input);
	const transparencyUrl = `${websiteUrl}/${language}/transparency`;

	return renderEmail(
		t('donor-welcome-2.subject'),
		<WelcomeLetter
			{...input}
			step={2}
			preview={t('donor-welcome-2.preview')}
			title={t.rich('donor-welcome-2.title', { highlight })}
		>
			<LetterParagraph>{t.rich('donor-welcome-2.question', { highlight })}</LetterParagraph>
			<LetterParagraph>{t('donor-welcome-2.principles')}</LetterParagraph>
			<LetterList>
				<LetterListItem>{t.rich('donor-welcome-2.volunteers', { b: strong })}</LetterListItem>
				<LetterListItem>{t.rich('donor-welcome-2.cash', { b: strong })}</LetterListItem>
				<LetterListItem>{t.rich('donor-welcome-2.selection', { b: strong })}</LetterListItem>
				<LetterListItem>{t.rich('donor-welcome-2.digital', { b: strong })}</LetterListItem>
				<LetterListItem>{t.rich('donor-welcome-2.recurring', { b: strong })}</LetterListItem>
			</LetterList>
			<LetterImage
				src={`${imageBaseUrl}/mobile-money-booth.jpg`}
				href={transparencyUrl}
				alt={t('donor-welcome-2.image-alt')}
			/>
			<LetterDivider />
			<LetterParagraph>
				{t.rich('donor-welcome-2.transparency', {
					highlight,
					link: linkTo('https://github.com/socialincome-san/public'),
				})}
			</LetterParagraph>
			<LetterButton href={transparencyUrl}>{t('donor-welcome-2.finances-button')}</LetterButton>
			<LetterDivider />
			<LetterParagraph>{t('donor-welcome-2.next')}</LetterParagraph>
			<LetterParagraph>{t('donor-welcome.thanks')}</LetterParagraph>
		</WelcomeLetter>,
	);
};
