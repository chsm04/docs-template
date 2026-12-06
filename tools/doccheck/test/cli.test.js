import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.join(here, '..', 'src', 'cli.js');
const fx = path.join(here, 'fixtures');

function run(root, env = {}) {
  const r = spawnSync(process.execPath, [cli, '--root', root], {
    encoding: 'utf8',
    env: { ...process.env, DOCCHECK_RECORDS_PATH: '', ...env },
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
const lastLine = (s) => s.trim().split('\n').at(-1);

test('work/clean: records 없음 -> 종료 0, 건너뜀 2', () => {
  const r = run(path.join(fx, 'work/clean'));
  assert.equal(r.code, 0);
  assert.ok(r.out.includes('건너뜀 [sources]: records_path 없음'));
  assert.ok(r.out.includes('건너뜀 [uncited]: records_path 없음'));
  assert.equal(lastLine(r.out), 'doccheck: 실패 0, 경고 0, 건너뜀 2');
});

test('work/allow: 종료 1', () => {
  const r = run(path.join(fx, 'work/allow'));
  assert.equal(r.code, 1);
  assert.ok(r.out.split('\n').some((l) => l.startsWith('실패 [allow] docs/notes.md')));
});

test('work/uncited: records 지정 -> 종료 0, 경고 줄', () => {
  const r = run(path.join(fx, 'work/uncited'), { DOCCHECK_RECORDS_PATH: path.join(fx, 'records/clean') });
  assert.equal(r.code, 0);
  assert.ok(r.out.split('\n').some((l) => l.startsWith('경고 [uncited]')));
});

test('records/clean: 종료 0', () => {
  const r = run(path.join(fx, 'records/clean'));
  assert.equal(r.code, 0);
  assert.equal(lastLine(r.out), 'doccheck: 실패 0, 경고 0, 건너뜀 0');
});

test('빈 디렉터리: 종료 0', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-'));
  try {
    assert.equal(run(d).code, 0);
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

test('mode: foo -> 종료 2', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-'));
  try {
    fs.writeFileSync(path.join(d, 'doccheck.yaml'), 'mode: foo\n');
    const r = run(d);
    assert.equal(r.code, 2);
    assert.ok(r.err.length > 0);
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

function runArgs(args) {
  const r = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('없는 root -> 종료 2, 스택 트레이스 없음', () => {
  const r = runArgs(['--root', path.join(os.tmpdir(), 'doccheck-nonexistent-xyz')]);
  assert.equal(r.code, 2);
  assert.ok(!/\n\s+at /.test(r.err + r.out));
  assert.ok(!/ENOENT/.test(r.err + r.out));
});

test('알 수 없는 인자 -> 종료 2', () => {
  assert.equal(runArgs(['--foo']).code, 2);
});

test('--root 값 없음 -> 종료 2', () => {
  assert.equal(runArgs(['--root']).code, 2);
});
