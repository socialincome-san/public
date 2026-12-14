/** @jest-environment jsdom */
import type { ComponentProps } from 'react';
import type { Announcement } from './announcement';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let mockPathname = '/en/chf';
const mockTrackEvent = jest.fn<void, unknown[]>();
const mockOpenWizard = jest.fn<void, []>();

jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }));
jest.mock('@/lib/analytics/analytics', () => ({ trackEvent: (...args: unknown[]) => mockTrackEvent(...args) }));
jest.mock('@/components/donation-wizard/hooks/use-donation-modal', () => ({
	useDonationModal: () => ({ openWizardAtAmountStep: mockOpenWizard }),
}));
// Like the real link, it keeps the browser from loading the page itself, which jsdom cannot do.
jest.mock('next/link', () => ({
	__esModule: true,
	default: ({ children, onClick, ...props }: ComponentProps<'a'>) => (
		<a
			{...props}
			onClick={(event) => {
				onClick?.(event);
				event.preventDefault();
			}}
		>
			{children}
		</a>
	),
}));

// The time comes from the fake timers of each test.
delete process.env.NEXT_PUBLIC_FIXED_TIME;

const STORAGE_KEY = 'announcement-dismissed';
const DISMISS_BUTTON = 'button[aria-label="Close announcement"]';
const TEXT_LINK = '/en/chf/tax-deduction?utm_source=banner&gclid=abc';
const MOBILE_TEXT_LINK = '/en/chf/christmas';

const announcement: Announcement = {
	id: 'a1b2c3d4e5f6',
	style: 'urgent',
	text: [
		{ text: 'Donations until 31 December count for this tax year. ' },
		{ text: 'How it works', bold: true, link: { href: TEXT_LINK, newTab: false } },
	],
	hideActionOnMobile: false,
	dismissible: true,
	countries: [],
};

const openPages: (() => void)[] = [];

// A page load: the modules start again, so what they kept in memory is gone, while storage stays.
const loadPage = (fields: Partial<Announcement> = {}, pathname = '/en/chf', alternatives?: Announcement[]) => {
	jest.resetModules();
	mockPathname = pathname;
	const { act } = jest.requireActual<typeof import('react')>('react');
	const { createRoot } = jest.requireActual<typeof import('react-dom/client')>('react-dom/client');
	const { AnnouncementBanner } = jest.requireActual<typeof import('./announcement-banner')>('./announcement-banner');
	const container = document.body.appendChild(document.createElement('div'));
	const root = createRoot(container);
	act(() =>
		root.render(
			<AnnouncementBanner
				announcement={{ ...announcement, ...fields }}
				alternatives={alternatives}
				labels={{ region: 'Announcement', dismiss: 'Close announcement' }}
			/>,
		),
	);
	const close = () => {
		act(() => root.unmount());
		container.remove();
	};
	openPages.push(close);

	return {
		act,
		close,
		bar: () => container.querySelector('section'),
		find: (selector: string) => container.querySelector(selector),
		click: (selector: string) => act(() => container.querySelector<HTMLElement>(selector)?.click()),
	};
};

const blockStorage = () =>
	jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
		throw new DOMException('The operation is insecure.', 'SecurityError');
	});

