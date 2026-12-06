import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listFiles, readDoc } from '../src/files.js';

function tmp(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-files-'));
  for (const [rel, text] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
  return dir;
}

test('listFiles: _ 마디, node_modules 제외', () => {
  const root = tmp({
    'docs/a.md': 'x', 'docs/_template.md': 'x', 'docs/_x/b.md': 'x', 'node_modules/c.md': 'x',
  });
  assert.deepEqual(listFiles(root, ['docs/**'], []), ['docs/a.md']);
});

test('listFiles: ignore, 정렬, docs 없음', () => {
  const root = tmp({ 'docs/b.md': 'x', 'docs/a.md': 'x', 'docs/old/c.md': 'x' });
  assert.deepEqual(listFiles(root, ['docs/**'], ['docs/old/**']), ['docs/a.md', 'docs/b.md']);
  assert.deepEqual(listFiles(tmp({}), ['docs/**'], []), []);
});

test('readDoc: 앞머리 읽기', () => {
  const root = tmp({ 'a.md': '---\ntopic: a\n---\n본문' });
  assert.deepEqual(readDoc(root, 'a.md'), {
    path: 'a.md', hasFrontmatter: true, data: { topic: 'a' }, parseError: null, body: '본문',
  });
});

test('readDoc: CRLF + BOM도 동일', () => {
  const root = tmp({ 'a.md': '﻿---\r\ntopic: a\r\n---\r\n본문' });
  const d = readDoc(root, 'a.md');
  assert.equal(d.hasFrontmatter, true);
  assert.deepEqual(d.data, { topic: 'a' });
  assert.equal(d.body, '본문');
});

test('readDoc: YAML 오류는 parseError 문자열', () => {
  const root = tmp({ 'a.md': '---\ntopic: [\n---\n' });
  const d = readDoc(root, 'a.md');
  assert.equal(d.hasFrontmatter, true);
  assert.equal(d.data, null);
  assert.equal(typeof d.parseError, 'string');
  assert.ok(!d.parseError.includes('\n'));
});

test('readDoc: 앞머리 없음', () => {
  const root = tmp({ 'a.md': '# 제목\n내용' });
  const d = readDoc(root, 'a.md');
  assert.equal(d.hasFrontmatter, false);
  assert.equal(d.data, null);
  assert.equal(d.body, '# 제목\n내용');
});

test('readDoc: 날짜가 문자열로 남음', () => {
  const root = tmp({ 'a.md': '---\ndate: 2026-01-02\n---\n' });
  assert.equal(readDoc(root, 'a.md').data.date, '2026-01-02');
});

test('listFiles: git 레포면 .gitignore된 파일을 제외한다', () => {
  const root = tmp({
    '.gitignore': '.DS_Store\n.venv/\n',
    'docs/a.md': 'x', 'docs/.DS_Store': 'x', '.venv/x/README.md': 'records: y', 'docs/new.md': 'x',
  });
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['add', 'docs/a.md', '.gitignore'], { cwd: root });
  const all = ['**'];
  assert.deepEqual(listFiles(root, all, []), ['.gitignore', 'docs/a.md', 'docs/new.md']);
});

test('listFiles: git에 추적되지만 지워진 파일은 빠진다', () => {
  const root = tmp({ 'docs/a.md': 'x', 'docs/b.md': 'x' });
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['add', '-A'], { cwd: root });
  fs.rmSync(path.join(root, 'docs/b.md'));
  assert.deepEqual(listFiles(root, ['docs/**'], []), ['docs/a.md']);
});
