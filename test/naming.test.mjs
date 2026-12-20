import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('project and CLI use the ui-refiner identity', async () => {
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'ui-refiner');
  assert.equal(pkg.version, '1.1.0');
  assert.equal(pkg.bin['ui-refiner'], './bin/ui-refiner.mjs');
  await access(path.join(root, 'skills/ui-refiner-agent/SKILL.md'));
  const cli = spawnSync(process.execPath, [path.join(root, 'bin/ui-refiner.mjs'), '--help'], {encoding:'utf8'});
  assert.equal(cli.status, 0, cli.stderr);
  assert.match(cli.stdout, /UI Refiner 1.1.0/);
  assert.match(cli.stdout, /ui-refiner theme recommend/);
  // The old quality gate is gone: its commands are not offered any more.
  assert.doesNotMatch(cli.stdout, /ui-refiner (check|init|doctor|baseline)\b/);
});
