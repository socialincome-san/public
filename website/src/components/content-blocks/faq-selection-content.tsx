'use client';

import type { FaqItem } from '@/components/content-blocks/faq-selection.utils';
import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import { storyblokRichTextMarkResolvers } from '@/components/storyblok/rich-text/shared-resolvers';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import * as RadixAccordion from '@radix-ui/react-accordion';
import { Button } from '@socialincome/design-system/actions/button/button';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import { ChevronDownIcon } from 'lucide-react';
import NextLink from 'next/link';
import { type ReactNode } from 'react';
import { NODE_PARAGRAPH, render, type RenderOptions } from 'storyblok-rich-text-react-renderer';

type FaqCta = {
	href: string;
	label: string;
};

type Props = {
	heading?: string;
	items: FaqItem[];
	cta?: FaqCta;
};

const questionNodeResolvers = {
	[NODE_PARAGRAPH]: (children: ReactNode) => <>{children}</>,
};

// The library declares no return type for render
const renderRichText: (document: StoryblokRichtext, options: RenderOptions) => ReactNode = render;

const FaqQuestion = ({ question }: { question: StoryblokRichtext }) =>
	renderRichText(question, {
		markResolvers: storyblokRichTextMarkResolvers,
		nodeResolvers: questionNodeResolvers,
		blokResolvers: {},
	});

export const FaqSelectionContent = ({ heading, items, cta }: Props) => {
	if (!items.length) {
		return null;
	}

	return (
		<div className="mx-auto max-w-4xl">
			{heading && (
				<div className="mb-8 md:mb-10">
					<SectionHeading bold>{heading}</SectionHeading>
				</div>
			)}
			<RadixAccordion.Root type="single" collapsible className="border-input w-full border-b">
				{items.map((item) => (
					<RadixAccordion.Item key={item.id} value={item.id} className="border-input border-b last:border-b-0">
						<RadixAccordion.Header className="flex">
							<RadixAccordion.Trigger className="group text-primary flex flex-1 items-start justify-between gap-4 py-6 text-lg md:text-xl">
								<span className="text-left">
									<FaqQuestion question={item.question} />
								</span>
								<ChevronDownIcon className="pointer-events-none mt-1 size-6 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180" />
							</RadixAccordion.Trigger>
						</RadixAccordion.Header>
						{item.answer && (
							<RadixAccordion.Content className="data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down text-primary overflow-hidden md:text-lg">
								<div className="pb-6 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
									<RichTextRenderer richTextDocument={item.answer} />
								</div>
							</RadixAccordion.Content>
						)}
					</RadixAccordion.Item>
				))}
			</RadixAccordion.Root>
			{cta && (
				<div className="mt-6 flex justify-center">
					<Button variant="outline" asChild>
						<NextLink href={cta.href}>{cta.label}</NextLink>
					</Button>
				</div>
			)}
		</div>
	);
};