describe('AnnouncementBanner', () => {
	afterEach(() => {
		openPages.splice(0).forEach((close) => close());
		jest.restoreAllMocks();
		jest.useRealTimers();
		jest.clearAllMocks();
		localStorage.clear();
	});

	it('is a labelled region with text only, so the page keeps its one h1 and its hero image', () => {
		const page = loadPage();

		expect(page.bar()?.getAttribute('aria-label')).toBe('Announcement');
		expect(page.bar()?.textContent).toContain('Donations until 31 December count for this tax year. How it works');
		expect(page.find('strong')?.textContent).toBe('How it works');
		expect(page.find('h1, h2, h3, h4, h5, h6, img, picture, svg:not([aria-hidden])')).toBeNull();
	});

	it('leaves room for the announcements that can take its place, without showing them', () => {
		const other: Announcement = {
			...announcement,
			id: 'f6e5d4c3b2a1',
			text: [{ text: 'For Switzerland.' }],
			action: { type: 'donate', label: 'Donate now' },
		};
		const room = loadPage({}, '/en/chf', [other]).find('section section');

		expect(room?.textContent).toBe('For Switzerland.Donate now');
		expect(room?.closest('.invisible')).not.toBeNull();
		expect(loadPage().find('section section')).toBeNull();
	});

	it('has the text for phones next to the text, and reports a click on its link', () => {
		const page = loadPage({
			mobileText: [{ text: 'Give by 31 December. ' }, { text: 'How', link: { href: MOBILE_TEXT_LINK, newTab: false } }],
		});
		const [forPhones, forLargerScreens] = [...(page.bar()?.querySelectorAll('p') ?? [])];

		expect(forPhones?.textContent).toBe('Give by 31 December. How');
		expect(forLargerScreens?.textContent).toBe('Donations until 31 December count for this tax year. How it works');
		expect(loadPage().bar()?.querySelectorAll('p')).toHaveLength(1);

		page.click('p a');

		expect(mockTrackEvent).toHaveBeenCalledWith('announcement_click', {
			banner_id: 'a1b2c3d4e5f6',
			banner_style: 'urgent',
			link_target: MOBILE_TEXT_LINK,
		});
	});

	it.each(['/en/chf', '/de/eur/journal/an-article', '/en/usd/campaigns/login', '/fr/chf/dashboard-of-impact'])(
		'is shown on the public page %s',
		(pathname) => {
			expect(loadPage({}, pathname).bar()).not.toBeNull();
		},
	);

	it.each([
		'/en/chf/login',
		'/en/chf/auth/finish-login',
		'/en/chf/dashboard',
		'/de/eur/dashboard/contributions',
		'/en/usd/survey/recipient/survey',
	])('is not shown on %s', (pathname) => {
		expect(loadPage({}, pathname).bar()).toBeNull();
	});

	it('is hidden on a cached page that arrives after the end', () => {
		const endsAt = Date.UTC(2026, 11, 31, 22, 59);
		jest.useFakeTimers({ now: endsAt });

		expect(loadPage({ endsAt }).bar()).toBeNull();
	});

	it('disappears at the end on a page that is still open', () => {
		const endsAt = Date.UTC(2026, 11, 31, 22, 59);
		jest.useFakeTimers({ now: endsAt - 60_000 });
		const page = loadPage({ endsAt });

		expect(page.bar()).not.toBeNull();

		page.act(() => jest.advanceTimersByTime(59_999));

		expect(page.bar()).not.toBeNull();

		page.act(() => jest.advanceTimersByTime(1));

		expect(page.bar()).toBeNull();
	});

	it('disappears at an end further away than a timer can wait', () => {
		const loadedAt = Date.UTC(2026, 11, 1);
		const endsAt = Date.UTC(2026, 11, 31, 22, 59);
		jest.useFakeTimers({ now: loadedAt });
		const page = loadPage({ endsAt });

		page.act(() => jest.advanceTimersByTime(endsAt - loadedAt - 1));

		expect(page.bar()).not.toBeNull();

		page.act(() => jest.advanceTimersByTime(1));

		expect(page.bar()).toBeNull();
	});

	it('stays without an end and with one further away than a timer can wait', () => {
		jest.useFakeTimers({ now: Date.UTC(2026, 11, 1) });
		const withoutEnd = loadPage();
		const farEnd = loadPage({ endsAt: Date.UTC(2027, 11, 1) });
		farEnd.act(() => jest.runOnlyPendingTimers());

		expect(withoutEnd.bar()).not.toBeNull();
		expect(farEnd.bar()).not.toBeNull();
	});

	it('stays closed after a reload', () => {
		const page = loadPage();
		page.click(DISMISS_BUTTON);

		expect(page.bar()).toBeNull();
		expect(localStorage.getItem(STORAGE_KEY)).toBe(announcement.id);

		page.close();

		expect(loadPage().bar()).toBeNull();
	});

	it('closes for the page view when storage is blocked, and is back after a reload', () => {
		blockStorage();
		const page = loadPage();

		expect(page.bar()).not.toBeNull();

		page.click(DISMISS_BUTTON);

		expect(page.bar()).toBeNull();

		page.close();

		expect(loadPage().bar()).not.toBeNull();
	});

	it('shows a new announcement after an older one was closed', () => {
		const page = loadPage();
		page.click(DISMISS_BUTTON);
		page.close();

		expect(loadPage({ id: 'f6e5d4c3b2a1' }).bar()).not.toBeNull();
	});

	it('is shown again to visitors who closed it once editors made it one that cannot be closed', () => {
		const page = loadPage();
		page.click(DISMISS_BUTTON);
		page.close();

		expect(loadPage({ dismissible: false }).bar()).not.toBeNull();
	});

	it('is not hidden by the mark the script left for the announcement the page was loaded with', () => {
		expect(loadPage().bar()?.closest('[class*="announcement-hidden"]')).toBeNull();
	});

	it('has no close button when editors switched it off', () => {
		expect(loadPage({ dismissible: false }).find(DISMISS_BUTTON)).toBeNull();
	});

	it('reports closing it, and nothing while it is only shown', () => {
		const page = loadPage();

		expect(mockTrackEvent).not.toHaveBeenCalled();

		page.click(DISMISS_BUTTON);

		expect(mockTrackEvent).toHaveBeenCalledTimes(1);
		expect(mockTrackEvent).toHaveBeenCalledWith('announcement_dismiss', {
			banner_id: announcement.id,
			banner_style: 'urgent',
			link_target: '',
		});
	});

	it('reports a click on a link in the text, which keeps its query string', () => {
		const page = loadPage();
		const link = page.find('p a');

		expect(link?.getAttribute('href')).toBe(TEXT_LINK);
		expect(link?.getAttribute('target')).toBeNull();

		page.click('p a');

		expect(mockTrackEvent).toHaveBeenCalledTimes(1);
		expect(mockTrackEvent).toHaveBeenCalledWith('announcement_click', {
			banner_id: announcement.id,
			banner_style: 'urgent',
			link_target: TEXT_LINK,
		});
	});

	it('reports a click on the link button, and closing names the same target', () => {
		const href = 'https://www.socialincome.org/en/chf/donate?utm_campaign=year-end';
		const page = loadPage({ style: 'highlight', action: { type: 'link', label: 'Donate', href, newTab: true } });
		const button = page.find(`a[href="${href}"]`);

		expect(button?.textContent).toBe('Donate');
		expect(button?.getAttribute('target')).toBe('_blank');
		expect(button?.getAttribute('rel')).toBe('noopener noreferrer');

		page.click(`a[href="${href}"]`);
		page.click(DISMISS_BUTTON);

		expect(mockTrackEvent.mock.calls).toEqual([
			['announcement_click', { banner_id: announcement.id, banner_style: 'highlight', link_target: href }],
			['announcement_dismiss', { banner_id: announcement.id, banner_style: 'highlight', link_target: href }],
		]);
	});

	it('opens the donation form from the donate button and reports the click', () => {
		const page = loadPage({ style: 'info', action: { type: 'donate', label: 'Donate now' } });
		const trigger = '[data-testid="donation-wizard-trigger"]';

		expect(page.find(trigger)?.textContent).toBe('Donate now');

		page.click(trigger);

		expect(mockOpenWizard).toHaveBeenCalledTimes(1);
		expect(mockTrackEvent.mock.calls).toEqual([
			['announcement_click', { banner_id: announcement.id, banner_style: 'info', link_target: 'donation_form' }],
		]);
	});
});
