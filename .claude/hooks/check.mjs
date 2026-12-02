// Stop: before Claude reports back, runs typecheck, ESLint and related unit tests for the
// workspaces this branch changed. Failures go back to Claude (exit 2) so it fixes them first.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const workspaces = ['website', 'design-system', 'image-generator'];
const lintable = /\.(ts|tsx|js|mjs|cjs)$/;

const run = (command, args, cwd = root) =>
	spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, CI: '1' } });
const git = (...args) => run('git', args).stdout.trim();

if (!existsSync(path.join(root, 'node_modules'))) process.exit(0);

// Committed work counts too, so compare against where the branch left main
const base = git('merge-base', 'HEAD', 'origin/main');
if (!base) {
	console.log(JSON.stringify({ systemMessage: 'Checks skipped: origin/main not found. Run `git fetch origin main`.' }));
	process.exit(0);
}
const exists = (file) => existsSync(path.join(root, file));
const changed = [
	...new Set([
		...git('diff', '--name-only', base).split('\n'),
		...git('ls-files', '--others', '--exclude-standard').split('\n'),
	]),
]
	// Deleted files still need a typecheck; untracked nested repos (e.g. git worktrees) are listed as directories
	.filter((file) => file && !statSync(path.join(root, file), { throwIfNoEntry: false })?.isDirectory());

const byWorkspace = workspaces
	.map((name) => ({ name, files: changed.filter((file) => file.startsWith(`${name}/`)) }))
	.filter(({ files }) => files.length > 0);
if (byWorkspace.length === 0) process.exit(0);

// Skip when nothing changed since the last green run
const hash = createHash('sha256').update(base);
for (const file of changed.sort()) hash.update(file).update(exists(file) ? readFileSync(path.join(root, file)) : 'deleted');
const fingerprint = hash.digest('hex');
const stamp = path.resolve(root, git('rev-parse', '--git-path', 'claude-check-passed'));
if (existsSync(stamp) && readFileSync(stamp, 'utf8') === fingerprint) process.exit(0);

const failures = [];
for (const { name, files } of byWorkspace) {
	const cwd = path.join(root, name);
	const relative = files.filter((file) => lintable.test(file) && exists(file)).map((file) => path.relative(name, file));
	if (name === 'website' && !existsSync(path.join(cwd, 'src/generated/prisma'))) run('npm', ['run', 'db:generate'], cwd);

	const steps = [['npm', ['run', 'typecheck']]];
	if (relative.length > 0) {
		steps.push(['npx', ['eslint', '--no-warn-ignored', ...relative]]);
		steps.push(['npm', ['run', 'test:unit', '--', '--findRelatedTests', ...relative, '--passWithNoTests']]);
	}
	for (const [command, args] of steps) {
		const result = run(command, args, cwd);
		if (result.status !== 0) {
			const output = `${result.stdout}${result.stderr}`.trim().split('\n').slice(-150).join('\n');
			failures.push(`## ${name}: ${command} ${args.join(' ')}\n${output}`);
		}
	}
}

// A failure Claude can't fix (broken main, missing env) would otherwise block every stop forever
const { stop_hook_active: retried } = JSON.parse(readFileSync(0, 'utf8'));
if (failures.length > 0 && retried) {
	const failed = failures.map((failure) => failure.split('\n')[0].replace('## ', '')).join(', ');
	console.log(JSON.stringify({ systemMessage: `Checks still fail after a fix attempt: ${failed}` }));
	process.exit(0);
}
if (failures.length > 0) {
	console.error(
		`Checks failed for your changes. Fix the code (never loosen a rule), then finish.\n\n${failures.join('\n\n')}`,
	);
	process.exit(2);
}
writeFileSync(stamp, fingerprint);
