// Holds the id of the announcement the visitor closed last. A preference of this browser: no cookie, nothing is sent.
export const ANNOUNCEMENT_DISMISSED_STORAGE_KEY = 'announcement-dismissed';

const listeners = new Set<() => void>();
// The dismissal for this page view, for when storage is blocked or does not keep it.
let dismissedInPageView: string | undefined;

export const subscribeToAnnouncementDismissal = (listener: () => void) => {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
};

export const isAnnouncementDismissed = (id: string) => {
	if (dismissedInPageView === id) {
		return true;
	}
	try {
		return localStorage.getItem(ANNOUNCEMENT_DISMISSED_STORAGE_KEY) === id;
	} catch {
		// Storage is blocked, e.g. in some private modes: the announcement is back after a reload.
		return false;
	}
};

export const dismissAnnouncement = (id: string) => {
	dismissedInPageView = id;
	try {
		localStorage.setItem(ANNOUNCEMENT_DISMISSED_STORAGE_KEY, id);
	} catch {
		// Kept in `dismissedInPageView` until the page is reloaded.
	}
	listeners.forEach((listener) => listener());
};
