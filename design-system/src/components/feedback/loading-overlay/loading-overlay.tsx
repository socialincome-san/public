import { Loader2 } from 'lucide-react';
import { type ReactNode } from 'react';

type LoadingOverlayProps = {
	isLoading: boolean;
	label: string;
	children: ReactNode;
};

export const LoadingOverlay = ({ isLoading, label, children }: LoadingOverlayProps) => (
	<div className="relative">
		{children}
		{isLoading && (
			<div role="status" aria-label={label} className="bg-card absolute inset-0 flex justify-center opacity-80">
				{/* Sticky, so it stays in view while tall content scrolls */}
				<Loader2 aria-hidden className="sticky top-1/2 size-6 motion-safe:animate-spin" />
			</div>
		)}
	</div>
);
