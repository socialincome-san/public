import { cva } from 'class-variance-authority';
import { PlusIcon } from 'lucide-react';
import { cn } from '../../../cn';
import { type WalletBadge, type WalletFooterColumn, type WalletSize, type WalletVariant } from './wallet.types';

const contentVariants = cva('min-w-0 flex-1', {
	variants: { size: { default: 'pt-9', sm: 'pt-5' } },
});

const innerVariants = cva('h-full min-w-0 pt-0', {
	variants: { size: { default: 'px-7 pb-8', sm: 'px-4 pb-4' } },
});

const titleVariants = cva('leading-none font-normal wrap-break-word whitespace-normal', {
	variants: { size: { default: 'mb-3 text-4xl', sm: 'text-xl' } },
});

type WalletFrontProps = {
	variant: WalletVariant;
	size: WalletSize;
	title: string;
	subtitle?: string | null;
	badge?: WalletBadge;
	footerLeft?: WalletFooterColumn;
	footerRight?: WalletFooterColumn;
};

export const WalletFront = ({ variant, size, title, subtitle, badge, footerLeft, footerRight }: WalletFrontProps) => (
	<div className="drop-shadow-card flex min-h-[calc(100cqw/1.9)] w-full min-w-0 grow" data-testid="wallet-front">
		<WalletFrontContent
			variant={variant}
			size={size}
			title={title}
			subtitle={subtitle}
			badge={badge}
			footerLeft={footerLeft}
			footerRight={footerRight}
		/>
	</div>
);

const WalletFrontContent = ({ variant, size, title, subtitle, badge, footerLeft, footerRight }: WalletFrontProps) => {
	// A narrow wallet has no room for a long value next to the right column: from six digits the prefix moves
	// into the label, from seven both values shrink together
	const digits = footerLeft?.value.replace(/\D/g, '').length ?? 0;
	const prefixInLabel = digits >= 6;
	const footerValueSize = digits >= 7 ? 'text-3xl @sm:text-4xl' : 'text-4xl';

	return (
		<div
			className={cn(
				contentVariants({ size }),
				variant === 'default' ? 'text-primary-foreground' : 'text-card-foreground',
				'[background:var(--wallet-front-bg)]',
				'[clip-path:polygon(100%_0%,_100%_100%,_0%_100%,_0%_0%,_var(--slant-shift)_0%,_var(--slant-position)_var(--slant-height),_calc(100%_-_var(--slant-position))_var(--slant-height),_calc(100%_-_var(--slant-shift))_0%)]',
			)}
		>
			<div className={innerVariants({ size })}>
				{variant === 'default' ? (
					<div className="flex h-full w-full min-w-0 flex-col items-start gap-2">
						<div className="w-full min-w-0">
							<h2 className={titleVariants({ size })}>{title}</h2>
							{size === 'default' || subtitle ? (
								<p className="mb-3 line-clamp-1 w-full min-w-0 text-base leading-6 font-medium">{subtitle}</p>
							) : null}
							{badge ? <div className="mt-1">{badge}</div> : null}
						</div>

						{footerLeft || footerRight ? (
							<div className="mt-auto flex w-full min-w-0 flex-wrap items-end justify-between gap-x-4 gap-y-3">
								<div className="flex min-w-0 flex-col items-start">
									{footerLeft ? (
										<>
											<p className="text-base leading-6 font-medium">
												{footerLeft.label}
												{footerLeft.prefix && prefixInLabel ? (
													<span className="@sm:hidden"> {footerLeft.prefix}</span>
												) : null}
											</p>
											<p
												className={cn(
													'flex min-w-0 flex-wrap items-baseline gap-x-3 leading-none font-normal',
													footerValueSize,
												)}
											>
												{footerLeft.prefix ? (
													<span
														className={cn('shrink-0 text-base leading-6 font-medium', prefixInLabel && 'hidden @sm:inline')}
													>
														{footerLeft.prefix}
													</span>
												) : null}
												<span>{footerLeft.value}</span>
											</p>
										</>
									) : null}
								</div>
								<div className="flex min-w-0 shrink-0 flex-col items-end">
									{footerRight ? (
										<>
											<p className="text-base leading-6 font-medium">{footerRight.label}</p>
											<p className={cn('leading-none font-normal', footerValueSize)}>{footerRight.value}</p>
										</>
									) : null}
								</div>
							</div>
						) : null}
					</div>
				) : (
					<div className="flex h-full min-w-0 flex-col items-center justify-center gap-4">
						{/* Decorative: the whole wallet is the link, so this must not be a nested button */}
						<span
							className="bg-secondary text-secondary-foreground flex size-12 items-center justify-center rounded-full shadow-xs"
							aria-hidden
						>
							<PlusIcon className="size-6" />
						</span>
						<p className="line-clamp-2 min-h-[2.5em] w-full min-w-0 text-center text-2xl leading-tight wrap-break-word whitespace-normal">
							{title}
						</p>
					</div>
				)}
			</div>
		</div>
	);
};
