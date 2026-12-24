import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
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
  for (const w of ['proposed', 'superseded', '없어요']) assert.ok(msg.includes(w), w);
});

test('sources: 레포 밖을 가리키는 id는 건너뛴다', () => {
  const r = checkSources(ctxOf('sources', rec('clean')));
  assert.ok(!r.some((x) => x.message.includes('outside')));
});

test('sources: 앞머리 없는 기록', () => {
  const r = checkSources(ctxOf('sources', rec('no-frontmatter'))).filter((x) => x.file === 'docs/specs/2026-03-02-fm.md');
  assert.equal(r.length, 1);
  assert.ok(r[0].message.includes('앞머리가 없어요'));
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

function tmpRecords(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-rec-'));
  for (const [rel, text] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
  return dir;
}
const uncitedCtx = (recordsPath) => {
  const c = ctxOf('uncited', recordsPath);
  c.config.recordsProject = 'acme';
  return c;
};

test('uncited: 경고 문구', () => {
  const r = checkUncited(uncitedCtx(rec('clean')));
  assert.equal(r.length, 1);
  assert.equal(r[0].message, '어느 정본도 인용하지 않는 확정 결정이에요');
});

test('uncited: status가 accepted가 아닌 결정은 경고도 실패도 없다', () => {
  const dir = tmpRecords({
    'acme/decisions/a.md': '---\nstatus: draft\n---\nx\n',
    'acme/decisions/b.md': '---\ndecided: 2026-01-01\n---\nx\n',
    'acme/decisions/c.md': '---\nstatus: accepted\n---\nx\n',
  });
  const r = checkUncited(uncitedCtx(dir));
  assert.deepEqual(r.map((x) => [x.level, x.file]), [['warn', 'acme/decisions/c']]);
});

test('sources: 인용한 기록이 draft이거나 status가 없으면 실패', () => {
  const dir = tmpRecords({
    'acme/decisions/d.md': '---\nstatus: draft\n---\nx\n',
    'acme/decisions/n.md': '---\ndecided: 2026-01-01\n---\nx\n',
    'acme/decisions/ok.md': '---\nstatus: accepted\n---\nx\n',
  });
  const wd = tmpRecords({
    'docs/specs/x.md': '---\ntopic: x\nsources:\n  - acme/decisions/d\n  - acme/decisions/n\n  - acme/decisions/ok\n---\nx\n',
  });
  const r = checkSources(buildCtx(wd, { DOCCHECK_RECORDS_PATH: dir }));
  assert.equal(r.length, 2);
  assert.ok(r.every((x) => x.level === 'fail' && x.check === 'sources'));
  assert.ok(r[0].message.includes('draft'));
  assert.ok(r[1].message.includes('status 없음'));
});

test('uncited: records_project 디렉터리가 없으면 skip', () => {
  const dir = tmpRecords({ 'other/decisions/a.md': '---\nstatus: accepted\n---\nx\n' });
  const r = checkUncited(uncitedCtx(dir));
  assert.deepEqual(r, [{ level: 'skip', check: 'uncited', message: 'records_project 없음 (acme)' }]);
});

test('루트 배치 records: 프로젝트 없는 id를 인용하고 records_project: . 로 미인용 결정을 찾는다', () => {
  const ok = '---\nstatus: accepted\ndecided: 2026-01-01\nsupersedes: []\nsuperseded_by: null\n---\nx\n';
  const dir = tmpRecords({
    'decisions/a.md': ok,
    'decisions/b.md': ok,
    'analysis/c.md': ok,
    'archive/decisions/old.md': ok,
  });
  assert.deepEqual(listRecordIds(dir, '.'), ['analysis/c', 'decisions/a', 'decisions/b']);
  const ctx = {
    config: { recordsPath: dir, recordsProject: '.' },
    docs: new Map([['docs/definition.md', { data: { sources: ['decisions/a', 'decisions/none'] } }]]),
  };
  assert.deepEqual(checkSources(ctx).map((x) => x.message), ['인용한 기록이 없어요: decisions/none']);
  assert.deepEqual(checkUncited(ctx).map((x) => x.file), ['decisions/b']);
});

test('sources: records_project가 있는데 프로젝트를 빠뜨린 id는 records 없이도 실패', () => {
  const docs = new Map([['docs/definition.md', { data: { sources: ['decisions/a', 'acme/decisions/a'] } }]]);
  const at = (recordsProject) => checkSources({ config: { recordsPath: null, recordsProject }, docs });
  assert.deepEqual(at('acme').map((x) => [x.level, x.file ?? null]), [['fail', 'docs/definition.md'], ['skip', null]]);
  assert.match(at('acme')[0].message, /acme\/decisions\/a/);
  for (const p of ['.', './', null]) assert.deepEqual(at(p).map((x) => x.level), ['skip'], String(p));
});

test('sources: 프로젝트를 빠뜨린 id는 records가 있어도 한 번만 실패로 센다', () => {
  const ctx = {
    config: { recordsPath: rec('clean'), recordsProject: 'acme' },
    docs: new Map([['docs/definition.md', { data: { sources: ['decisions/2026-01-01-a'] } }]]),
  };
  assert.equal(checkSources(ctx).length, 1);
});

test('uncited: 고른 기록이 0건이면 이유를 적고 건너뛴다', () => {
  const ctx = { config: { recordsPath: rec('clean'), recordsProject: '.' }, docs: new Map() };
  const r = checkUncited(ctx);
  assert.deepEqual(r.map((x) => x.level), ['skip']);
  assert.match(r[0].message, /기록이 없음 \(\.\)/);
});

test('uncited: 프로젝트 이름이 decisions여도 사건·분석은 세지 않는다', () => {
  const ok = '---\nstatus: accepted\n---\nx\n';
  const dir = tmpRecords({ 'decisions/incidents/i.md': ok, 'decisions/decisions/d.md': ok });
  const r = checkUncited({ config: { recordsPath: dir, recordsProject: 'decisions' }, docs: new Map() });
  assert.deepEqual(r.map((x) => x.file), ['decisions/decisions/d']);
});
