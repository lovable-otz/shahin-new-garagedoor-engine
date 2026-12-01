// Batch target resolution (no sites are built here).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveTargets, isContentFolder } from '../src/batch.js';

test('batch accepts domains, list files, content folders and folders of them', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-batch-'));
  const mk = (name) => { fs.mkdirSync(path.join(tmp, 'parent', name, '01-money-pages'), { recursive: true }); return path.join(tmp, 'parent', name); };
  const a = mk('a.com');
  mk('b.com');
  fs.mkdirSync(path.join(tmp, 'parent', 'not-content'));
  fs.writeFileSync(path.join(tmp, 'list.txt'), '# today\nc.com\n\nparent/a.com\nC.com\n');
  assert.ok(isContentFolder(a));
  assert.ok(!isContentFolder(path.join(tmp, 'parent', 'not-content')));
  const fromFolder = resolveTargets([path.join(tmp, 'parent')]).map((t) => t.label);
  assert.deepEqual(fromFolder, ['a.com', 'b.com']);
  const fromList = resolveTargets([path.join(tmp, 'list.txt')]).map((t) => t.label);
  assert.deepEqual(fromList, ['c.com', 'a.com']); // comments, blanks and duplicates skipped
  assert.deepEqual(resolveTargets(['X.com', 'x.com']).map((t) => t.label), ['x.com']);
  fs.rmSync(tmp, { recursive: true, force: true });
});
