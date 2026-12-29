import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { EventContent } from '@/modules/storyblok-content/storyblok-content.types';

const mockGetEventsByUuidsAction = jest.fn();

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getEventsByUuidsAction: mockGetEventsByUuidsAction,
}));

import { GET } from './route';

const UUID = '2a5e859e-b03e-4ed9-a77f-69c934ea370d';

const get = (uuid: string) =>
	GET(new Request(`https://example.org/api/events/${uuid}/calendar?lang=de`), { params: Promise.resolve({ uuid }) });

describe('event calendar route', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	test('returns the calendar file of an event', async () => {
		mockGetEventsByUuidsAction.mockResolvedValue({
			success: true,
			data: [
				createStoryFixture<EventContent>({
					uuid: UUID,
					content: {
						title: 'Writathon',
						description: {
							type: 'doc',
							content: [
								{ type: 'paragraph', content: [{ type: 'text', text: 'Write with us.' }] },
								{ type: 'paragraph', content: [{ type: 'text', text: 'Bring a laptop.' }] },
							],
						},
						start: '2026-05-08 22:00',
						component: 'event',
						_uid: 'uid',
					},
				}),
			],
		});

		const response = await get(UUID);

		expect(mockGetEventsByUuidsAction).toHaveBeenCalledWith({ language: 'de', values: [UUID] });
		expect(response.status).toBe(200);
		expect(response.headers.get('Content-Type')).toBe('text/calendar; charset=utf-8');
		expect(response.headers.get('Content-Disposition')).toBe('attachment; filename="writathon.ics"');
		const file = await response.text();
		expect(file).toContain('SUMMARY:Writathon');
		expect(file).toContain('DESCRIPTION:Write with us. Bring a laptop.');
	});

	test('answers 404 for an id that is no UUID, without asking Storyblok', async () => {
		const response = await get('e2e-unknown');

		expect(response.status).toBe(404);
		expect(mockGetEventsByUuidsAction).not.toHaveBeenCalled();
	});

	test('answers 404 for an event that does not exist or is not published', async () => {
		mockGetEventsByUuidsAction.mockResolvedValue({ success: true, data: [] });

		expect((await get(UUID)).status).toBe(404);
	});

	test('answers 503 when Storyblok cannot be reached, so an outage does not read as a missing event', async () => {
		mockGetEventsByUuidsAction.mockResolvedValue({ success: false, error: 'Could not fetch Storyblok stories' });

		const response = await get(UUID);

		expect(response.status).toBe(503);
		expect(await response.json()).toEqual({ error: 'Could not load the event.' });
	});
});
