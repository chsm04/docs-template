import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../src/run.js';
import { format } from '../src/report.js';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const A = 'acme/decisions/2026-01-01-a';
const REC = (status = 'accepted', extra = '') =>
  `---\nstatus: ${status}\ndecided: 2026-01-01\nsupersedes: []\nsuperseded_by: ${extra || 'null'}\n---\n\n# 결정\n\n본문\n`;

// 견본 프로젝트(작업 레포 + records 레포)를 임시 디렉터리에 만든다.
function withSample(fn) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-sample-'));
  try {
    const sample = path.join(d, 'sample');
    const records = path.join(d, 'records');
    fs.cpSync(path.join(repo, 'work-repo'), sample, { recursive: true });
    fs.cpSync(path.join(repo, 'records-repo'), records, { recursive: true });
    fs.renameSync(path.join(records, '_project'), path.join(records, 'acme'));
    fs.appendFileSync(path.join(sample, 'doccheck.yaml'), 'records_project: acme\n');
    const road = path.join(sample, 'docs/roadmap.md');
    fs.writeFileSync(road, fs.readFileSync(road, 'utf8').replace('topic: roadmap\n', `topic: roadmap\nsources:\n  - ${A}\n`));
    fs.writeFileSync(path.join(records, `${A}.md`), REC());
    const write = (root, rel, text) => {
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.writeFileSync(path.join(root, rel), text);
    };
    return fn({
      sample,
      records,
      env: { DOCCHECK_RECORDS_PATH: records },
      noEnv: { DOCCHECK_RECORDS_PATH: '' },
      writeSample: (rel, text) => write(sample, rel, text),
      writeRecords: (rel, text) => write(records, rel, text),
    });
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
}

const bad = (results) => results.filter((r) => r.level !== 'skip');
const checks = (results) => [...new Set(bad(results).map((r) => r.check))].sort();
const FM = (t) => `---\ntopic: ${t}\n---\n\n# x\n`;

test('records 있음: 작업 레포와 records 레포 모두 통과', () =>
  withSample(({ sample, records, env }) => {
    const w = run(sample, env);
    assert.deepEqual(bad(w), [], format(w));
    const r = run(records, env);
    assert.deepEqual(bad(r), [], format(r));
  }));

test('records 없음: 실패 0, 건너뜀 2', () =>
  withSample(({ sample, noEnv }) => {
    const w = run(sample, noEnv);
    assert.equal(w.filter((x) => x.level === 'fail').length, 0, format(w));
    const skips = w.filter((x) => x.level === 'skip');
    assert.deepEqual(skips.map((s) => s.check).sort(), ['sources', 'uncited']);
    assert.ok(skips.every((s) => s.message.includes('records_path 없음')));
  }));

const cases = [
  ['allow', 'allow', (c) => c.writeSample('docs/notes.md', FM('notes'))],
  ['date-name', 'date-name', (c) => c.writeSample('docs/specs/2026-12-07-x.md', FM('x-spec'))],
  ['schema', 'schema', (c) => c.writeSample('docs/specs/x.md', '# 앞머리 없음\n')],
  ['topic-dup', 'topic-dup', (c) => c.writeSample('docs/specs/x.md', FM('roadmap'))],
  ['records-link', 'records-link', (c) =>
    c.writeSample('AGENTS.md', fs.readFileSync(path.join(c.sample, 'AGENTS.md'), 'utf8') + `\nrecords:${A}\n`)],
  ['sources', 'sources', (c) =>
    c.writeSample('docs/specs/x.md', `---\ntopic: x-spec\nsources:\n  - acme/decisions/2026-05-05-none\n---\n\n# x\n`)],
  ['generated 미선언', 'generated', (c) => c.writeSample('docs/generated/x.txt', 'x\n')],
  ['generated 파일 없음', 'generated', (c) =>
    fs.appendFileSync(path.join(c.sample, 'doccheck.yaml'), 'generated:\n  - docs/generated/*.txt\n')],
  ['uncited', 'uncited', (c) => c.writeRecords('acme/decisions/2026-01-02-z.md', REC())],
];
for (const [name, check, inject] of cases) {
  test(`주입 ${name}: ${check} 하나만`, () =>
    withSample((c) => {
      inject(c);
      const r = run(c.sample, c.env);
      assert.deepEqual(checks(r), [check], format(r));
      if (check === 'uncited') assert.ok(bad(r).every((x) => x.level === 'warn'));
      else assert.ok(bad(r).every((x) => x.level === 'fail'));
    }));
}

test('주입 supersede: records 모드에서 supersede 하나만', () =>
  withSample((c) => {
    c.writeRecords(`${A}.md`, REC('accepted', 'acme/decisions/2026-09-09-none'));
    const r = run(c.records, c.env);
    assert.deepEqual(checks(r), ['supersede'], format(r));
  }));

test('선언한 생성물이 있는 견본은 통과', () =>
  withSample((c) => {
    fs.appendFileSync(path.join(c.sample, 'doccheck.yaml'), 'generated:\n  - docs/generated/*.txt\n');
    c.writeSample('docs/generated/2026-12-07-x.txt', 'x\n');
    const r = run(c.sample, c.env);
    assert.deepEqual(bad(r), [], format(r));
  }));
