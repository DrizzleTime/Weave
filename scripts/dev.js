import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const viteBin = resolve(
  projectRoot,
  process.platform === 'win32' ? 'node_modules/.bin/vite.cmd' : 'node_modules/.bin/vite'
);

if (!existsSync(viteBin)) {
  throw new Error(`找不到本地 vite 可执行文件：${viteBin}`);
}

const processes = [
  spawn(viteBin, ['build', '--watch'], { stdio: 'inherit', shell: process.platform === 'win32' }),
  spawn(viteBin, ['build', '--watch', '--mode', 'content'], { stdio: 'inherit', shell: process.platform === 'win32' }),
];

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const p of processes) {
    if (p.exitCode == null) {
      p.kill('SIGTERM');
    }
  }

  process.exit(exitCode);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

for (const p of processes) {
  p.on('exit', (code) => {
    if (shuttingDown) return;
    shutdown(code ?? 0);
  });
}
