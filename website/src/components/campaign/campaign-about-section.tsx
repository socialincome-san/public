import type { HeroHeaderImage } from '@/components/storyblok/shared/hero-header';
import { focusToObjectPosition } from '@/lib/storyblok/storyblok-image-focus';
import {
	formatStoryblokResizeUrl,
	getDimensionsFromStoryblokImageUrl,
	getScaledAssetDimensions,
} from '@/lib/storyblok/storyblok-utils';
import { isSafeHref } from '@/lib/utils/string-utils';
import { Button } from '@socialincome/design-system/actions/button/button';
import { cn } from '@socialincome/design-system/cn';
import { InstagramIcon, TiktokIcon, XIcon } from '@socialincome/design-system/icons/social-icons/social-icons';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { ExternalLink } from 'lucide-react';
import NextImage from 'next/image';
import type { CSSProperties, ReactNode } from 'react';
import { CampaignMarkdown } from './campaign-markdown';

const SECTION_IMAGE_MAX_WIDTH = 500;

type Props = {
	heading: string;
	sectionDescription?: string | null;
	sectionImage?: HeroHeaderImage | null;
	instagramHandle?: string | null;
	xHandle?: string | null;
	tiktokHandle?: string | null;
	linkWebsite?: string | null;
};

const trimToNull = (value?: string | null) => {
	const trimmed = value?.trim();
	if (!trimmed) {
		return null;
	}

	return trimmed;
};

const getSocialHandle = (value?: string | null) => {
	const handle = trimToNull(value)?.replace(/^@+/, '');
	if (!handle) {
		return null;
	}

	return handle;
};

const getWebsiteHref = (value?: string | null) => {
	const trimmed = trimToNull(value);
	if (!trimmed) {
		return null;
	}

	const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

	return isSafeHref(href) ? href : null;
};

const getWebsiteLabel = (href: string) => {
	try {
		const url = new URL(href);
		const path = url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '');

		return `${url.host}${path}`;
	} catch {
		return href.replace(/^https?:\/\//i, '').replace(/\/$/, '');
	}
};

type SocialLinkProps = {
	href: string;
	label: string;
	iconOnly?: boolean;
	children: ReactNode;
};

const SocialLink = ({ href, label, iconOnly = false, children }: SocialLinkProps) => (
	<Button variant="outline" size={iconOnly ? 'icon' : 'md'} asChild>
		<a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
			{children}
		</a>
	</Button>
);

export const CampaignAboutSection = ({
	heading,
	sectionDescription,
	sectionImage,
	instagramHandle,
	xHandle,
	tiktokHandle,
	linkWebsite,
}: Props) => {
	const description = trimToNull(sectionDescription);
	const tiktok = getSocialHandle(tiktokHandle);
	const x = getSocialHandle(xHandle);
	const instagram = getSocialHandle(instagramHandle);
	const websiteHref = getWebsiteHref(linkWebsite);
	const websiteLabel = websiteHref ? getWebsiteLabel(websiteHref) : null;
	const scaledSectionImage = sectionImage?.filename
		? getScaledAssetDimensions({ filename: sectionImage.filename }, SECTION_IMAGE_MAX_WIDTH)
		: null;
	const imageSrc =
		scaledSectionImage && sectionImage?.filename
			? formatStoryblokResizeUrl(sectionImage.filename, scaledSectionImage.width, scaledSectionImage.height)
			: null;
	const naturalSectionImageDimensions = sectionImage?.filename
		? getDimensionsFromStoryblokImageUrl(sectionImage.filename)
		: null;
	const objectPosition =
		sectionImage?.focus && naturalSectionImageDimensions?.width && naturalSectionImageDimensions?.height
			? focusToObjectPosition(sectionImage.focus, naturalSectionImageDimensions.width, naturalSectionImageDimensions.height)
			: undefined;
	const imageStyle: (CSSProperties & Record<`--${string}`, string>) | undefined = objectPosition
		? { '--section-image-object-position': objectPosition }
		: undefined;
	const hasLinks = Boolean(tiktok ?? x ?? instagram ?? websiteHref);
	const showTextCard = Boolean(description ?? hasLinks);

	if (!showTextCard && !imageSrc) {
		return null;
	}

	return (
		<BlockWrapper marginTop="lg" marginBottom="lg">
			<section
				className={cn(
					'grid items-stretch gap-8',
					showTextCard && imageSrc && 'md:grid-cols-[minmax(0,4fr)_minmax(280px,2fr)]',
				)}
			>
				{showTextCard ? (
					<div className="bg-card flex min-w-0 flex-col rounded-3xl p-8 shadow-lg md:p-10">
						<div className="flex flex-col items-start gap-5">
							<h2 className="text-foreground text-3xl leading-none font-semibold text-pretty">{heading}</h2>
							{description ? <CampaignMarkdown>{description}</CampaignMarkdown> : null}
							{hasLinks ? (
								<div className="flex flex-wrap items-center gap-2">
									{tiktok ? (
										<SocialLink
											href={`https://www.tiktok.com/@${encodeURIComponent(tiktok)}`}
											label={`TikTok @${tiktok}`}
											iconOnly
										>
											<TiktokIcon />
										</SocialLink>
									) : null}
									{x ? (
										<SocialLink href={`https://x.com/${encodeURIComponent(x)}`} label={`X @${x}`} iconOnly>
											<XIcon />
										</SocialLink>
									) : null}
									{instagram ? (
										<SocialLink
											href={`https://www.instagram.com/${encodeURIComponent(instagram)}`}
											label={`Instagram @${instagram}`}
										>
											<InstagramIcon />
											<span>@{instagram}</span>
										</SocialLink>
									) : null}
									{websiteHref && websiteLabel ? (
										<SocialLink href={websiteHref} label={websiteLabel}>
											<span>{websiteLabel}</span>
											<ExternalLink aria-hidden="true" />
										</SocialLink>
									) : null}
								</div>
							) : null}
						</div>
					</div>
				) : null}
				{imageSrc ? (
					<div className="bg-card flex min-h-72 w-full min-w-0 flex-col overflow-hidden rounded-3xl p-3 shadow-lg">
						<div className="relative h-full min-h-64 overflow-hidden rounded-xl" style={imageStyle}>
							<NextImage
								src={imageSrc}
								alt={sectionImage?.alt ?? ''}
								fill
								sizes="(max-width: 767px) 100vw, 33vw"
								className={cn('object-cover', objectPosition && '[object-position:var(--section-image-object-position)]')}
								loading="lazy"
							/>
						</div>
					</div>
				) : null}
			</section>
		</BlockWrapper>
	);
};
