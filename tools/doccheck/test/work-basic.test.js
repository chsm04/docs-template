import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCtx } from '../src/context.js';
import { checkAllow, checkDateName, checkSchema, checkTopicDup } from '../src/checks/work.js';

const fx = (n) => buildCtx(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/work', n), {});

test('clean: 네 검사 모두 통과', () => {
  const ctx = fx('clean');
  for (const c of [checkAllow, checkDateName, checkSchema, checkTopicDup]) assert.deepEqual(c(ctx), []);
});

test('allow: 허용 밖 파일 2건', () => {
  const r = checkAllow(fx('allow'));
  assert.deepEqual(r.map((x) => x.file), ['docs/img.png', 'docs/notes.md']);
  assert.ok(r.every((x) => x.level === 'fail' && x.check === 'allow'));
});

test('date-name: 날짜 이름 1건', () => {
  const r = checkDateName(fx('date-name'));
  assert.deepEqual(r.map((x) => x.file), ['docs/specs/2026-12-07-api.md']);
});

test('schema: 4건, d는 YAML 언급', () => {
  const r = checkSchema(fx('schema'));
  assert.deepEqual(r.map((x) => x.file), ['docs/specs/a.md', 'docs/specs/b.md', 'docs/specs/c.md', 'docs/specs/d.md']);
  assert.ok(r[3].message.includes('YAML'));
  assert.ok(!r[3].message.includes('\n'));
  assert.ok(r[2].message.includes('/sources/0'));
  assert.ok(r.every((x) => x.level === 'fail'));
});

test('topic-dup: 두 파일 각각', () => {
  const r = checkTopicDup(fx('topic-dup'));
  assert.deepEqual(r.map((x) => x.file), ['docs/specs/a.md', 'docs/specs/b.md']);
  assert.ok(r.every((x) => x.message.includes('api')));
});
