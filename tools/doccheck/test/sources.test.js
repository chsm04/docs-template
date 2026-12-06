import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCtx } from '../src/context.js';
import { checkSources, checkUncited } from '../src/checks/work-records.js';
import { resolveRecords, readRecord, listRecordIds } from '../src/records.js';

const fx = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const work = (n) => path.join(fx, 'work', n);
const rec = (n) => path.join(fx, 'records', n);
const ctxOf = (n, recordsPath) => buildCtx(work(n), recordsPath ? { DOCCHECK_RECORDS_PATH: recordsPath } : {});
const MAIN = 'docs/specs/2026-03-01-x.md';

test('sources: proposed, superseded, 없음을 잡는다', () => {
  const r = checkSources(ctxOf('sources', rec('clean'))).filter((x) => x.file === MAIN);
  assert.equal(r.length, 3);
  assert.ok(r.every((x) => x.level === 'fail' && x.check === 'sources'));
  const msg = r.map((x) => x.message).join('\n');
  for (const w of ['proposed', 'superseded', '없음']) assert.ok(msg.includes(w), w);
});

test('sources: 레포 밖을 가리키는 id는 건너뛴다', () => {
  const r = checkSources(ctxOf('sources', rec('clean')));
  assert.ok(!r.some((x) => x.message.includes('outside')));
});

test('sources: 앞머리 없는 기록', () => {
  const r = checkSources(ctxOf('sources', rec('no-frontmatter'))).filter((x) => x.file === 'docs/specs/2026-03-02-fm.md');
  assert.equal(r.length, 1);
  assert.ok(r[0].message.includes('앞머리 없음'));
});

test('uncited: 인용 안 된 accepted 결정 하나', () => {
  const r = checkUncited(ctxOf('uncited', rec('clean')));
  assert.deepEqual(r, [
    { level: 'warn', check: 'uncited', file: 'acme/decisions/2026-01-04-d', message: r[0].message },
  ]);
});

test('records_path 없음 -> skip', () => {
  for (const f of [checkSources, checkUncited]) {
    const r = f(ctxOf('uncited'));
    assert.equal(r.length, 1);
    assert.equal(r[0].level, 'skip');
    assert.equal(r[0].message, 'records_path 없음');
  }
});

test('records_path가 없는 디렉터리 -> skip', () => {
  const p = path.join(fx, 'nope');
  for (const f of [checkSources, checkUncited]) {
    const r = f(ctxOf('uncited', p));
    assert.equal(r.length, 1);
    assert.equal(r[0].level, 'skip');
    assert.equal(r[0].message, `records_path 없음 (${p})`);
  }
});

test('records_project 없음 -> uncited만 skip, sources는 정상', () => {
  const ctx = ctxOf('sources', rec('clean'));
  const u = checkUncited(ctx);
  assert.deepEqual(u, [{ level: 'skip', check: 'uncited', message: 'records_project 없음' }]);
  assert.ok(checkSources(ctx).some((x) => x.level === 'fail'));
});

test('records.js 보조 함수', () => {
  assert.deepEqual(resolveRecords({ recordsPath: null }), { available: false, reason: 'records_path 없음' });
  const dir = rec('clean');
  assert.deepEqual(resolveRecords({ recordsPath: dir }), { available: true, dir });
  assert.equal(readRecord(dir, 'acme/decisions/nope'), null);
  assert.equal(readRecord(dir, '../no-frontmatter/acme/analysis/2026-01-05-e'), null);
  assert.equal(readRecord(dir, 'acme/decisions/2026-01-01-a').data.status, 'accepted');
  assert.equal(listRecordIds(dir, 'acme').length, 4);
  assert.equal(listRecordIds(dir).length, 4);
  assert.deepEqual(listRecordIds(dir, '_project'), []);
});
