import type { Messages } from '@/lib/i18n/messages';
import { TIME_ZONE, type WebsiteLanguage } from '@/lib/i18n/utils';
import { createTranslator } from 'next-intl';
import type { ReactNode } from 'react';
import { LetterHighlight, LetterLayout, LetterLink, LetterParagraph, LetterStrong, imageBaseUrl } from './letter-layout';

export type NewsletterWelcomeInput = {
	language: WebsiteLanguage;
	messages: Messages;
	firstName: string | null;
	unsubscribe: { preferencesUrl: string; unsubscribeUrl: string };
};

export const createEmailTranslator = ({ language, messages }: Pick<NewsletterWelcomeInput, 'language' | 'messages'>) =>
	createTranslator({ locale: language, messages, namespace: 'emails', timeZone: TIME_ZONE });

export const strong = (chunks: ReactNode) => <LetterStrong>{chunks}</LetterStrong>;

export const highlight = (chunks: ReactNode) => <LetterHighlight>{chunks}</LetterHighlight>;

export const linkTo = (href: string) => (chunks: ReactNode) => <LetterLink href={href}>{chunks}</LetterLink>;

type NewsletterWelcomeLetterProps = NewsletterWelcomeInput & {
	preview: string;
	title: string;
	notice?: ReactNode;
	children: ReactNode;
};

// The frame all four welcome emails share: greeting, Aurélie's signature and the unsubscribe footer.
export const NewsletterWelcomeLetter = ({
	language,
	messages,
	firstName,
	unsubscribe,
	preview,
	title,
	notice,
	children,
}: NewsletterWelcomeLetterProps) => {
	const t = createEmailTranslator({ language, messages });

	return (
		<LetterLayout
			language={language}
			preview={preview}
			title={title}
			notice={notice}
			signer={{
				name: 'Aurélie Schmiedlin',
				role: t('newsletter-welcome.signer-role'),
				signOff: t('newsletter-welcome.sign-off'),
				portraitUrl: `${imageBaseUrl}/aurelie-schmiedlin.png`,
				signatureUrl: `${imageBaseUrl}/aurelie-schmiedlin-signature.png`,
				profileUrl: 'https://www.linkedin.com/in/aur%C3%A9lie-schmiedlin/',
			}}
			footer={{
				address: t('layout.address'),
				preferencesLabel: t('layout.preferences'),
				preferencesUrl: unsubscribe.preferencesUrl,
				unsubscribeLabel: t('layout.unsubscribe'),
				unsubscribeUrl: unsubscribe.unsubscribeUrl,
			}}
		>
			<LetterParagraph>
				{firstName ? t('newsletter-welcome.greeting', { name: firstName }) : t('newsletter-welcome.greeting-without-name')}
			</LetterParagraph>
			{children}
		</LetterLayout>
	);
};
