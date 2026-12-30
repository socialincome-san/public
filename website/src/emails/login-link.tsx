import type { Messages } from '@/lib/i18n/messages';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { LetterButton, LetterLayout, LetterParagraph } from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';
import { createEmailTranslator, highlight } from './welcome-letter';

type LoginLinkInput = {
	language: WebsiteLanguage;
	messages: Messages;
	loginUrl: string;
};

export const renderLoginLink = ({ language, messages, loginUrl }: LoginLinkInput): Promise<RenderedEmailContent> => {
	const t = createEmailTranslator({ language, messages });

	return renderEmail(
		t('login-link.subject'),
		<LetterLayout
			language={language}
			preview={t('login-link.preview')}
			title={t.rich('login-link.title', { highlight })}
			footer={{ address: t('layout.address') }}
		>
			<LetterParagraph>{t('login-link.intro')}</LetterParagraph>
			<LetterButton href={loginUrl}>{t('login-link.button')}</LetterButton>
			<LetterParagraph>{t('login-link.note')}</LetterParagraph>
		</LetterLayout>,
	);
};
