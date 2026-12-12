import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, ConfigError } from '../src/config.js';
import { buildCtx } from '../src/context.js';
import { checkSources, checkUncited } from '../src/checks/work-records.js';
import { checkRecordsLink } from '../src/checks/work.js';
import { run } from '../src/run.js';
import { format } from '../src/report.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const fx = path.join(here, 'fixtures');
const cli = path.join(here, '..', 'src', 'cli.js');

const made = [];
after(() => {
  for (const d of made) fs.rmSync(d, { recursive: true, force: true });
});
function tmpDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-rc-'));
  made.push(d);
  return d;
}
function write(root, rel, text) {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
}
function tmpRepo(files) {
  const d = tmpDir();
  for (const [rel, text] of Object.entries(files)) write(d, rel, text);
  return d;
}
// 기존 픽스처를 복사하고 doccheck.yaml 끝에 줄을 붙인다.
function fixtureWith(rel, extra) {
  const d = tmpDir();
  fs.cpSync(path.join(fx, rel), d, { recursive: true });
  fs.appendFileSync(path.join(d, 'doccheck.yaml'), extra);
  return d;
}
const cfgErr = (yamlText) => {
  const d = tmpRepo({ 'doccheck.yaml': yamlText });
  return () => loadConfig(d, {});
};
const singleLine = (re) => (e) => e instanceof ConfigError && !e.message.includes('\n') && re.test(e.message);
const bad = (results) => results.filter((r) => r.level !== 'skip');
const checks = (results) => [...new Set(bad(results).map((r) => r.check))].sort();
const FM = (t, extra = '') => `---\ntopic: ${t}\n${extra}---\n\n# x\n`;
const UNCITED_SKIP = { level: 'skip', check: 'uncited', message: 'record_citations가 disabled라 records를 읽지 않아요' };

// 설정

test('record_citations: optional과 disabled를 읽는다', () => {
  assert.equal(cfgErr('record_citations: optional\n')().recordCitations, 'optional');
  assert.equal(cfgErr('record_citations: disabled\n')().recordCitations, 'disabled');
  assert.equal(cfgErr('mode: work\n')().recordCitations, 'optional');
});

test('record_citations: 잘못된 타입과 모르는 값은 한 줄 ConfigError', () => {
  const values = ['true', 'false', '3', '&cycle [*cycle]', '[disabled]', '{v: disabled}', 'Disabled', 'off', 'none', "''", ''];
  for (const v of values) {
    assert.throws(cfgErr(`record_citations: ${v}\n`), singleLine(/record_citations는 optional 또는 disabled/), v);
  }
});

test('record_citations: records 모드에서는 값과 상관없이 ConfigError', () => {
  for (const v of ['disabled', 'optional', '', 'foo']) {
    assert.throws(cfgErr(`mode: records\nrecord_citations: ${v}\n`), singleLine(/work 모드에서만/), v);
  }
  assert.equal(cfgErr('mode: records\n')().mode, 'records');
});

test('템플릿 doccheck.yaml은 키가 없어 optional이다', () => {
  assert.equal(loadConfig(path.join(repo, 'work-repo'), {}).recordCitations, 'optional');
});

// disabled 동작

const disabledRepo = () =>
  tmpRepo({
    'doccheck.yaml': 'record_citations: disabled\nrecords_project: acme\n',
    'docs/specs/list.md': FM('list', 'sources:\n  - acme/decisions/2026-01-01-a\n'),
    'docs/specs/empty.md': FM('empty', 'sources: []\n'),
    'docs/specs/null.md': FM('null', 'sources:\n'),
    'docs/specs/none.md': FM('none'),
    'docs/specs/nofm.md': '# 앞머리 없음\n',
  });

test('disabled: sources 키가 있으면 빈 목록과 빈 값도 실패', () => {
  const r = checkSources(buildCtx(disabledRepo(), {}));
  assert.deepEqual(r.map((x) => x.file), ['docs/specs/empty.md', 'docs/specs/list.md', 'docs/specs/null.md']);
  assert.ok(r.every((x) => x.level === 'fail' && x.check === 'sources'));
  assert.ok(r.every((x) => x.message.includes('disabled') && x.message.includes('빈 목록')));
});

