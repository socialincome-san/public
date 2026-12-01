import { writeFileSync } from 'node:fs';
import { BUILD_SOURCES_FILE, listBuildSources } from './build-sources';

writeFileSync(BUILD_SOURCES_FILE, listBuildSources().join('\n'));
