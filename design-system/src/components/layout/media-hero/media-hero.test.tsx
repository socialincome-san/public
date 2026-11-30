/** @jest-environment jsdom */

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MediaHero, MediaHeroPill } from './media-hero';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('next/image', () => ({
	__esModule: true,
	default: ({
		alt,
		src,
		style,
		className,
	}: {
		alt: string;
		src: string;
		style?: Record<string, string>;
		className?: string;
	}) => <img data-testid="media-hero-image" alt={alt} src={src} style={style} className={className} />,
}));

describe('MediaHero', () => {
	test('renders image with object-position when objectPosition is provided', () => {
		const container = document.createElement('div');
		const root = createRoot(container);

		act(() =>
			root.render(
				<MediaHero
					image={{
						src: 'https://a.storyblok.com/f/123/1200x800/program.jpg',
						alt: 'Hero image',
						objectPosition: '25% 35%',
					}}
				>
					<h1>Title</h1>
				</MediaHero>,
			),
		);

		const img = container.querySelector<HTMLImageElement>('[data-testid="media-hero-image"]');
		expect(img).not.toBeNull();
		expect(img?.className).toContain('object-cover');
		expect(img?.className).toContain('[object-position:var(--media-hero-object-position)]');
		const frame = img?.parentElement?.parentElement;
		expect(frame?.style.getPropertyValue('--media-hero-object-position')).toBe('25% 35%');

		act(() => root.unmount());
	});

	test('renders image without object-position when objectPosition is omitted', () => {
		const container = document.createElement('div');
		const root = createRoot(container);

		act(() =>
			root.render(
				<MediaHero
					image={{
						src: 'https://a.storyblok.com/f/123/1200x800/program.jpg',
						alt: 'Hero image',
					}}
				>
					<h1>Title</h1>
				</MediaHero>,
			),
		);

		const img = container.querySelector<HTMLImageElement>('[data-testid="media-hero-image"]');
		expect(img).not.toBeNull();
		expect(img?.className).toContain('object-cover');
		expect(img?.className).not.toContain('[object-position:var(--media-hero-object-position)]');
		const frame = img?.parentElement?.parentElement;
		expect(frame?.style.getPropertyValue('--media-hero-object-position')).toBe('');

		act(() => root.unmount());
	});

	test('renders fallback when image is not provided', () => {
		const container = document.createElement('div');
		const root = createRoot(container);

		act(() =>
			root.render(
				<MediaHero image={null}>
					<h1>Title</h1>
				</MediaHero>,
			),
		);

		expect(container.querySelector('[data-testid="media-hero-image"]')).toBeNull();

		act(() => root.unmount());
	});

	describe('MediaHeroPill', () => {
		const render = (pill: React.ReactElement) => {
			const container = document.createElement('div');
			document.body.appendChild(container);
			const root = createRoot(container);
			act(() => root.render(pill));

			return {
				container,
				unmount: () => {
					act(() => root.unmount());
					container.remove();
				},
			};
		};

		test('renders a plain pill without a trigger when there is no breakdown', () => {
			const { container, unmount } = render(<MediaHeroPill>162 recipients</MediaHeroPill>);

			expect(container.textContent).toBe('162 recipients');
			expect(container.querySelector('button')).toBeNull();

			unmount();
		});

		test('renders a plain pill when the breakdown has no rows', () => {
			const { container, unmount } = render(
				<MediaHeroPill breakdown={{ rows: [], extraRows: [] }}>0 recipients</MediaHeroPill>,
			);

			expect(container.querySelector('button')).toBeNull();

			unmount();
		});

		test('makes the pill a focusable tooltip trigger when the breakdown has rows', () => {
			const { container, unmount } = render(
				<MediaHeroPill breakdown={{ rows: [{ label: 'Active', value: 3 }] }}>3 recipients</MediaHeroPill>,
			);

			expect(container.querySelector('button')?.textContent).toBe('3 recipients');

			unmount();
		});

		beforeAll(() => {
			globalThis.ResizeObserver = jest.fn(() => ({ observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }));
		});

		const openTooltip = (container: HTMLElement) => {
			act(() => {
				container.querySelector('button')?.focus();
			});
		};

		test('shows rows, a divider and extra rows in the tooltip', () => {
			const { container, unmount } = render(
				<MediaHeroPill
					breakdown={{
						rows: [{ label: 'Active', value: 3 }],
						extraRows: [{ label: 'Waitlisted', value: 2 }],
					}}
				>
					3 recipients
				</MediaHeroPill>,
			);
			openTooltip(container);

			expect(document.body.textContent).toContain('Active');
			expect(document.body.textContent).toContain('Waitlisted');
			expect(document.body.querySelector('hr')).not.toBeNull();

			unmount();
		});

		test('omits the divider and stays focusable when only extra rows are given', () => {
			const { container, unmount } = render(
				<MediaHeroPill breakdown={{ rows: [], extraRows: [{ label: 'Waitlisted', value: 2 }] }}>0 recipients</MediaHeroPill>,
			);
			openTooltip(container);

			expect(container.querySelector('button')).not.toBeNull();
			expect(document.body.textContent).toContain('Waitlisted');
			expect(document.body.querySelector('hr')).toBeNull();

			unmount();
		});
	});
});
