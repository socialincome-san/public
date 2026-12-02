// The one check to run before handing work back: typecheck, ESLint, Prettier, knip and related unit tests
// for the workspaces this branch changed. CI runs the full suites; the Claude Code Stop hook calls this.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const workspaces = ['website', 'design-system', 'image-generator'];
const lintable = /\.(ts|tsx|js|mjs|cjs)$/;

// Like `npm run`: the workspace's own binaries win over hoisted ones (image-generator has its own tsc)
const envFor = (cwd) => ({
	...process.env,
	CI: '1',
	NO_COLOR: '1',
	PATH: [path.join(cwd, 'node_modules/.bin'), path.join(root, 'node_modules/.bin'), process.env.PATH].join(path.delimiter),
});
const run = (command, args, cwd = root) =>
	spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: envFor(cwd) });
const git = (...args) => {
	const result = run('git', args);
	if (result.status !== 0) {
		console.error(`## git ${args.join(' ')}\n${result.stderr || result.error}`);
		process.exit(1);
	}
	return result.stdout.trim();
};

if (!existsSync(path.join(root, 'node_modules'))) {
	console.log('Checks skipped: run `npm ci` first.');
	process.exit(0);
}

// Committed work counts too, so compare against where the branch left main
const base = run('git', ['merge-base', 'HEAD', 'origin/main']).stdout.trim();
if (!base) {
	console.log('Checks skipped: origin/main not found. Run `git fetch origin main`.');
	process.exit(0);
}
const exists = (file) => existsSync(path.join(root, file));
const changed = [
	...new Set([
		// --no-renames keeps the old path of a moved file; -z keeps non-ASCII names unquoted
		...git('diff', '--name-only', '--no-renames', '-z', base).split('\0'),
		...git('ls-files', '--others', '--exclude-standard', '-z').split('\0'),
	]),
]
	// Deleted files still need a typecheck; untracked nested repos (e.g. git worktrees) are listed as directories
	.filter((file) => file && !statSync(path.join(root, file), { throwIfNoEntry: false })?.isDirectory());

const designSystemChanged = changed.some((file) => file.startsWith('design-system/'));
const byWorkspace = workspaces
	.map((name) => ({ name, files: changed.filter((file) => file.startsWith(`${name}/`)) }))
	// The other workspaces import the design system, so a component change can break their typecheck
	.filter(({ files }) => files.length > 0 || designSystemChanged);
if (byWorkspace.length === 0) process.exit(0);

// Skip when nothing changed since the last green run
const hash = createHash('sha256').update(base);
for (const file of changed.sort()) hash.update(file).update(exists(file) ? readFileSync(path.join(root, file)) : 'deleted');
const fingerprint = hash.digest('hex');
const stamp = path.resolve(root, git('rev-parse', '--git-path', 'claude-check-passed'));
if (existsSync(stamp) && readFileSync(stamp, 'utf8') === fingerprint) process.exit(0);

const runAsync = (command, cwd) =>
	new Promise((resolve) => {
		const child = spawn(command, { cwd, shell: true, env: envFor(cwd) });
		let output = '';
		child.stdout.on('data', (chunk) => (output += chunk));
		child.stderr.on('data', (chunk) => (output += chunk));
		child.on('close', (status) => resolve({ command, status, output }));
	});

const steps = byWorkspace.flatMap(({ name, files }) => {
	const cwd = path.join(root, name);
	const quote = (list) => list.map((file) => JSON.stringify(path.relative(name, file))).join(' ');
	const present = files.filter(exists);
	const lintFiles = quote(present.filter((file) => lintable.test(file)));
	const schemaChanged = files.includes('website/src/lib/database/schema.prisma');
	if (name === 'website' && (schemaChanged || !existsSync(path.join(cwd, 'src/generated/prisma'))))
		run('npm', ['run', 'db:generate'], cwd);

	// Setup steps such as `next typegen` write types ESLint reads, so only the last part of `typecheck` runs in parallel
	const typecheck = JSON.parse(readFileSync(path.join(cwd, 'package.json'), 'utf8')).scripts.typecheck.split('&&');
	for (const setup of typecheck.slice(0, -1)) spawnSync(setup, { cwd, shell: true, stdio: 'ignore', env: envFor(cwd) });

	const commands = [typecheck.at(-1).trim(), 'npm run check:unused'];
	if (present.length > 0) commands.push(`npx prettier --check --ignore-unknown ${quote(present)}`);
	if (lintFiles) {
		commands.push(`npx eslint --no-warn-ignored ${lintFiles}`);
		commands.push(`npm run test:unit -- --findRelatedTests ${lintFiles} --passWithNoTests`);
	}
	return commands.map((command) => runAsync(command, cwd).then((result) => ({ ...result, name })));
});

const failures = (await Promise.all(steps))
	.filter(({ status }) => status !== 0)
	.map(({ name, command, output }) => `## ${name}: ${command}\n${output.trim().split('\n').slice(-150).join('\n')}`);

if (failures.length > 0) {
	console.error(failures.join('\n\n'));
	process.exit(1);
}
writeFileSync(stamp, fingerprint);
