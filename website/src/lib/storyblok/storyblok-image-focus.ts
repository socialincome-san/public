const STORYBLOK_FOCUS_REGEX = /^\d+x\d+:\d+x\d+$/;

export type StoryblokFocusPoint = {
	x: number;
	y: number;
};

type ObjectCoverLayout = {
	scale: number;
	offsetX: number;
	offsetY: number;
};

export const toStoryblokFocus = (x: number, y: number): string => `${x}x${y}:${x + 1}x${y + 1}`;

export const parseStoryblokFocus = (focus: string | null | undefined): StoryblokFocusPoint | null => {
	if (!focus || !STORYBLOK_FOCUS_REGEX.test(focus)) {
		return null;
	}
	const [start, end] = focus.split(':');
	const [startX, startY] = start.split('x').map(Number);
	const [endX, endY] = end.split('x').map(Number);
	if (!Number.isFinite(startX) || !Number.isFinite(startY) || !Number.isFinite(endX) || !Number.isFinite(endY)) {
		return null;
	}
	if (start === end || (endX === startX + 1 && endY === startY + 1)) {
		return { x: startX, y: startY };
	}

	return null;
};

export const normalizeStoryblokFocusForImageService = (focus: string): string => {
	const parsed = parseStoryblokFocus(focus);
	if (!parsed) {
		return focus;
	}
	const [start, end] = focus.split(':');

	return start === end ? toStoryblokFocus(parsed.x, parsed.y) : focus;
};

export const isValidStoryblokFocus = (value: string | null | undefined): value is string =>
	typeof value === 'string' && STORYBLOK_FOCUS_REGEX.test(value);

export const focusToObjectPosition = (
	focus: string | null | undefined,
	naturalWidth: number,
	naturalHeight: number,
): string => {
	const parsed = parseStoryblokFocus(focus);
	if (!parsed || naturalWidth <= 0 || naturalHeight <= 0) {
		return '50% 50%';
	}

	const clampedX = Math.max(0, Math.min(naturalWidth, parsed.x));
	const clampedY = Math.max(0, Math.min(naturalHeight, parsed.y));

	return `${(clampedX / naturalWidth) * 100}% ${(clampedY / naturalHeight) * 100}%`;
};

export type StoryblokFocusRegion = {
	left: number;
	top: number;
	right: number;
	bottom: number;
	/** Where the focus point sits inside the region, as a CSS `object-position` */
	objectPosition: string;
};

// A focus point near an edge would otherwise shrink the region to a sliver and blow the image up.
const MIN_FOCUS_REGION_SHARE = 0.5;

const getFocusRegionAxis = (point: number, size: number, anchor: number) => {
	const clampedPoint = Math.max(0, Math.min(size, point));
	const fitting = Math.min(clampedPoint / anchor, (size - clampedPoint) / (1 - anchor), size);
	// Whole pixels first, so the region the image service crops is the one the position is worked out from.
	const length = Math.max(1, Math.min(size, Math.round(Math.max(fitting, size * MIN_FOCUS_REGION_SHARE))));
	const start = Math.max(0, Math.min(size - length, Math.round(clampedPoint - length * anchor)));

	return { start, end: start + length, position: ((clampedPoint - start) / length) * 100 };
};

/**
 * The largest part of the image that puts the focus point at `anchor` (fractions of the region, each between 0 and 1).
 * Cropping to it and rendering with the returned `object-position` keeps the focus point at the anchor in a box of any
 * shape, which a crop around the centre can't do when the focus point lies off-centre.
 */
export const getStoryblokFocusRegion = (
	focus: string | null | undefined,
	naturalWidth: number,
	naturalHeight: number,
	anchor: { x: number; y: number },
): StoryblokFocusRegion | null => {
	const parsed = parseStoryblokFocus(focus);
	if (!parsed || naturalWidth <= 0 || naturalHeight <= 0) {
		return null;
	}
	const horizontal = getFocusRegionAxis(parsed.x, naturalWidth, anchor.x);
	const vertical = getFocusRegionAxis(parsed.y, naturalHeight, anchor.y);

	return {
		left: horizontal.start,
		top: vertical.start,
		right: horizontal.end,
		bottom: vertical.end,
		objectPosition: `${horizontal.position.toFixed(2)}% ${vertical.position.toFixed(2)}%`,
	};
};

export const clickToStoryblokFocus = (
	clickX: number,
	clickY: number,
	containerWidth: number,
	containerHeight: number,
	naturalWidth: number,
	naturalHeight: number,
	currentFocus?: string | null,
): string => {
	const current = parseStoryblokFocus(currentFocus);
	const objectPositionXPercent = current && naturalWidth > 0 ? (current.x / naturalWidth) * 100 : 50;
	const objectPositionYPercent = current && naturalHeight > 0 ? (current.y / naturalHeight) * 100 : 50;
	const { scale, offsetX, offsetY } = getObjectCoverLayout(
		containerWidth,
		containerHeight,
		naturalWidth,
		naturalHeight,
		objectPositionXPercent,
		objectPositionYPercent,
	);
	const imageX = Math.round((clickX - offsetX) / scale);
	const imageY = Math.round((clickY - offsetY) / scale);

	return toStoryblokFocus(
		Math.max(0, Math.min(Math.max(naturalWidth - 1, 0), imageX)),
		Math.max(0, Math.min(Math.max(naturalHeight - 1, 0), imageY)),
	);
};

export const focusToMarkerPosition = (
	focus: string,
	containerWidth: number,
	containerHeight: number,
	naturalWidth: number,
	naturalHeight: number,
): { x: number; y: number } | null => {
	const parsed = parseStoryblokFocus(focus);
	if (!parsed || containerWidth <= 0 || containerHeight <= 0 || naturalWidth <= 0 || naturalHeight <= 0) {
		return null;
	}
	const { scale, offsetX, offsetY } = getObjectCoverLayout(
		containerWidth,
		containerHeight,
		naturalWidth,
		naturalHeight,
		(parsed.x / naturalWidth) * 100,
		(parsed.y / naturalHeight) * 100,
	);

	return { x: parsed.x * scale + offsetX, y: parsed.y * scale + offsetY };
};

const getObjectCoverLayout = (
	containerWidth: number,
	containerHeight: number,
	naturalWidth: number,
	naturalHeight: number,
	objectPositionXPercent: number,
	objectPositionYPercent: number,
): ObjectCoverLayout => {
	const scale = Math.max(containerWidth / naturalWidth, containerHeight / naturalHeight);
	const renderedWidth = naturalWidth * scale;
	const renderedHeight = naturalHeight * scale;

	return {
		scale,
		offsetX: (containerWidth - renderedWidth) * (objectPositionXPercent / 100),
		offsetY: (containerHeight - renderedHeight) * (objectPositionYPercent / 100),
	};
};
