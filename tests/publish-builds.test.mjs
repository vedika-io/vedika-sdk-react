// `files` is only dist/, so packing without a build would publish an empty or stale package.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('packing the package builds it first', () => {
  assert.equal(pkg.scripts.prepack, 'npm run build');
});
