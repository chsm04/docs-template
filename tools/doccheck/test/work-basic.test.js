import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCtx } from '../src/context.js';
import { checkAllow, checkDateName, checkSchema, checkTopicDup, checkGenerated } from '../src/checks/work.js';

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

test('generated-ok: 생성물은 앞머리·날짜 이름·비md여도 모든 검사 통과', () => {
  const ctx = fx('generated-ok');
  for (const c of [checkAllow, checkDateName, checkSchema, checkTopicDup, checkGenerated]) assert.deepEqual(c(ctx), []);
  assert.ok(!ctx.files.some((f) => f.startsWith('docs/generated/')));
  assert.deepEqual(ctx.generatedFiles, ['docs/generated/2026-12-07-dump.txt', 'docs/generated/api/index.md']);
});

test('generated: 선언 안 한 파일마다 실패, 고칠 방법 포함', () => {
  const r = checkGenerated(fx('generated-undeclared'));
  assert.deepEqual(r.map((x) => x.file), ['docs/generated/stray.bin']);
  assert.ok(r.every((x) => x.level === 'fail' && x.check === 'generated'));
  assert.ok(r[0].message.includes('doccheck.yaml') && r[0].message.includes('generated'));
});

test('generated: 맞는 파일이 없는 glob은 파일 없이 실패', () => {
  const r = checkGenerated(fx('generated-missing'));
  assert.equal(r.length, 1);
  assert.equal(r[0].level, 'fail');
  assert.equal(r[0].file, undefined);
  assert.ok(r[0].message.includes('docs/generated/*.txt') && r[0].message.includes('커밋'));
});

test('generated: 선언도 파일도 없으면 통과', () => {
  assert.deepEqual(checkGenerated(fx('clean')), []);
});

test('allow: docs/generated 아래 파일도 allow 검사를 받는다', () => {
  const ctx = fx('generated-undeclared');
  ctx.config.allow = ctx.config.allow.filter((a) => !a.startsWith('docs/generated'));
  assert.deepEqual(checkAllow(ctx).map((x) => x.file), ['docs/generated/a.txt', 'docs/generated/stray.bin']);
});