test('disabled: uncited는 건너뜀 줄 하나', () => {
  assert.deepEqual(checkUncited(buildCtx(disabledRepo(), {})), [UNCITED_SKIP]);
});

test('disabled: 앞머리 없는 문서는 sources가 아니라 schema가 잡는다', () => {
  const r = run(disabledRepo(), {});
  assert.deepEqual(r.filter((x) => x.file === 'docs/specs/nofm.md').map((x) => x.check), ['schema']);
});

// 호환

test('optional을 적으면 키가 없을 때와 결과가 같다', () => {
  const rec = path.join(fx, 'records/clean');
  for (const name of ['sources', 'uncited']) {
    const env = { DOCCHECK_RECORDS_PATH: rec };
    const plain = run(fixtureWith(`work/${name}`, ''), env);
    const explicit = run(fixtureWith(`work/${name}`, 'record_citations: optional\n'), env);
    assert.deepEqual(explicit, plain, name);
    assert.ok(bad(plain).length > 0, name);
  }
});

test('optional: 빈 sources 목록은 지금처럼 통과', () => {
  const d = tmpRepo({ 'doccheck.yaml': 'record_citations: optional\n', 'docs/specs/x.md': FM('x', 'sources: []\n') });
  assert.deepEqual(checkSources(buildCtx(d, { DOCCHECK_RECORDS_PATH: path.join(fx, 'records/clean') })), []);
});

// 환경

// records 경로를 건드린 fs 호출을 모은다. 감싼 함수는 원래 동작을 그대로 한다.
function recordsTouches(t, recordsDir, fn) {
  const names = ['statSync', 'lstatSync', 'existsSync', 'readFileSync', 'readdirSync', 'realpathSync', 'openSync'];
  const spies = names.map((n) => t.mock.method(fs, n));
  try {
    fn();
  } finally {
    for (const s of spies) s.mock.restore();
  }
  return spies.flatMap((s) => s.mock.calls).filter((c) => String(c.arguments[0]).startsWith(recordsDir));
}

test('disabled: DOCCHECK_RECORDS_PATH와 records_path가 있어도 records를 열지 않는다', (t) => {
  const records = path.join(fx, 'records/clean');
  const missing = path.join(fx, 'nope');
  const root = disabledRepo();
  fs.appendFileSync(path.join(root, 'doccheck.yaml'), `records_path: ${missing}\n`);
  const base = run(root, { DOCCHECK_RECORDS_PATH: '' });
  for (const p of [records, missing]) {
    let r;
    assert.equal(recordsTouches(t, p, () => (r = run(root, { DOCCHECK_RECORDS_PATH: p }))).length, 0, p);
    assert.deepEqual(r, base, p);
  }
  assert.ok(!base.some((x) => x.message.includes('records_path')), format(base));
});

test('환경 감시 자체 확인: optional이면 같은 records 경로를 연다', (t) => {
  const records = path.join(fx, 'records/clean');
  const root = fixtureWith('work/uncited', '');
  assert.ok(recordsTouches(t, records, () => run(root, { DOCCHECK_RECORDS_PATH: records })).length > 0);
});

// records-link와 함께

test('disabled: records-link는 그대로 돌고 sources와 따로 보고한다', () => {
  const root = tmpRepo({
    'doccheck.yaml': 'record_citations: disabled\nrecords_url: https://example.com/acme/records\n',
    'AGENTS.md': '# AGENTS.md\n\nrecords:acme/decisions/2026-01-01-a\n',
    'docs/specs/fm-only.md': FM('fm-only', 'sources:\n  - acme/decisions/2026-01-01-a\n'),
    'docs/specs/both.md': `${FM('both', 'sources: []\n')}\n[결정](https://example.com/acme/records/blob/main/a.md)\n`,
    'docs/specs/body-only.md': `${FM('body-only')}\n[결정](https://example.com/acme/records/blob/main/a.md)\n`,
  });
  const ctx = buildCtx(root, {});
  assert.deepEqual(checkRecordsLink(ctx).map((x) => x.file), ['AGENTS.md', 'docs/specs/body-only.md', 'docs/specs/both.md']);
  assert.deepEqual(checkSources(ctx).map((x) => x.file), ['docs/specs/both.md', 'docs/specs/fm-only.md']);
  assert.deepEqual(checks(run(root, {})), ['records-link', 'sources']);
});

