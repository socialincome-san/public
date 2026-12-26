import type { Testimonial as StoryblokTestimonial } from '@/generated/storyblok/types/109655/storyblok-components';
import { QuoteIcon } from '@socialincome/design-system/icons/custom-icons/custom-icons';
import NextImage from 'next/image';

type Props = {
	entry: StoryblokTestimonial;
};

export const Testimonial = ({ entry }: Props) => (
	<div className="bg-card h-full overflow-hidden rounded-xl p-3">
		<div className="grid h-full grid-cols-1 md:grid-cols-[minmax(0,1fr)_281px]">
			<div className="flex flex-col justify-between gap-8 p-8 md:p-10">
				<span className="text-primary self-start">
					<QuoteIcon />
				</span>
				<p className="text-foreground text-lg leading-snug lg:text-2xl">{entry.quote}</p>
				<div className="flex items-center gap-3">
					{entry.image?.filename && (
						<div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full md:hidden">
							<NextImage src={entry.image.filename} alt={entry.image.alt ?? ''} fill sizes="48px" className="object-cover" />
						</div>
					)}
					<p className="text-foreground text-base font-medium">
						{entry.country ? `${entry.name}, ${entry.country}` : entry.name}
					</p>
				</div>
			</div>
			<div className="relative hidden min-h-[433px] w-[281px] overflow-hidden rounded-lg md:block">
				{entry.image?.filename && (
					<NextImage src={entry.image.filename} alt={entry.image.alt ?? ''} fill sizes="281px" className="object-cover" />
				)}
			</div>
		</div>
	</div>
);
