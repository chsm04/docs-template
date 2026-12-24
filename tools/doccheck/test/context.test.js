import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCtx } from '../src/context.js';

function tmp(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-ctx-'));
  for (const [rel, text] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
  return dir;
}

test('work 모드: docs는 .md만', () => {
  const root = tmp({ 'docs/a.md': '---\ntopic: a\n---\n', 'docs/img.png': 'x' });
  const ctx = buildCtx(root, {});
  assert.equal(ctx.root, root);
  assert.equal(ctx.config.mode, 'work');
  assert.deepEqual(ctx.files, ['docs/a.md', 'docs/img.png']);
  assert.deepEqual([...ctx.docs.keys()], ['docs/a.md']);
  assert.deepEqual(ctx.docs.get('docs/a.md').data, { topic: 'a' });
});

test('records 모드: 기록 폴더만 고른다', () => {
  const root = tmp({
    'doccheck.yaml': 'mode: records\n',
    'acme/decisions/x.md': '---\nid: x\n---\n',
    'README.md': '# r',
    'acme/archive/y.md': 'y',
  });
  const ctx = buildCtx(root, {});
  assert.deepEqual(ctx.files, ['acme/decisions/x.md']);
  assert.deepEqual([...ctx.docs.keys()], ['acme/decisions/x.md']);
});

test('records 모드: 프로젝트 폴더 없이 루트에 둔 기록도 고른다', () => {
  const root = tmp({
    'doccheck.yaml': 'mode: records\n',
    'decisions/x.md': 'x',
    'incidents/y.md': 'y',
    'analysis/z.md': 'z',
    'decisions/_template.md': 't',
    'archive/old.md': 'o',
    'README.md': '# r',
  });
  assert.deepEqual(buildCtx(root, {}).files, ['analysis/z.md', 'decisions/x.md', 'incidents/y.md']);
});
