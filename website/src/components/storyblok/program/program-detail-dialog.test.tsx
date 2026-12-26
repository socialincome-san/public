/** @jest-environment jsdom */

import { ProgramDetailDialog } from '@/components/storyblok/program/program-detail-dialog';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
window.matchMedia = (): MediaQueryList => ({
	matches: false,
	media: '',
	onchange: null,
	addListener: () => undefined,
	removeListener: () => undefined,
	addEventListener: () => undefined,
	removeEventListener: () => undefined,
	dispatchEvent: () => true,
});

const dialogTitle = () => document.querySelector('[role="dialog"] h2')?.textContent;

describe('ProgramDetailDialog', () => {
	let container: HTMLDivElement;
	let root: Root;

	const render = () => {
		act(() => {
			root.render(
				<>
					<ProgramDetailDialog dialogId="recipients" title="Program Recipients" triggerLabel="View recipients">
						<p>Recipients</p>
					</ProgramDetailDialog>
					<ProgramDetailDialog dialogId="finances" title="Program Finances" triggerLabel="View finances">
						<p>Finances</p>
					</ProgramDetailDialog>
				</>,
			);
		});
	};

	const click = (label: string) => {
		const button = [...document.querySelectorAll('button')].find(({ textContent }) => textContent?.includes(label));
		act(() => {
			button?.click();
		});
	};

	beforeEach(() => {
		window.history.replaceState(null, '', '/en/eur/programs/ubi-for-all');
		container = document.createElement('div');
		document.body.append(container);
		root = createRoot(container);
	});

	afterEach(() => {
		act(() => {
			root.unmount();
		});
		container.remove();
	});

	it('opens the dialog the URL hash names', () => {
		window.history.replaceState(null, '', '/en/eur/programs/ubi-for-all#finances');

		render();

		expect(dialogTitle()).toBe('Program Finances');
	});

	it('stays closed without a hash', () => {
		render();

		expect(dialogTitle()).toBeUndefined();
	});

	it('writes the hash when opening and removes it when closing', () => {
		render();

		click('View recipients');

		expect(window.location.hash).toBe('#recipients');
		expect(dialogTitle()).toBe('Program Recipients');

		click('Close');

		expect(window.location.hash).toBe('');
		expect(window.location.pathname).toBe('/en/eur/programs/ubi-for-all');
	});
});
