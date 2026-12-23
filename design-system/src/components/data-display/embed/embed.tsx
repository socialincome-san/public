import { type ReactNode } from 'react';
import { cn } from '../../../cn';

type EmbedProps = {
	caption?: string;
} & (
	| {
			src: string;
			// Accessible name of the frame, e.g. "Event calendar".
			title: string;
			// Height in pixels. Without it, the frame keeps a 16:9 ratio.
			height?: number;
			children?: never;
	  }
	// A player of its own, such as a <video>, in the same 16:9 frame instead of an iframe.
	| { children: ReactNode; src?: never; title?: never; height?: never }
);

// Third-party content runs sandboxed: it may run its own scripts and open links in new tabs, but cannot navigate this page.
// Video players need allow-presentation to cast to a TV.
const SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation';

export const Embed = ({ src, title, height, caption, children }: EmbedProps) => (
	<figure className="w-full">
		{src === undefined ? (
			<div className="aspect-video w-full overflow-hidden rounded-xl *:size-full">{children}</div>
		) : (
			<iframe
				src={src}
				title={title}
				height={height}
				sandbox={SANDBOX}
				allow="fullscreen"
				loading="lazy"
				referrerPolicy="strict-origin-when-cross-origin"
				className={cn('w-full rounded-xl border-0', !height && 'aspect-video')}
			/>
		)}
		{caption ? <figcaption className="text-muted-foreground mt-3 text-sm">{caption}</figcaption> : null}
	</figure>
);
