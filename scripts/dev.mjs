// Starts the API server and the Vite dev server together (cross-platform, no extra dependencies).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (label, args) => {
  const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit' });
  child.on('exit', (code) => {
    console.log(`[${label}] exited with code ${code}`);
    stop();
  });
  return child;
};
const children = [
  run('api', ['server/index.js']),
  run('web', [path.join('node_modules', 'vite', 'bin', 'vite.js')]),
];
function stop() {
  for (const c of children) if (!c.killed) c.kill();
  process.exit();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
