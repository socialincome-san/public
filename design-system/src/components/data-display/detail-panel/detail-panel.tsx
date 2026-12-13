import { type ReactNode } from 'react';

type DetailPanelProps = {
	title: string;
	// A key figure shown large below the title
	value?: string;
	children?: ReactNode;
	// E.g. a map: between title and content on small screens, beside them on medium and extra-large screens, above
	// them on large screens
	media?: ReactNode;
};

// When the layout stretches a panel to line up with its neighbours, the action at the end moves to the bottom edge
export const DetailPanel = ({ title, value, children, media }: DetailPanelProps) => {
	const heading = <h2 className="text-foreground text-xl font-bold">{title}</h2>;

	if (media) {
		return (
			<div className="bg-card grid grid-cols-1 gap-5 overflow-hidden rounded-xl p-4 shadow-lg md:grid-cols-[1fr_274px] md:grid-rows-[auto_1fr] md:gap-x-6 lg:flex lg:flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_50%]">
				<div className="px-3 pt-2 lg:px-2">{heading}</div>
				<div className="h-[341px] w-full md:col-start-2 md:row-[1/3] lg:order-first lg:h-auto lg:min-h-[200px] lg:flex-1 xl:order-none xl:min-h-[341px]">
					{media}
				</div>
				<div className="flex flex-col items-start gap-5 px-3 pb-3 lg:gap-8 lg:px-2 lg:pb-2 [&>:last-child]:mt-auto">
					{children}
				</div>
			</div>
		);
	}

	if (value !== undefined) {
		return (
			<div className="bg-card flex h-full flex-col items-start gap-8 rounded-xl px-7 pt-6 pb-7 shadow-lg lg:p-6">
				{heading}
				<p className="text-foreground text-6xl font-light">{value}</p>
				{children ? <div className="mt-auto">{children}</div> : null}
			</div>
		);
	}

	return (
		<div className="bg-card flex flex-col gap-6 rounded-xl px-7 pt-6 pb-7 shadow-lg lg:p-6 [&>:last-child]:mt-auto">
			{heading}
			{children}
		</div>
	);
};
