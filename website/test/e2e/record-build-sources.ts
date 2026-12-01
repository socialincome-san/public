import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { listBuildSources, PENDING_BUILD_SOURCES_FILE } from './build-sources';

mkdirSync(dirname(PENDING_BUILD_SOURCES_FILE), { recursive: true });
writeFileSync(PENDING_BUILD_SOURCES_FILE, listBuildSources().join('\n'));
