import { cva } from 'class-variance-authority';
import { AlertCircle, CheckCircle, TriangleAlert } from 'lucide-react';
import * as React from 'react';
import { type WithoutClassName } from '../../../without-class-name';

type Status = 'positive' | 'warning' | 'critical' | 'neutral';

const iconVariants = cva('size-4 shrink-0', {
	variants: {
		status: {
			positive: 'text-confirm',
			warning: 'text-warning',
			critical: 'text-destructive',
			neutral: 'text-muted-foreground',
		},
	},
});

const icons = {
	positive: CheckCircle,
	warning: AlertCircle,
	critical: TriangleAlert,
	neutral: AlertCircle,
} satisfies Record<Status, unknown>;

type StatusIndicatorProps = WithoutClassName<React.HTMLAttributes<HTMLSpanElement>> & {
	status: Status;
	label: React.ReactNode;
};

/** A status icon before its text. The icon is decorative: the label says the status. */
export const StatusIndicator = React.forwardRef<HTMLSpanElement, StatusIndicatorProps>(
	({ status, label, ...props }, ref) => {
		const Icon = icons[status];

		return (
			<span ref={ref} className="inline-flex items-center gap-2" {...props}>
				<Icon className={iconVariants({ status })} aria-hidden />
				<span>{label}</span>
			</span>
		);
	},
);
StatusIndicator.displayName = 'StatusIndicator';
