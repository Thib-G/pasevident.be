import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { join } from 'node:path';
import { root } from './build.js';

let child;
let timer;
let restarting = false;
let pending = false;
let closing = false;

async function restart() {
  if (closing) return;
  if (restarting) {
    pending = true;
    return;
  }
  restarting = true;
  if (child && child.exitCode === null && child.signalCode === null) {
    await new Promise((done) => {
      child.once('exit', done);
      child.kill('SIGTERM');
    });
  }
  if (!closing) {
    child = spawn(process.execPath, ['scripts/serve.js', '--build'], {
      cwd: root,
      stdio: 'inherit',
    });
    child.on('error', (error) => {
      console.error('Unable to start development server:', error);
      process.exitCode = 1;
    });
  }
  restarting = false;
  if (pending) {
    pending = false;
    await restart();
  }
}

function scheduleBuild() {
  clearTimeout(timer);
  timer = setTimeout(restart, 150);
}

const watchers = ['src', 'public', 'scripts'].map((directory) =>
  watch(join(root, directory), { recursive: true }, scheduleBuild),
);
watchers.push(watch(join(root, 'index.html'), scheduleBuild));

function shutdown() {
  closing = true;
  clearTimeout(timer);
  watchers.forEach((watcher) => watcher.close());
  if (child) child.kill('SIGTERM');
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
await restart();
