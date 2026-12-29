import type { CSSProperties, ReactNode } from 'react';
import {
	Body,
	Button,
	Column,
	Container,
	Font,
	Head,
	Heading,
	Hr,
	Html,
	Img,
	Link,
	Preview,
	Row,
	Section,
	Text,
} from 'react-email';

// Ported from the "Thank you donor" template in SendGrid. Mail clients ignore
// stylesheets and design tokens, so the values are inline.
const colors = {
	text: '#191a19',
	title: '#083344',
	background: '#fdf6e8',
	link: '#01579b',
	highlight: '#fbc700',
	muted: '#999999',
	secondary: '#555555',
	source: '#7d8082',
	buttonText: '#ffffff',
	card: '#fffffe',
	pill: '#f4f5f4',
	logoPlate: '#e4eef0',
	divider: '#d4dadf',
};
const fontFamily = "'Unica77', Helvetica, Arial, sans-serif";
// Unica's round dots on i, j, umlauts and punctuation. Every text in the letter inherits it from the body.
const fontFeatureSettings = "'ss04' on";
const fontBaseUrl = 'https://storage.googleapis.com/si-fonts-public';
export const imageBaseUrl = 'https://www.socialincome.org/assets/email';
export const websiteUrl = 'https://www.socialincome.org';

// The Gmail app forces dark mode by recoloring text and background colors but
// leaves gradients alone. So the letter keeps a solid color the app can invert
// and the gradient is only a see-through tint on top. The logo plate is a
// gradient for the same reason: it stays light behind the dark logo.
// As in the SendGrid template, the tint sits behind the title and fades out in
// the first paragraphs. A fixed-size ellipse keeps it there on every screen
// width and never leaves an edge.
const tint = 'radial-gradient(1000px 650px at 30% 0, rgba(182, 223, 255, 0.45) 0%, rgba(182, 223, 255, 0) 100%)';
// Without the viewport meta tag and this body reset, iOS Mail sets the letter
// in from the edges and the background color shows as a frame around the tint.
// The monthly newsletter has both and fills the screen.
const headStyles = `
body { margin: 0 !important; padding: 0 !important; width: 100% !important; }
@media screen and (max-width: 600px) {
	.letter-title { font-size: 40px !important; line-height: 46px !important; }
}
@media screen and (min-width: 1000px) {
	.letter-logo-plate { background-image: none !important; }
}
`;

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
	unsubscribe?: {
		preferencesLabel: string;
		preferencesUrl: string;
		unsubscribeLabel: string;
		unsubscribeUrl: string;
	};
};

type LetterLayoutProps = {
	language: string;
	preview: string;
	title: ReactNode;
	bylineNote?: string;
	notice?: ReactNode;
	signer?: LetterSigner;
	footer: LetterFooter;
	children: ReactNode;
};

export const LetterLayout = ({
	language,
	preview,
	title,
	bylineNote,
	notice,
	signer,
	footer,
	children,
}: LetterLayoutProps) => (
	<Html lang={language}>
		<Head>
			<meta name="viewport" content="width=device-width, initial-scale=1" />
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
			<style>{headStyles}</style>
		</Head>
		<Preview>{preview}</Preview>
		<Body style={styles.body}>
			<div style={styles.background}>
				<div style={styles.tint}>
					<Container style={styles.headerContainer}>
						<table
							role="presentation"
							cellPadding={0}
							cellSpacing={0}
							border={0}
							className="letter-logo-plate"
							style={styles.logoPlate}
						>
							<tbody>
								<tr>
									<td style={styles.logoPlateCell}>
										<Link href={websiteUrl}>
											<Img src={`${imageBaseUrl}/logo.png`} width={250} alt="Social Income" />
										</Link>
									</td>
								</tr>
							</tbody>
						</table>
						<Heading as="h1" className="letter-title" style={styles.title}>
							{title}
						</Heading>
						{signer ? (
							<Row>
								<Column style={styles.bylinePortraitColumn}>
									<Link href={signer.profileUrl}>
										<Img src={signer.portraitUrl} width={35} height={35} alt={signer.name} style={styles.portrait} />
									</Link>
								</Column>
								<Column>
									<Text style={styles.byline}>
										{signer.name}
										{bylineNote ? <span style={styles.bylineNote}> • {bylineNote}</span> : null}
									</Text>
								</Column>
							</Row>
						) : null}
						{notice ? (
							<Section style={styles.notice}>
								<Text style={styles.noticeText}>{notice}</Text>
							</Section>
						) : null}
					</Container>
					<Container style={styles.container}>
						{children}
						{signer ? (
							<Section style={styles.signer}>
								<Row>
									<Column style={styles.signerPortraitColumn}>
										<Link href={signer.profileUrl}>
											<Img src={signer.portraitUrl} width={120} height={120} alt={signer.name} style={styles.portrait} />
										</Link>
									</Column>
									<Column>
										<Text style={styles.signerText}>{signer.signOff}</Text>
										<Img src={signer.signatureUrl} width={200} alt="" style={styles.signature} />
										<Text style={styles.signerText}>
											<Link href={signer.profileUrl} style={styles.link}>
												{signer.name}
											</Link>
											<br />
											{signer.role}
										</Text>
									</Column>
								</Row>
							</Section>
						) : null}
						<Hr style={styles.footerDivider} />
						<Section style={styles.footer}>
							<Row>
								<Column style={styles.footerLogoColumn}>
									<Link href={websiteUrl}>
										<Img src={`${imageBaseUrl}/logo-mark.png`} width={80} alt="Social Income" />
									</Link>
								</Column>
								<Column style={styles.footerTextColumn}>
									<Text style={styles.footerText}>
										Social Income
										<br />
										{footer.address}
										{footer.unsubscribe ? (
											<>
												<br />
												<Link href={footer.unsubscribe.preferencesUrl} style={styles.footerLink}>
													{footer.unsubscribe.preferencesLabel}
												</Link>
												{' / '}
												<Link href={footer.unsubscribe.unsubscribeUrl} style={styles.footerLink}>
													{footer.unsubscribe.unsubscribeLabel}
												</Link>
											</>
										) : null}
									</Text>
								</Column>
							</Row>
						</Section>
					</Container>
				</div>
			</div>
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
		{label ? (
			<Text style={styles.cardLabelRow}>
				<span style={styles.cardLabel}>{label}</span>
			</Text>
		) : null}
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
		<Img src={src} width={580} alt={alt} style={styles.image} />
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
	fontSize: '20px',
	lineHeight: '30px',
	color: colors.text,
};

