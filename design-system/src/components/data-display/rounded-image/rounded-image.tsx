import Image from 'next/image';

type RoundedImageProps = {
	src: string;
	alt: string;
} & (
	| { vector?: false; width: number; height: number }
	/** Vector: served as is, so an SVG is not turned into pixels by the app's image loader */
	| { vector: true; width?: number; height?: number }
);

const imageClassName = 'h-auto w-full rounded-2xl';

export const RoundedImage = (props: RoundedImageProps) =>
	props.vector ? (
		<img src={props.src} alt={props.alt} width={props.width} height={props.height} className={imageClassName} />
	) : (
		<Image src={props.src} alt={props.alt} width={props.width} height={props.height} className={imageClassName} />
	);
