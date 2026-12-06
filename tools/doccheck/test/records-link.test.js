import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCtx } from '../src/context.js';
import { checkRecordsLink } from '../src/checks/work.js';

const base = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/work');

test('records-link: 세 파일 실패', () => {
  const r = checkRecordsLink(buildCtx(path.join(base, 'records-link'), {}));
  assert.deepEqual(r.map((x) => x.file), ['AGENTS.md', 'docs/roadmap.md', 'svc/README.md']);
  assert.ok(r.every((x) => x.level === 'fail' && x.check === 'records-link'));
});

test('clean은 통과', () => {
  assert.deepEqual(checkRecordsLink(buildCtx(path.join(base, 'clean'), {})), []);
});

test('records_url 없으면 주소는 안 걸리고 records: 표기만 걸린다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-rl-'));
  fs.cpSync(path.join(base, 'records-link'), dir, { recursive: true });
  fs.rmSync(path.join(dir, 'doccheck.yaml'));
  const r = checkRecordsLink(buildCtx(dir, {}));
  assert.deepEqual(r.map((x) => x.file), ['AGENTS.md', 'svc/README.md']);
});

test('records_url은 경계 있는 접두로 비교한다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-rl-'));
  fs.mkdirSync(path.join(dir, 'docs'));
  fs.writeFileSync(path.join(dir, 'doccheck.yaml'), 'records_url: https://example.com/org/records\n');
  fs.writeFileSync(path.join(dir, 'docs/definition.md'), '---\ntopic: d\n---\n[ui](https://example.com/org/records-ui)\n');
  fs.writeFileSync(path.join(dir, 'docs/roadmap.md'), '---\ntopic: r\n---\n[x](https://example.com/org/records/blob/main/a)\n');
  const r = checkRecordsLink(buildCtx(dir, {}));
  assert.deepEqual(r.map((x) => x.file), ['docs/roadmap.md']);
});
