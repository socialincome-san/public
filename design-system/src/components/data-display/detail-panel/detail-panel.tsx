import { type ReactNode } from 'react';

type DetailPanelProps = {
	title: string;
	// A key figure shown large below the title
	value?: string;
	children?: ReactNode;
	// E.g. a link or dialog trigger: after the content, moved to the bottom edge when the layout stretches the panel
	action?: ReactNode;
	// E.g. a map: between title and content on small screens, beside them on medium and extra-large screens, above
	// them on large screens
	media?: ReactNode;
};

export const DetailPanel = ({ title, value, children, action, media }: DetailPanelProps) => {
	const heading = <h2 className="text-foreground text-xl font-bold">{title}</h2>;
	const actionSlot = action ? <div className="mt-auto flex">{action}</div> : null;

	if (media) {
		return (
			<div className="bg-card grid grid-cols-1 gap-5 overflow-hidden rounded-xl p-4 shadow-lg md:grid-cols-[1fr_274px] md:grid-rows-[auto_1fr] md:gap-x-0 lg:flex lg:flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_50%] xl:gap-x-6">
				<div className="px-3 pt-2 lg:px-2">{heading}</div>
				<div className="h-[341px] w-full md:col-start-2 md:row-[1/3] lg:order-first lg:grid lg:h-auto lg:min-h-[200px] lg:flex-1 xl:order-none xl:min-h-[341px]">
					{media}
				</div>
				<div className="flex flex-col items-start gap-5 px-3 pb-3 lg:gap-8 lg:px-2 lg:pb-2">
					{children}
					{actionSlot}
				</div>
			</div>
		);
	}

	if (value !== undefined) {
		return (
			<div className="bg-card flex h-full flex-col items-start gap-8 rounded-xl px-7 pt-6 pb-7 shadow-lg lg:p-6">
				{heading}
				<p className="text-foreground text-6xl font-light">{value}</p>
				{children}
				{actionSlot}
			</div>
		);
	}

	return (
		<div className="bg-card flex flex-col gap-6 rounded-xl px-7 pt-6 pb-7 shadow-lg lg:p-6">
			{heading}
			{children}
			{actionSlot}
		</div>
	);
};
