import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig, ConfigError } from '../src/config.js';

function tmp(yamlText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-cfg-'));
  if (yamlText !== undefined) fs.writeFileSync(path.join(dir, 'doccheck.yaml'), yamlText);
  return dir;
}

test('doccheck.yaml 없으면 기본값', () => {
  const root = tmp();
  const c = loadConfig(root, {});
  assert.equal(c.mode, 'work');
  assert.deepEqual(c.scan, ['docs/**']);
  assert.deepEqual(c.ignore, []);
  assert.deepEqual(c.allow, [
    'docs/definition.md', 'docs/prd.md', 'docs/features.md', 'docs/domain.md',
    'docs/roadmap.md', 'docs/architecture.md',
    'docs/specs/*.md', 'docs/rules/*.md', 'docs/upstream/*.md', 'docs/generated/**',
  ]);
  assert.deepEqual(c.generated, []);
  assert.equal(c.recordsPath, null);
  assert.equal(c.recordsProject, null);
  assert.equal(c.recordsUrl, null);
});

test('records_path는 root 기준 절대 경로', () => {
  const root = tmp('records_path: ../records\n');
  assert.equal(loadConfig(root, {}).recordsPath, path.resolve(root, '../records'));
});

test('env DOCCHECK_RECORDS_PATH가 설정값보다 우선', () => {
  const root = tmp('records_path: ../records\n');
  assert.equal(loadConfig(root, { DOCCHECK_RECORDS_PATH: '/x' }).recordsPath, '/x');
});

test('다른 키 읽기', () => {
  const root = tmp('mode: records\nscan: [a/**]\nignore: [b]\nallow: [c.md]\nrecords_project: p\nrecords_url: http://u\n');
  const c = loadConfig(root, {});
  assert.equal(c.mode, 'records');
  assert.deepEqual(c.scan, ['a/**']);
  assert.deepEqual(c.ignore, ['b']);
  assert.deepEqual(c.allow, ['c.md']);
  assert.equal(c.recordsProject, 'p');
  assert.equal(c.recordsUrl, 'http://u');
});

test('mode 잘못되면 ConfigError', () => {
  const root = tmp('mode: foo\n');
  assert.throws(() => loadConfig(root, {}), ConfigError);
});

test('YAML 문법 오류와 잘못된 타입은 ConfigError', () => {
  assert.throws(() => loadConfig(tmp('mode: ['), {}), ConfigError);
  assert.throws(() => loadConfig(tmp('scan: 3\n'), {}), ConfigError);
});

test('generated 읽기와 검증', () => {
  assert.deepEqual(loadConfig(tmp('generated: [docs/generated/*.txt]\n'), {}).generated, ['docs/generated/*.txt']);
  for (const bad of ['generated: [docs/other/*.txt]\n', 'generated: [generated/x]\n', 'generated: 3\n']) {
    assert.throws(() => loadConfig(tmp(bad), {}), (e) => e instanceof ConfigError && !e.message.includes('\n'));
  }
});
