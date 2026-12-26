import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { describeBuildSources, PENDING_BUILD_SOURCES_FILE } from './build-sources';

mkdirSync(dirname(PENDING_BUILD_SOURCES_FILE), { recursive: true });
writeFileSync(PENDING_BUILD_SOURCES_FILE, describeBuildSources());
