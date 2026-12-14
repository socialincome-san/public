/** @jest-environment jsdom */

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { PhotoGallery } from './photo-gallery';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, configurable: true });

jest.mock('next/image', () => ({
	__esModule: true,
	default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

// jsdom has no matchMedia: a desktop with a mouse, no reduced motion
Object.defineProperty(window, 'matchMedia', {
	value: (query: string) => ({
		matches: query === '(width >= 48rem)',
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	}),
});

const photos = (count: number) =>
	Array.from({ length: count }, (_, index) => ({
		id: String(index),
		src: `/photo-${index + 1}.webp`,
		alt: `Photo ${index + 1}`,
		openLabel: `Open photo ${index + 1} of ${count}: Photo ${index + 1}`,
	}));

const labels = { close: 'Close', previous: 'Previous photo', next: 'Next photo' };

let container: HTMLDivElement;
let root: Root;

const render = (count: number) =>
	act(() => root.render(<PhotoGallery seed="gallery" title="Field visit" photos={photos(count)} labels={labels} />));

const button = (name: string) => {
	const match = document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
	if (!match) {
		throw new Error(`No button named "${name}"`);
	}

	return match;
};
const click = (name: string) => act(() => button(name).click());
const press = (key: string) =>
	act(() => {
		document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
	});
const dialog = () => document.querySelector('[role="dialog"]');
const counter = () => dialog()?.querySelector('[aria-live]')?.textContent;

beforeEach(() => {
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
});

test('renders nothing without photos', () => {
	render(0);

	expect(container.innerHTML).toBe('');
});

test('lays every photo of the pile out the same on the server and in the browser', () => {
	const transforms = (markup: string) => markup.match(/translate\(calc\(.*?scale\([\d.]+\)/g) ?? [];
	const server = transforms(
		renderToString(<PhotoGallery seed="gallery" title="Field visit" photos={photos(8)} labels={labels} />),
	);
	render(8);

	expect(server).toHaveLength(8);
	expect(server[0]).toBe(
		'translate(calc(2px * var(--gallery-pile-scale)), calc(0px * var(--gallery-pile-scale))) rotate(2deg) scale(1)',
	);
	expect(transforms(container.innerHTML)).toEqual(server);
});

test('shows one straight photo without a pile', () => {
	render(1);

	expect(container.querySelector('button')?.getAttribute('style')).toContain(
		'translate(calc(0px * var(--gallery-pile-scale)), calc(0px * var(--gallery-pile-scale))) rotate(0deg) scale(1)',
	);
});

test('shows at most 18 photos, in the pile and in the detail view, and warns that it left some out', () => {
	const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
	render(25);

	expect(container.querySelectorAll('button')).toHaveLength(18);
	expect(warn).toHaveBeenCalledWith(expect.stringContaining('got 25 photos and shows the first 18'));
	warn.mockRestore();

	click('Open photo 4 of 25: Photo 4');

	expect(counter()).toBe('4 / 18');
	expect(dialog()?.querySelectorAll('img')).toHaveLength(18);
});

test('lays the pile out fanned or stacked', () => {
	const offsets = (pile?: 'spread' | 'stacked') => {
		act(() =>
			root.render(<PhotoGallery seed="gallery" title="Field visit" photos={photos(8)} labels={labels} pile={pile} />),
		);

		return [...container.querySelectorAll('button')].flatMap((card) =>
			[...(card.getAttribute('style') ?? '').matchAll(/calc\((-?\d+)px/g)].map((match) => Math.abs(Number(match[1]))),
		);
	};

	expect(Math.max(...offsets('stacked'))).toBeLessThanOrEqual(12);
	expect(Math.max(...offsets())).toBeGreaterThan(20);
	expect(container.querySelector('figure')?.style.getPropertyValue('--gallery-spread-md')).toBe('1.7');
});

test('keeps a hidden title for screen readers and gives the pile no room for it', () => {
	const stage = () => container.querySelector('figure')?.style.getPropertyValue('--gallery-stage-md');
	render(8);
	const withTitle = stage();
	expect(container.querySelector('figcaption')?.className).not.toContain('sr-only');

	act(() => root.render(<PhotoGallery seed="gallery" title="Field visit" photos={photos(8)} labels={labels} hideTitle />));

	expect(container.querySelector('figcaption')?.textContent).toBe('Field visit');
	expect(container.querySelector('figcaption')?.className).toBe('sr-only');
	expect(parseInt(stage() ?? '', 10)).toBeLessThan(parseInt(withTitle ?? '', 10));
});

test('marks the bar of the current photo', () => {
	render(4);
	click('Open photo 2 of 4: Photo 2');

	const bars = () => [...(dialog()?.querySelectorAll('button[aria-label^="Open photo"]') ?? [])];
	expect(bars()).toHaveLength(4);
	expect(bars().map((bar) => bar.getAttribute('aria-current'))).toEqual([null, 'true', null, null]);

	act(() => {
		bars()[3].dispatchEvent(new MouseEvent('click', { bubbles: true }));
	});
	expect(counter()).toBe('4 / 4');
	expect(bars().map((bar) => bar.getAttribute('aria-current'))).toEqual([null, null, null, 'true']);
});

test('opens the clicked photo and closes again', () => {
	render(5);

	expect(dialog()).toBeNull();

	click('Open photo 3 of 5: Photo 3');

	expect(dialog()?.getAttribute('aria-modal')).toBe('true');
	expect(counter()).toBe('3 / 5');
	expect(dialog()?.querySelector('[aria-current="true"] img')?.getAttribute('alt')).toBe('Photo 3');

	click('Close');

	expect(dialog()).toBeNull();
});

test('moves between the photos with the arrow keys and stops at the ends', () => {
	render(3);
	click('Open photo 2 of 3: Photo 2');

	press('ArrowRight');
	expect(counter()).toBe('3 / 3');
	expect(button('Next photo').getAttribute('aria-disabled')).toBe('true');

	press('ArrowRight');
	expect(counter()).toBe('3 / 3');

	press('ArrowLeft');
	press('ArrowLeft');
	expect(counter()).toBe('1 / 3');
	expect(button('Previous photo').getAttribute('aria-disabled')).toBe('true');

	press('ArrowLeft');
	expect(counter()).toBe('1 / 3');
});

test('moves between the photos with the buttons and a click on a neighbor', () => {
	render(4);
	click('Open photo 1 of 4: Photo 1');

	click('Next photo');
	expect(counter()).toBe('2 / 4');

	act(() => dialog()?.querySelector<HTMLImageElement>('img[alt="Photo 3"]')?.click());
	expect(counter()).toBe('3 / 4');

	click('Previous photo');
	expect(counter()).toBe('2 / 4');
});

test('keeps the focus and the arrow keys when a button reaches the end', () => {
	render(3);
	click('Open photo 2 of 3: Photo 2');
	act(() => button('Next photo').focus());

	click('Next photo');
	expect(counter()).toBe('3 / 3');
	expect(document.activeElement).toBe(button('Next photo'));

	press('ArrowLeft');
	expect(counter()).toBe('2 / 3');
});

test('closes on a click beside the photos, not on a click on a photo', () => {
	render(3);
	click('Open photo 1 of 3: Photo 1');

	act(() => dialog()?.querySelector<HTMLImageElement>('img[alt="Photo 1"]')?.click());
	expect(dialog()).not.toBeNull();

	act(() => dialog()?.querySelector<HTMLElement>('[data-backdrop]:not([role="dialog"])')?.click());
	expect(dialog()).toBeNull();
});

test('closes on Escape and returns the focus to the photo that was opened', async () => {
	render(5);
	click('Open photo 3 of 5: Photo 3');

	expect(dialog()?.contains(document.activeElement)).toBe(true);

	press('Escape');
	// Radix hands the focus back in a timeout after the dialog is gone
	await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

	expect(dialog()).toBeNull();
	expect(document.activeElement).toBe(button('Open photo 3 of 5: Photo 3'));
	expect(container.querySelector('figure')?.getAttribute('data-stage')).toBe('pile');
});
