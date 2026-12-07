// Stop: runs `npm run check:changed` before Claude reports back. Failures go back to Claude (exit 2) so it fixes them first.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const result = spawnSync('node', [path.join(root, 'scripts/check-changed.mjs')], {
	encoding: 'utf8',
	maxBuffer: 64 * 1024 * 1024,
});
const note = result.stdout.trim();

if (result.status === 0) {
	if (note) console.log(JSON.stringify({ systemMessage: note }));
	process.exit(0);
}

// A failure Claude can't fix (broken main, missing env) would otherwise block every stop forever
const input = readFileSync(0, 'utf8');
const retried = input.trim() !== '' && JSON.parse(input).stop_hook_active === true;
if (retried) {
	const failed = [...result.stderr.matchAll(/^## (.+)$/gm)].map(([, step]) => step).join(', ');
	console.log(JSON.stringify({ systemMessage: `Checks still fail after a fix attempt: ${failed}` }));
	process.exit(0);
}
console.error(`Checks failed for your changes. Fix the code (never loosen a rule), then finish.\n\n${result.stderr.trim()}`);
process.exit(2);
