import { BlockButton, hasBlockButton } from '@/components/content-blocks/block-button';
import { blockMargins } from '@/components/content-blocks/block-margins';
import type { CtaBanner } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getStoryblokImageObjectPosition } from '@/lib/storyblok/storyblok-utils';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { CtaBanner as CtaBannerView } from '@socialincome/design-system/layout/cta-banner/cta-banner';
import { storyblokEditable } from '@storyblok/react';

type Props = {
	blok: CtaBanner;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const CtaBannerBlock = ({ blok, lang, currency }: Props) => {
	const button = blok.button?.[0];
	if (!blok.title || !hasBlockButton(button, blok.buttonAction, lang, currency)) {
		return null;
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<CtaBannerView
				title={blok.title}
				description={blok.description}
				imageSrc={blok.image?.filename ?? undefined}
				imagePosition={getStoryblokImageObjectPosition(blok.image)}
				action={
					<BlockButton button={button} action={blok.buttonAction} variant="secondary" lang={lang} currency={currency} />
				}
			/>
		</BlockWrapper>
	);
};
