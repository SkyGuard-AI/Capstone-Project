// Cross-platform zero-dependency runner for starting Express backend + Vite frontend together
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function runProcess(name, cwd, command, args, colorCode) {
  const child = spawn(command, args, {
    cwd,
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
    env: { ...process.env, FORCE_COLOR: '1' }
  });

  const prefix = `\x1b[${colorCode}m[${name}]\x1b[0m `;
  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].length > 0 || i < lines.length - 1) {
        process.stdout.write(`${prefix}${lines[i]}\n`);
      }
    }
  });
  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].length > 0 || i < lines.length - 1) {
        process.stderr.write(`${prefix}${lines[i]}\n`);
      }
    }
  });

  return child;
}

const server = runProcess('SERVER', path.join(rootDir, 'server'), 'npm', ['run', 'dev'], '36');
const client = runProcess('CLIENT', path.join(rootDir, 'client'), 'npm', ['run', 'dev'], '35');

function shutdown(signal) {
  server.kill(signal);
  client.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

server.on('exit', (code) => {
  if (code !== null && code !== 0) {
    console.error(`[SERVER] exited with code ${code}`);
    client.kill('SIGTERM');
    process.exit(code);
  }
});

client.on('exit', (code) => {
  if (code !== null && code !== 0) {
    console.error(`[CLIENT] exited with code ${code}`);
    server.kill('SIGTERM');
    process.exit(code);
  }
});
