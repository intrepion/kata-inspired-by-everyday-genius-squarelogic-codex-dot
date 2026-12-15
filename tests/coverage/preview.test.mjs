import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';

test('preview serves the local page and typed assets, and handles a missing file', { timeout: 12000 }, async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'lantern-ledger-preview-'));
  try {
    await mkdir(join(fixture, 'dist'));
    await mkdir(join(fixture, 'scripts'));
    const entry = join(fixture, 'scripts', 'serve.mjs');
    const url = pathToFileURL(entry).href;
    await copyFile(new URL('../../scripts/serve.mjs', import.meta.url), entry);
    await writeFile(join(fixture, 'dist', 'index.html'), '<title>Ledger preview fixture</title>');
    await writeFile(join(fixture, 'dist', 'piece.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    await writeFile(join(fixture, 'dist', 'fixture.bin'), 'fixture');
    const socket = createServer();
    socket.listen(0, '127.0.0.1');
    await once(socket, 'listening');
    const { port } = socket.address();
    await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
    const child = spawn(process.execPath, [
      '--import', new URL('../../tools/coverage/run.mjs', import.meta.url).href,
      '--input-type=module', '-e',
      'process.on("SIGTERM", () => process.exit(0)); await import(process.env.LEDGER_PREVIEW_ENTRY);',
    ], {
      cwd: fixture,
      env: { ...process.env, PORT: String(port), LEDGER_PREVIEW_ENTRY: url },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const closed = once(child, 'close');
    let output = '';
    try {
      child.stderr.on('data', chunk => { output += chunk; });
      child.stdout.on('data', chunk => { output += chunk; });
      for (let i = 0; i < 125 && !output.includes('Lantern Ledger: http'); i++) {
        assert.equal(child.exitCode, null, output);
        await delay(20);
      }
      assert.match(output, /Lantern Ledger: http:\/\/127\.0\.0\.1/);
      const request = (path, method = 'GET') => fetch('http://127.0.0.1:' + port + path, {
        method, signal: AbortSignal.timeout(1000),
      });
      const page = await request('/');
      assert.equal(page.status, 200);
      assert.match(await page.text(), /Ledger preview fixture/);
      assert.equal(page.headers.get('content-type'), 'text/html; charset=utf-8');
      assert.equal(page.headers.get('cache-control'), 'no-cache');
      assert.equal((await request('/piece.svg', 'HEAD')).headers.get('content-type'), 'image/svg+xml');
      const binary = await request('/fixture.bin');
      assert.equal(binary.headers.get('content-type'), 'application/octet-stream');
      assert.equal(await binary.text(), 'fixture');
      const missing = await request('/missing.js');
      assert.equal(missing.status, 404);
      assert.equal(await missing.text(), 'Not found');
    } finally {
      child.kill('SIGTERM');
      const fallback = setTimeout(() => child.kill('SIGKILL'), 2000);
      try { assert.deepEqual(await closed, [0, null], output); }
      finally { clearTimeout(fallback); }
    }
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