const secondaryText: CSSProperties = {
	...paragraph,
	fontSize: '17px',
	lineHeight: '25px',
	color: colors.secondary,
};

const styles = {
	body: { margin: 0, backgroundColor: colors.background, fontFamily, fontFeatureSettings },
	background: { backgroundColor: colors.background },
	tint: { backgroundImage: tint },
	headerContainer: { maxWidth: '600px', padding: '28px 10px 20px' },
	logoPlate: { borderRadius: '10px', backgroundImage: `linear-gradient(${colors.logoPlate}, ${colors.logoPlate})` },
	logoPlateCell: { padding: '8px 10px' },
	title: {
		margin: '40px 0 12px',
		fontFamily,
		fontSize: '54px',
		lineHeight: '60px',
		fontWeight: 500,
		letterSpacing: '-0.015em',
		color: colors.title,
	},
	bylinePortraitColumn: { width: '43px' },
	byline: { ...paragraph, margin: 0, fontSize: '17px', lineHeight: '26px', fontWeight: 500 },
	bylineNote: { fontWeight: 400, color: colors.muted },
	notice: { marginTop: '30px', padding: '16px 24px', borderRadius: '16px', backgroundColor: colors.card },
	noticeText: { ...secondaryText, margin: 0 },
	container: { maxWidth: '600px', padding: '20px 10px 24px' },
	paragraph,
	subheading: {
		margin: '40px 0 12px',
		fontFamily,
		fontSize: '27px',
		lineHeight: '34px',
		fontWeight: 500,
		color: colors.title,
	},
	list: { margin: '10px 0', paddingLeft: '24px' },
	listItem: { ...paragraph, margin: '0 0 10px' },
	link: { color: colors.text, textDecoration: 'underline' },
	strong: { fontWeight: 500, color: colors.link },
	highlight: { color: colors.link },
	quote: { ...paragraph, fontStyle: 'italic' },
	testimonial: { margin: '20px 0', paddingLeft: '20px', borderLeft: `4px solid ${colors.highlight}` },
	testimonialQuote: { ...paragraph, margin: '0 0 8px', color: colors.link },
	testimonialSource: { ...paragraph, margin: 0, fontSize: '16px', lineHeight: '22px', color: colors.muted },
	card: { margin: '20px 0', padding: '20px 24px 24px', borderRadius: '16px', backgroundColor: colors.card },
	cardLabelRow: { ...paragraph, margin: '0 0 24px', fontSize: '14px', lineHeight: '28px' },
	cardLabel: {
		display: 'inline-block',
		padding: '4px 14px',
		borderRadius: '999px',
		backgroundColor: colors.pill,
		fontWeight: 500,
		whiteSpace: 'nowrap',
	},
	cardTitle: { ...paragraph, margin: 0, fontWeight: 500 },
	cardText: { ...secondaryText, margin: '8px 0 0' },
	outlineButton: {
		display: 'inline-block',
		margin: '16px 8px 0 0',
		padding: '10px 20px',
		border: `2px solid ${colors.link}`,
		borderRadius: '50px',
		fontFamily,
		fontSize: '18px',
		color: colors.link,
	},
	image: { display: 'block', width: '100%', height: 'auto', margin: '20px 0', borderRadius: '12px' },
	sourceLink: { fontSize: '16px', color: colors.source, textDecoration: 'underline' },
	buttonRow: { padding: '20px 0 10px', textAlign: 'center' },
	button: {
		display: 'inline-block',
		padding: '16px 44px',
		borderRadius: '50px',
		backgroundColor: colors.link,
		fontFamily,
		fontSize: '20px',
		color: colors.buttonText,
		verticalAlign: 'middle',
	},
	buttonIcon: { display: 'inline-block', marginLeft: '10px', verticalAlign: 'middle' },
	inlineImage: { display: 'inline-block' },
	signer: { padding: '30px 0' },
	signerPortraitColumn: { width: '140px', verticalAlign: 'middle' },
	portrait: { borderRadius: '50%' },
	signerText: { ...paragraph, margin: 0 },
	// A percentage width lets the table column shrink on 320px screens. max-width alone does not.
	signature: { margin: '12px 0 8px', width: '100%', maxWidth: '200px', height: 'auto' },
	divider: { borderColor: colors.divider, margin: '40px 0 30px' },
	footerDivider: { borderColor: colors.divider, margin: '30px 0 40px' },
	footer: { padding: '0 0 24px' },
	footerLogoColumn: { verticalAlign: 'top' },
	footerTextColumn: { textAlign: 'right', verticalAlign: 'top' },
	footerText: { ...paragraph, margin: 0, fontSize: '16px', lineHeight: '20px' },
	footerLink: { color: colors.text, textDecoration: 'none' },
} satisfies Record<string, CSSProperties>;
