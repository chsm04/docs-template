import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCtx } from '../src/context.js';
import { checkRecordSchema, checkSupersede } from '../src/checks/records.js';

const fx = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'records');
function ctxOf(n) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-rec-'));
  fs.cpSync(path.join(fx, n), root, { recursive: true });
  fs.writeFileSync(path.join(root, 'doccheck.yaml'), 'mode: records\n');
  return buildCtx(root, {});
}

test('clean -> 둘 다 통과', () => {
  const ctx = ctxOf('clean');
  assert.deepEqual(checkRecordSchema(ctx), []);
  assert.deepEqual(checkSupersede(ctx), []);
});

test('record-schema: 값 오류, 필드 누락, 앞머리 없음', () => {
  const r = checkRecordSchema(ctxOf('record-schema'));
  assert.equal(r.length, 3);
  assert.ok(r.every((x) => x.level === 'fail' && x.check === 'record-schema'));
  const by = (s) => r.find((x) => x.file.includes(s));
  assert.match(by('bad-status').message, /status/);
  assert.match(by('no-decided').message, /decided/);
  assert.match(by('no-fm').message, /앞머리가 없어요/);
});

test('no-frontmatter -> 1건', () => {
  assert.equal(checkRecordSchema(ctxOf('no-frontmatter')).length, 1);
});

test('supersede: 각 위반을 잡고 끝난다', () => {
  const r = checkSupersede(ctxOf('supersede'));
  const msgs = (s) => r.filter((x) => x.file.includes(s)).map((x) => x.message).join('\n');
  assert.match(msgs('orphan'), /가리키는 기록이 없어요/);
  assert.match(msgs('half-a'), /supersedes에 이 기록이 없어요/);
  assert.match(msgs('flag-a'), /status가 accepted/);
  assert.match(msgs('self'), /자기 자신/);
  assert.match(msgs('loop-a'), /순환/);
  assert.match(msgs('loop-b'), /순환/);
  assert.equal(msgs('flag-b'), '');
  assert.ok(r.every((x) => x.level === 'fail' && x.check === 'supersede'));
});

test('루트 배치: 앞머리 오류와 대체 관계 불일치를 잡는다', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-flat-'));
  fs.writeFileSync(path.join(root, 'doccheck.yaml'), 'mode: records\n');
  fs.mkdirSync(path.join(root, 'decisions'));
  const fm = (s) => `---\nstatus: accepted\ndecided: 2026-01-01\nsupersedes: ${s}\nsuperseded_by: null\n---\n`;
  fs.writeFileSync(path.join(root, 'decisions/a.md'), 'no frontmatter\n');
  fs.writeFileSync(path.join(root, 'decisions/b.md'), fm('[decisions/c]'));
  fs.writeFileSync(path.join(root, 'decisions/c.md'), fm('[]'));
  const ctx = buildCtx(root, {});
  assert.deepEqual(checkRecordSchema(ctx).map((x) => x.file), ['decisions/a.md']);
  assert.deepEqual(checkSupersede(ctx).map((x) => x.file), ['decisions/b.md']);
});
