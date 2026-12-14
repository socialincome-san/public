import type { CSSProperties, ReactNode } from 'react';
import { Body, Button, Container, Font, Head, Heading, Hr, Html, Img, Link, Preview, Section, Text } from 'react-email';

// Ported from emails/transactional/simple-template.html. Mail clients ignore
// stylesheets and design tokens, so the values are inline.
const colors = {
	text: '#191a19',
	background: '#fdf6e8',
	link: '#01579b',
	highlight: '#fbc700',
	muted: '#999999',
	source: '#7d8082',
	buttonText: '#ffffff',
	card: '#ffffff',
	divider: '#d4dadf',
};
const fontFamily = "'Unica77', Helvetica, Arial, sans-serif";
const fontBaseUrl = 'https://storage.googleapis.com/si-fonts-public';
export const imageBaseUrl = 'https://www.socialincome.org/assets/email';
export const websiteUrl = 'https://www.socialincome.org';

type LetterSigner = {
	name: string;
	role: string;
	signOff: string;
	portraitUrl: string;
	signatureUrl: string;
	profileUrl: string;
};

type LetterFooter = {
	address: string;
	preferencesLabel: string;
	preferencesUrl: string;
	unsubscribeLabel: string;
	unsubscribeUrl: string;
};

type LetterLayoutProps = {
	language: string;
	preview: string;
	title: ReactNode;
	notice?: ReactNode;
	signer: LetterSigner;
	footer: LetterFooter;
	children: ReactNode;
};

export const LetterLayout = ({ language, preview, title, notice, signer, footer, children }: LetterLayoutProps) => (
	<Html lang={language}>
		<Head>
			<Font
				fontFamily="Unica77"
				fallbackFontFamily={['Helvetica', 'Arial', 'sans-serif']}
				webFont={{ url: `${fontBaseUrl}/Unica77LLSub-Regular.woff2`, format: 'woff2' }}
				fontWeight={400}
				fontStyle="normal"
			/>
			<Font
				fontFamily="Unica77"
				fallbackFontFamily={['Helvetica', 'Arial', 'sans-serif']}
				webFont={{ url: `${fontBaseUrl}/Unica77LLSub-Medium.woff2`, format: 'woff2' }}
				fontWeight={500}
				fontStyle="normal"
			/>
		</Head>
		<Preview>{preview}</Preview>
		<Body style={styles.body}>
			<Container style={styles.container}>
				<Section style={styles.logo}>
					<Link href={websiteUrl}>
						<Img src={`${imageBaseUrl}/logo.png`} width={250} alt="Social Income" />
					</Link>
				</Section>
				<Heading as="h1" style={styles.title}>
					{title}
				</Heading>
				{notice ? <Text style={styles.notice}>{notice}</Text> : null}
				{children}
				<Section style={styles.signer}>
					<Link href={signer.profileUrl}>
						<Img src={signer.portraitUrl} width={104} height={104} alt={signer.name} style={styles.portrait} />
					</Link>
					<Text style={styles.paragraph}>{signer.signOff}</Text>
					<Img src={signer.signatureUrl} width={300} alt="" />
					<Text style={styles.signerName}>
						{signer.name}
						<br />
						{signer.role}
					</Text>
				</Section>
				<Hr style={styles.divider} />
				<Section style={styles.footer}>
					<Link href={websiteUrl}>
						<Img src={`${imageBaseUrl}/logo-mark.png`} width={80} alt="Social Income" />
					</Link>
					<Text style={styles.footerText}>
						Social Income
						<br />
						{footer.address}
					</Text>
					<Text style={styles.footerText}>
						<Link href={footer.preferencesUrl} style={styles.footerLink}>
							{footer.preferencesLabel}
						</Link>
						{', '}
						<Link href={footer.unsubscribeUrl} style={styles.footerLink}>
							{footer.unsubscribeLabel}
						</Link>
					</Text>
				</Section>
			</Container>
		</Body>
	</Html>
);

export const LetterParagraph = ({ children }: { children: ReactNode }) => <Text style={styles.paragraph}>{children}</Text>;

export const LetterSubheading = ({ children }: { children: ReactNode }) => (
	<Heading as="h2" style={styles.subheading}>
		{children}
	</Heading>
);

export const LetterList = ({ children }: { children: ReactNode }) => <ul style={styles.list}>{children}</ul>;

export const LetterListItem = ({ children }: { children: ReactNode }) => <li style={styles.listItem}>{children}</li>;

export const LetterLink = ({ href, children }: { href: string; children: ReactNode }) => (
	<Link href={href} style={styles.link}>
		{children}
	</Link>
);

export const LetterStrong = ({ children }: { children: ReactNode }) => <strong style={styles.strong}>{children}</strong>;

export const LetterHighlight = ({ children }: { children: ReactNode }) => <span style={styles.highlight}>{children}</span>;

export const LetterQuote = ({ children }: { children: ReactNode }) => <Text style={styles.quote}>{children}</Text>;

export const LetterTestimonial = ({ quote, source }: { quote: string; source: string }) => (
	<Section style={styles.testimonial}>
		<Text style={styles.testimonialQuote}>{quote}</Text>
		<Text style={styles.testimonialSource}>{source}</Text>
	</Section>
);

