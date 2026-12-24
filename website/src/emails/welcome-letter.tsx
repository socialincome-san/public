import type { Messages } from '@/lib/i18n/messages';
import { TIME_ZONE, type WebsiteLanguage } from '@/lib/i18n/utils';
import { createTranslator } from 'next-intl';
import type { ReactNode } from 'react';
import { LetterHighlight, LetterLayout, LetterLink, LetterParagraph, LetterStrong, imageBaseUrl } from './letter-layout';

export type WelcomeLetterInput = {
	language: WebsiteLanguage;
	messages: Messages;
	firstName: string | null;
	unsubscribe: { preferencesUrl: string; unsubscribeUrl: string };
};

export const createEmailTranslator = ({ language, messages }: Pick<WelcomeLetterInput, 'language' | 'messages'>) =>
	createTranslator({ locale: language, messages, namespace: 'emails', timeZone: TIME_ZONE });

export const strong = (chunks: ReactNode) => <LetterStrong>{chunks}</LetterStrong>;

export const highlight = (chunks: ReactNode) => <LetterHighlight>{chunks}</LetterHighlight>;

export const linkTo = (href: string) => (chunks: ReactNode) => <LetterLink href={href}>{chunks}</LetterLink>;

type WelcomeLetterProps = WelcomeLetterInput & {
	step: 1 | 2 | 3 | 4;
	preview: string;
	title: ReactNode;
	notice?: ReactNode;
	children: ReactNode;
};

export const WelcomeLetter = ({
	language,
	messages,
	firstName,
	unsubscribe,
	step,
	preview,
	title,
	notice,
	children,
}: WelcomeLetterProps) => {
	const t = createEmailTranslator({ language, messages });

	return (
		<LetterLayout
			language={language}
			preview={preview}
			title={title}
			bylineNote={t('welcome-letter.step', { step })}
			notice={notice}
			signer={{
				name: 'Aurélie Schmiedlin',
				role: t('welcome-letter.signer-role'),
				signOff: t('welcome-letter.sign-off'),
				portraitUrl: `${imageBaseUrl}/aurelie-schmiedlin.png`,
				signatureUrl: `${imageBaseUrl}/aurelie-schmiedlin-signature.png`,
				profileUrl: 'https://www.linkedin.com/in/aur%C3%A9lie-schmiedlin/',
			}}
			footer={{
				address: t('layout.address'),
				unsubscribe: {
					preferencesLabel: t('layout.preferences'),
					preferencesUrl: unsubscribe.preferencesUrl,
					unsubscribeLabel: t('layout.unsubscribe'),
					unsubscribeUrl: unsubscribe.unsubscribeUrl,
				},
			}}
		>
			<LetterParagraph>
				{firstName ? t('welcome-letter.greeting', { name: firstName }) : t('welcome-letter.greeting-without-name')}
			</LetterParagraph>
			{children}
		</LetterLayout>
	);
};
