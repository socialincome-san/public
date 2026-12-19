import { cva } from 'class-variance-authority';
import { type ReactNode } from 'react';
import { cn } from '../../../cn';
import { CardAlertFooter, type CardAlertFooterVariant } from '../../feedback/card-alert-footer/card-alert-footer';

type SplitSectionProps = {
	eyebrow?: string;
	// Wrap the words to emphasise in <strong>
	headline: ReactNode;
	// 1 when the section opens a page
	headingLevel?: 1 | 2;
	// Paragraphs are separated by a blank line
	description?: string;
	// Formatted text in place of `description`, e.g. rich text with headings and lists
	body?: ReactNode;
	// Below the headline, e.g. a video link or a certification
	intro?: ReactNode;
	// headline: beside the statement, the content starts level with the headline instead of above it
	contentAlign?: 'top' | 'headline';
	children: ReactNode;
};

export const SplitSection = ({
	eyebrow,
	headline,
	headingLevel = 2,
	description,
	body,
	intro,
	contentAlign = 'top',
	children,
}: SplitSectionProps) => {
	const Heading = headingLevel === 1 ? 'h1' : 'h2';
	// The eyebrow gets a row of its own, so the content starts level with the headline however many lines the eyebrow takes
	const hasEyebrowRow = contentAlign === 'headline' && Boolean(eyebrow);

	return (
		<section
			className={cn(
				'grid gap-8 py-6 sm:grid-cols-2 sm:items-start sm:gap-12 md:gap-20 md:py-10',
				hasEyebrowRow && 'sm:gap-y-3 md:gap-y-3',
			)}
		>
			<div
				className={cn(
					'flex max-w-3xl flex-col gap-3 sm:pt-8',
					hasEyebrowRow && 'sm:row-span-2 sm:grid sm:grid-rows-subgrid',
				)}
			>
				{eyebrow ? <p className="text-foreground text-sm font-medium">{eyebrow}</p> : null}
				<div className="flex flex-col gap-3">
					<Heading className="text-foreground text-4xl leading-tight font-normal md:text-5xl md:leading-[54px] [&_strong]:font-bold">
						{headline}
					</Heading>
					{description ? <p className="text-foreground mt-2 text-lg leading-7 whitespace-pre-line">{description}</p> : null}
					{body ? <div className="text-foreground mt-2 text-lg leading-7">{body}</div> : null}
					{intro ? <div className="mt-4">{intro}</div> : null}
				</div>
			</div>
			<div
				className={cn(
					'flex flex-col gap-4',
					contentAlign === 'headline' && (hasEyebrowRow ? 'sm:col-start-2 sm:row-start-2' : 'sm:pt-8'),
				)}
			>
				{children}
			</div>
		</section>
	);
};

const statusShellVariants = cva('rounded-4xl', {
	variants: {
		variant: {
			confirm: 'bg-confirm-foreground',
			secondary: 'bg-secondary',
		},
	},
});

type SplitSectionCardProps = {
	title: string;
	// 2 when the section's headline is the page's h1, so the outline does not skip a level
	headingLevel?: 2 | 3;
	children: ReactNode;
	align?: 'stretch' | 'center';
	// A coloured strip below the card, e.g. a key figure
	status?: { text: string; variant: CardAlertFooterVariant };
};

export const SplitSectionCard = ({
	title,
	headingLevel = 3,
	children,
	align = 'stretch',
	status,
}: SplitSectionCardProps) => {
	const Heading = headingLevel === 2 ? 'h2' : 'h3';
	const card = (
		<div
			className={cn(
				'bg-card shadow-card relative flex w-full flex-col gap-6 rounded-4xl px-6 pt-6 pb-8 sm:gap-7 sm:px-8 sm:pt-7 sm:pb-10',
				align === 'center' && 'items-center',
			)}
		>
			<Heading className="text-foreground w-full text-2xl leading-none font-medium">{title}</Heading>
			{children}
		</div>
	);

	if (!status) {
		return card;
	}

	return (
		<div className={statusShellVariants({ variant: status.variant })}>
			{card}
			<CardAlertFooter text={status.text} variant={status.variant} inset="lg" />
		</div>
	);
};