export const LetterDivider = () => <Hr style={styles.divider} />;

export const LetterCard = ({
	label,
	title,
	actions,
	children,
}: {
	label?: string;
	title: string;
	actions?: { href: string; label: string }[];
	children: ReactNode;
}) => (
	<Section style={styles.card}>
		{label ? <Text style={styles.cardLabel}>{label}</Text> : null}
		<Text style={styles.cardTitle}>{title}</Text>
		<Text style={styles.cardText}>{children}</Text>
		{actions?.map((action) => (
			<Button key={action.label} href={action.href} style={styles.outlineButton}>
				{action.label}
			</Button>
		))}
	</Section>
);

export const LetterImage = ({ src, href, alt }: { src: string; href: string; alt: string }) => (
	<Link href={href}>
		<Img src={src} width={600} alt={alt} style={styles.image} />
	</Link>
);

export const LetterSourceLink = ({ href, children }: { href: string; children: ReactNode }) => (
	<Link href={href} style={styles.sourceLink}>
		{children}
	</Link>
);

export const LetterButton = ({
	href,
	icon,
	children,
}: {
	href: string;
	icon?: { src: string; alt: string };
	children: ReactNode;
}) => (
	<Section style={styles.buttonRow}>
		<Button href={href} style={styles.button}>
			{children}
		</Button>
		{icon ? (
			<Link href={href} style={styles.buttonIcon}>
				<Img src={icon.src} width={65} alt={icon.alt} style={styles.inlineImage} />
			</Link>
		) : null}
	</Section>
);

const paragraph: CSSProperties = {
	margin: '10px 0',
	fontFamily,
	fontSize: '22px',
	lineHeight: '30px',
	color: colors.text,
};

const styles = {
	body: { margin: 0, backgroundColor: colors.background, fontFamily },
	container: { maxWidth: '600px', padding: '24px 12px' },
	logo: { padding: '16px 0 24px' },
	title: { margin: '0 0 16px', fontFamily, fontSize: '42px', lineHeight: '50px', fontWeight: 500, color: colors.text },
	notice: { ...paragraph, fontSize: '16px', lineHeight: '24px', color: colors.muted },
	paragraph,
	subheading: {
		margin: '32px 0 12px',
		fontFamily,
		fontSize: '35px',
		lineHeight: '45px',
		fontWeight: 500,
		color: colors.highlight,
	},
	list: { margin: '10px 0', paddingLeft: '24px' },
	listItem: { ...paragraph, margin: '0 0 12px' },
	link: { color: colors.link, textDecoration: 'underline' },
	strong: { fontWeight: 500, color: colors.link },
	highlight: { color: colors.link },
	quote: { ...paragraph, fontStyle: 'italic' },
	testimonial: { margin: '16px 0', paddingLeft: '20px', borderLeft: `4px solid ${colors.highlight}` },
	testimonialQuote: { ...paragraph, margin: '0 0 8px', fontSize: '24px', lineHeight: '32px', color: colors.link },
	testimonialSource: { ...paragraph, margin: 0, fontSize: '16px', lineHeight: '24px', color: colors.muted },
	card: { margin: '16px 0', padding: '20px 24px', borderRadius: '8px', backgroundColor: colors.card },
	cardLabel: {
		...paragraph,
		margin: '0 0 4px',
		fontSize: '13px',
		lineHeight: '18px',
		letterSpacing: '1px',
		textTransform: 'uppercase',
		color: colors.muted,
	},
	cardTitle: { ...paragraph, margin: '0 0 8px', fontWeight: 500 },
	cardText: { ...paragraph, margin: '0 0 8px', fontSize: '18px', lineHeight: '26px' },
	outlineButton: {
		display: 'inline-block',
		margin: '8px 8px 0 0',
		padding: '10px 20px',
		border: `2px solid ${colors.link}`,
		borderRadius: '30px',
		fontFamily,
		fontSize: '16px',
		color: colors.link,
	},
	image: { display: 'block', width: '100%', height: 'auto', margin: '16px 0' },
	sourceLink: { fontSize: '18px', color: colors.source, textDecoration: 'underline' },
	buttonRow: { padding: '10px 0', textAlign: 'center' },
	button: {
		display: 'inline-block',
		padding: '16px 66px',
		borderRadius: '30px',
		backgroundColor: colors.link,
		fontFamily,
		fontSize: '22px',
		color: colors.buttonText,
		verticalAlign: 'middle',
	},
	buttonIcon: { display: 'inline-block', marginLeft: '10px', verticalAlign: 'middle' },
	inlineImage: { display: 'inline-block' },
	signer: { padding: '32px 0 16px' },
	portrait: { borderRadius: '50%' },
	signerName: { ...paragraph, fontSize: '18px', lineHeight: '26px' },
	divider: { borderColor: colors.divider, margin: '24px 0' },
	footer: { padding: '0 0 24px' },
	footerText: { ...paragraph, fontSize: '16px', lineHeight: '24px' },
	footerLink: { color: colors.text, textDecoration: 'underline' },
} satisfies Record<string, CSSProperties>;
