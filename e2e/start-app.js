import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const vite = resolve(root, 'node_modules/vite/bin/vite.js');
const apiPort = process.env.ACCOUNTABLE_API_PORT || '8767';
const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.pid) continue;
    if (process.platform === 'win32') spawnSync('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else child.kill('SIGTERM');
  }
  process.exit(code);
}

function watch(child) {
  children.push(child);
  child.on('error', error => { process.stderr.write(`${error.message}\n`); stop(1); });
  child.on('exit', code => { if (!stopping && code !== 0) stop(code || 1); });
}

watch(spawn('uv', ['run', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', apiPort], { cwd: root, stdio: 'inherit' }));
const deadline = Date.now() + 30000;
while (Date.now() < deadline && !stopping) {
  try {
    const response = await fetch(`http://127.0.0.1:${apiPort}/api/health`);
    if (response.ok) break;
  } catch { /* wait for uvicorn to bind */ }
  await new Promise(resolvePromise => setTimeout(resolvePromise, 150));
}
if (Date.now() >= deadline) stop(1);
if (!stopping) watch(spawn(process.execPath, [vite, '--host', '127.0.0.1'], { cwd: resolve(root, 'frontend'), stdio: 'inherit' }));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
