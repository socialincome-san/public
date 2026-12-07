// PostToolUse: formats the file Claude just edited with its workspace's Prettier config.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const filePath = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path;
if (!filePath || !existsSync(filePath)) process.exit(0);

const workspace = ['website', 'design-system', 'image-generator'].find((name) =>
	path.resolve(filePath).startsWith(path.join(root, name) + path.sep),
);
const prettier = path.join(root, 'node_modules', '.bin', 'prettier');
if (!workspace || !existsSync(prettier)) process.exit(0);

spawnSync(prettier, ['--write', '--ignore-unknown', '--log-level', 'silent', filePath], {
	cwd: path.join(root, workspace),
	stdio: 'ignore',
});
