import type { Messages } from '@/lib/i18n/messages';
import { TIME_ZONE, type WebsiteLanguage } from '@/lib/i18n/utils';
import { createTranslator } from 'next-intl';
import type { ReactNode } from 'react';
import {
	LetterHighlight,
	LetterImage,
	LetterLayout,
	LetterLink,
	LetterList,
	LetterListItem,
	LetterParagraph,
	LetterQuote,
	LetterStrong,
	LetterSubheading,
	imageBaseUrl,
	websiteUrl,
} from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';

type NewsletterWelcome1Input = {
	language: WebsiteLanguage;
	messages: Messages;
	firstName: string | null;
	unsubscribe: { preferencesUrl: string; unsubscribeUrl: string };
};

export const renderNewsletterWelcome1 = ({
	language,
	messages,
	firstName,
	unsubscribe,
}: NewsletterWelcome1Input): Promise<RenderedEmailContent> => {
	const t = createTranslator({ locale: language, messages, namespace: 'emails', timeZone: TIME_ZONE });
	const strong = (chunks: ReactNode) => <LetterStrong>{chunks}</LetterStrong>;
	const linkTo = (href: string) => (chunks: ReactNode) => <LetterLink href={href}>{chunks}</LetterLink>;

	const subject = firstName
		? t('newsletter-welcome-1.subject', { name: firstName })
		: t('newsletter-welcome-1.subject-without-name');
	const preview = firstName
		? t('newsletter-welcome-1.preview', { name: firstName })
		: t('newsletter-welcome-1.preview-without-name');
	const greeting = firstName
		? t('newsletter-welcome-1.greeting', { name: firstName })
		: t('newsletter-welcome-1.greeting-without-name');

	return renderEmail(
		subject,
		<LetterLayout
			language={language}
			preview={preview}
			title={t('newsletter-welcome-1.title')}
			notice={t.rich('newsletter-welcome-1.series-note', { b: strong, link: linkTo(unsubscribe.preferencesUrl) })}
			signer={{
				name: 'Aurélie Schmiedlin',
				role: t('newsletter-welcome-1.signer-role'),
				signOff: t('newsletter-welcome-1.sign-off'),
				portraitUrl: `${imageBaseUrl}/71990c94-a05d-458e-90d2-274eb1940371/209x209.png`,
				signatureUrl: `${imageBaseUrl}/f69f222f-8763-4f26-acaf-2b6e43dc2584/600x124.png`,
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
			<LetterParagraph>{greeting}</LetterParagraph>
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
					link: linkTo(`${websiteUrl}/transparency/finances`),
					highlight: (chunks) => <LetterHighlight>{chunks}</LetterHighlight>,
				})}
			</LetterParagraph>
			<LetterParagraph>{t('newsletter-welcome-1.recipients')}</LetterParagraph>
			<LetterImage
				src={`${imageBaseUrl}/a8cfc455-8d53-439c-9905-1887176cee83/600x338.gif`}
				href={`${websiteUrl}/testimonial-video`}
				alt={t('newsletter-welcome-1.video-alt')}
			/>
			<LetterQuote>{t('newsletter-welcome-1.quote')}</LetterQuote>
		</LetterLayout>,
	);
};
