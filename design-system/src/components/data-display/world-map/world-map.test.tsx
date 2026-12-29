import { renderToStaticMarkup } from 'react-dom/server';
import { WORLD_MAP_AFRICA } from './geometry/africa';
import { WORLD_MAP_WORLD } from './geometry/world';
import { WorldMap, type WorldMapEntry } from './world-map';
import type { WorldMapGeometry } from './world-map-geometry';

describe('WorldMap stats', () => {
	const entries: WorldMapEntry[] = [
		{ id: 'amara', name: 'Amara', countryCode: 'sl' },
		{ id: 'uct', name: 'UCT', coordinates: { longitude: 18.4605, latitude: -33.9577 }, countryCode: 'za' },
		{ id: 'emma', name: 'Emma', countryCode: 'us' },
		{ id: 'priya', name: 'Priya', countryCode: 'in' },
	];
	const countedIds = (geometry: WorldMapGeometry) => {
		let ids: string[] = [];
		renderToStaticMarkup(
			<WorldMap
				label="Map"
				geometry={geometry}
				entries={entries}
				formatGroupLabel={(count) => `${count} people`}
				texts={{ zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomReset: 'Reset' }}
				stats={(shownEntries) => {
					ids = shownEntries.map(({ id }) => id).sort();

					return [{ value: shownEntries.length, label: 'People' }];
				}}
			/>,
		);

		return ids;
	};

	it('counts every entry on the world', () => {
		expect(countedIds(WORLD_MAP_WORLD)).toEqual(['amara', 'emma', 'priya', 'uct']);
	});

	it('leaves out the entries that lie off the selected region', () => {
		expect(countedIds(WORLD_MAP_AFRICA)).toEqual(['amara', 'uct']);
	});
});
