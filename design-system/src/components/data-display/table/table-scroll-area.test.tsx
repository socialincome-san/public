/** @jest-environment jsdom */

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TableScrollArea } from './table-scroll-area';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const resizeObserverNoop = () => undefined;

// Never reports a size change, so only content changes can update the area
class ResizeObserverStub {
	observe = resizeObserverNoop;
	unobserve = resizeObserverNoop;
	disconnect = resizeObserverNoop;
}

globalThis.ResizeObserver = ResizeObserverStub;

describe('TableScrollArea', () => {
	let container: HTMLDivElement;
	let root: Root;
	let contentWidth: number;

	const renderArea = () => {
		act(() => {
			root.render(
				<TableScrollArea label="Payouts by month" surface="none">
					<table>
						<tbody>
							<tr>
								<td>short</td>
							</tr>
						</tbody>
					</table>
				</TableScrollArea>,
			);
		});
		const area = container.firstElementChild;
		const cell = container.querySelector('td');
		if (!(area instanceof HTMLDivElement) || !cell?.firstChild) {
			throw new Error('Scroll area or cell missing');
		}
		Object.defineProperty(area, 'clientWidth', { configurable: true, get: () => 100 });
		Object.defineProperty(area, 'scrollWidth', { configurable: true, get: () => contentWidth });

		return { area, text: cell.firstChild };
	};

	const changeText = async (text: ChildNode, value: string, width: number) => {
		contentWidth = width;
		// MutationObserver reports in a microtask, so let it run inside act
		await act(async () => {
			text.textContent = value;
			await Promise.resolve();
		});
	};

	beforeEach(() => {
		contentWidth = 100;
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
	});

	afterEach(() => {
		act(() => {
			root.unmount();
		});
		container.remove();
	});

	test('becomes a focusable, named region when its content starts to overflow without a resize', async () => {
		const { area, text } = renderArea();
		expect(area.getAttribute('tabindex')).toBeNull();

		await changeText(text, 'a-much-longer-unbroken-value', 300);

		expect(area.getAttribute('tabindex')).toBe('0');
		expect(area.getAttribute('role')).toBe('region');
		expect(area.getAttribute('aria-label')).toBe('Payouts by month');
	});

	test('drops the tab stop again when its content fits after a change', async () => {
		const { area, text } = renderArea();
		await changeText(text, 'a-much-longer-unbroken-value', 300);

		await changeText(text, 'short', 100);

		expect(area.getAttribute('tabindex')).toBeNull();
		expect(area.getAttribute('role')).toBeNull();
	});

	test('stops watching its content when it unmounts', () => {
		const disconnect = jest.spyOn(MutationObserver.prototype, 'disconnect');
		renderArea();

		act(() => {
			root.unmount();
		});

		expect(disconnect).toHaveBeenCalled();
		disconnect.mockRestore();
		root = createRoot(container);
	});
});