// 견본 프로젝트 전체

function disabledSample() {
  const d = tmpDir();
  const sample = path.join(d, 'sample');
  const records = path.join(d, 'records');
  fs.cpSync(path.join(repo, 'work-repo'), sample, { recursive: true });
  fs.cpSync(path.join(repo, 'records-repo'), records, { recursive: true });
  fs.renameSync(path.join(records, '_project'), path.join(records, 'acme'));
  // 인용 안 된 accepted 결정이 있어도 disabled면 uncited 경고가 없어야 한다.
  write(records, 'acme/decisions/2026-01-01-a.md', '---\nstatus: accepted\ndecided: 2026-01-01\nsupersedes: []\nsuperseded_by: null\n---\n\n# 결정\n');
  fs.appendFileSync(path.join(sample, 'doccheck.yaml'), 'records_project: acme\nrecord_citations: disabled\n');
  return { sample, env: { DOCCHECK_RECORDS_PATH: records } };
}

test('disabled 견본: 실패·경고 없이 uncited 건너뜀 하나', () => {
  const { sample, env } = disabledSample();
  const r = run(sample, env);
  assert.deepEqual(bad(r), [], format(r));
  assert.deepEqual(r.filter((x) => x.level === 'skip'), [UNCITED_SKIP]);
});

const cases = [
  ['allow', (s) => write(s, 'docs/notes.md', FM('notes'))],
  ['date-name', (s) => write(s, 'docs/specs/2026-12-07-x.md', FM('x-spec'))],
  ['schema', (s) => write(s, 'docs/specs/x.md', '# 앞머리 없음\n')],
  ['topic-dup', (s) => write(s, 'docs/specs/x.md', FM('roadmap'))],
  ['records-link', (s) => fs.appendFileSync(path.join(s, 'AGENTS.md'), '\nrecords:acme/decisions/2026-01-01-a\n')],
  ['generated', (s) => write(s, 'docs/generated/x.txt', 'x\n')],
  ['sources', (s) => write(s, 'docs/specs/x.md', FM('x-spec', 'sources: []\n'))],
];
for (const [check, inject] of cases) {
  test(`disabled 견본 주입 ${check}: ${check} 하나만`, () => {
    const { sample, env } = disabledSample();
    inject(sample);
    const r = run(sample, env);
    assert.deepEqual(checks(r), [check], format(r));
    assert.ok(bad(r).every((x) => x.level === 'fail'));
  });
}

// CLI

function cliRun(root, env = {}) {
  const r = spawnSync(process.execPath, [cli, '--root', root], {
    encoding: 'utf8',
    env: { ...process.env, DOCCHECK_RECORDS_PATH: '', ...env },
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('CLI disabled: sources 키는 종료 1, 건너뜀 줄 출력', () => {
  const r = cliRun(disabledRepo());
  assert.equal(r.code, 1);
  assert.ok(r.out.split('\n').some((l) => l.startsWith('실패 [sources] docs/specs/empty.md: ')));
  assert.ok(r.out.includes('건너뜀 [uncited]: record_citations가 disabled라 records를 읽지 않아요'));
});

test('CLI 잘못된 record_citations와 records 모드의 키는 종료 2', () => {
  for (const y of ['record_citations: yes\n', 'record_citations: &cycle [*cycle]\n', 'mode: records\nrecord_citations: disabled\n']) {
    const r = cliRun(tmpRepo({ 'doccheck.yaml': y }));
    assert.equal(r.code, 2, y);
    assert.ok(r.err.includes('record_citations'), y);
  }
});

// 템플릿 틀

test('다섯 열 upstream 틀은 기본 틀에서 출처 열만 뺀 것이다', () => {
  const table = (f) =>
    fs.readFileSync(path.join(repo, 'work-repo/docs/upstream', f), 'utf8')
      .split('\n')
      .filter((l) => l.startsWith('| '))
      .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  const six = table('_template.md');
  const five = table('_template-citations-disabled.md');
  const at = six[0].indexOf('출처');
  assert.equal(six[0].length, 6);
  assert.notEqual(at, -1);
  assert.deepEqual(five, six.map((row) => row.filter((_, i) => i !== at)));
});
