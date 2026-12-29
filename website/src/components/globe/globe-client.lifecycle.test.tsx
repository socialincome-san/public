/** @jest-environment jsdom */

import { getCountryGeoJson, type CountryGeoJson } from '@/lib/country-geojson';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import type { GlobeContribution } from '@/modules/contributions/contribution.types';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { GlobeClient } from './globe-client';
import { createGlobeRenderer, type GlobeRendererHandle } from './globe-renderer';
import { useBadgePlayback } from './use-badge-playback';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

jest.mock('next-intl', () => ({ useTranslations: () => (code: string) => `Translated ${code}` }));
jest.mock('@/lib/hooks/use-prefers-reduced-motion');
jest.mock('@/lib/country-geojson');
jest.mock('./globe-client.module.css', () => ({ globe: 'globe' }));
jest.mock('./globe-renderer');
jest.mock('./use-badge-playback', () => ({
	useBadgePlayback: jest.fn(),
}));

const countryData: CountryGeoJson = {
	type: 'FeatureCollection',
	features: [],
};

class ResizeObserverMock implements ResizeObserver {
	static instances: ResizeObserverMock[] = [];

	readonly disconnect = jest.fn();
	readonly unobserve = jest.fn();

	constructor(private readonly callback: ResizeObserverCallback) {
		ResizeObserverMock.instances.push(this);
	}

	observe(target: Element) {
		this.callback(
			[
				{
					target,
					contentRect: new DOMRectReadOnly(0, 0, 400, 400),
					borderBoxSize: [],
					contentBoxSize: [],
					devicePixelContentBoxSize: [],
				},
			],
			this,
		);
	}
}

const flushAsync = async () => {
	await act(async () => {
		await Promise.resolve();
		await Promise.resolve();
	});
};

const renderGlobe = (root: Root, contributions: GlobeContribution[] = []) => {
	act(() => {
		root.render(
			<div data-globe-stage data-ready="false">
				<GlobeClient contributions={contributions} locale="en-US" />
			</div>,
		);
	});
};

describe('GlobeClient lifecycle', () => {
	let container: HTMLDivElement;
	let root: Root;
	let rendererHandle: GlobeRendererHandle;

	beforeEach(() => {
		global.ResizeObserver = ResizeObserverMock;
		ResizeObserverMock.instances = [];
		container = document.createElement('div');
		document.body.append(container);
		root = createRoot(container);
		rendererHandle = {
			resize: jest.fn(),
			setReducedMotion: jest.fn(),
			activateBadgeSlot: jest.fn(),
			deactivateBadgeSlot: jest.fn(),
			getPointOfView: jest.fn(() => ({ lat: 0, lng: 0, altitude: 1.72 })),
			dispose: jest.fn(),
		};

		jest.mocked(usePrefersReducedMotion).mockReturnValue(false);
		jest.mocked(getCountryGeoJson).mockResolvedValue({ success: true, data: countryData });
		jest.mocked(createGlobeRenderer).mockResolvedValue(rendererHandle);
	});

	afterEach(() => {
		container.remove();
		jest.clearAllMocks();
	});

	it('reveals WebGL after readiness and releases renderer resources', async () => {
		renderGlobe(root);
		await flushAsync();

		const rendererOptions = jest.mocked(createGlobeRenderer).mock.calls[0]?.[0];
		expect(rendererOptions).toEqual(
			expect.objectContaining({ countries: countryData, size: 400, locale: 'en-US', reducedMotion: false }),
		);
		expect(getCountryGeoJson).toHaveBeenCalledWith(expect.any(AbortSignal));

		act(() => rendererOptions?.onReady());
		expect(container.querySelector<HTMLElement>('[data-globe-stage]')?.dataset.ready).toBe('true');

		act(() => root.unmount());

		expect(ResizeObserverMock.instances[0]?.disconnect).toHaveBeenCalledTimes(1);
		expect(rendererHandle.dispose).toHaveBeenCalledTimes(1);
	});

	it('translates the country of each badge from its code', async () => {
		renderGlobe(root, [
			{ key: 'one', amount: 42, currency: 'CHF', contributedAt: '2026-08-10T14:32:00.000Z', countryCode: 'CH' },
		]);
		await flushAsync();

		expect(jest.mocked(useBadgePlayback).mock.calls[0]?.[0].contributions).toEqual([
			expect.objectContaining({ countryCode: 'CH', countryName: 'Translated CH' }),
		]);

		act(() => root.unmount());
	});

	it('keeps the fallback visible when WebGL initialization fails', async () => {
		jest.mocked(createGlobeRenderer).mockRejectedValue(new Error('WebGL unavailable'));

		renderGlobe(root);
		await flushAsync();

		expect(container.querySelector<HTMLElement>('[data-globe-stage]')?.dataset.ready).toBe('false');

		act(() => root.unmount());
	});

	it('keeps the fallback without starting WebGL when GeoJSON is unavailable', async () => {
		jest.mocked(getCountryGeoJson).mockResolvedValue({
			success: false,
			error: 'Country GeoJSON is not a valid FeatureCollection.',
		});

		renderGlobe(root);
		await flushAsync();

		expect(createGlobeRenderer).not.toHaveBeenCalled();
		expect(container.querySelector<HTMLElement>('[data-globe-stage]')?.dataset.ready).toBe('false');

		act(() => root.unmount());
	});

	it('disables auto-rotation when reduced motion is requested', async () => {
		jest.mocked(usePrefersReducedMotion).mockReturnValue(true);

		renderGlobe(root);
		await flushAsync();

		expect(createGlobeRenderer).toHaveBeenCalledWith(expect.objectContaining({ reducedMotion: true }));

		act(() => root.unmount());
	});
});
