import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const viteBin = resolve(
  projectRoot,
  process.platform === 'win32' ? 'node_modules/.bin/vite.cmd' : 'node_modules/.bin/vite'
);

function runVite(args) {
  if (!existsSync(viteBin)) {
    throw new Error(`找不到本地 vite 可执行文件：${viteBin}`);
  }

  const result = spawnSync(viteBin, args, { stdio: 'inherit', shell: process.platform === 'win32' });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

runVite(['build']);
runVite(['build', '--mode', 'content']);
