import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from '../src/run.js';
import { loadConfig, ConfigError } from '../src/config.js';

function proj(yamlText, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doccheck-gen-'));
  fs.writeFileSync(path.join(dir, 'doccheck.yaml'), yamlText);
  for (const [f, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), body);
  }
  return dir;
}
const gen = (r) => r.filter((x) => x.check === 'generated');

test('scan을 md로 좁혀도 미선언 .txt는 generated로 실패', () => {
  const r = run(proj('scan:\n  - docs/**/*.md\n', { 'docs/generated/a.txt': 'x' }), {});
  assert.deepEqual(gen(r).map((x) => x.file), ['docs/generated/a.txt']);
});

test('scan을 md로 좁혀도 선언한 .txt는 통과', () => {
  const r = run(proj('scan:\n  - docs/**/*.md\ngenerated:\n  - docs/generated/*.txt\n', { 'docs/generated/a.txt': 'x' }), {});
  assert.deepEqual(gen(r), []);
});

test('ignore가 docs/generated를 빼도 미선언 생성물은 실패', () => {
  const r = run(proj('ignore:\n  - docs/generated/**\n', { 'docs/generated/a.txt': 'x' }), {});
  assert.deepEqual(gen(r).map((x) => x.file), ['docs/generated/a.txt']);
});

test('_로 시작하는 생성물은 선언 여부와 관계없이 실패', () => {
  const files = { 'docs/generated/_hand.md': 'x', 'docs/generated/_dir/a.txt': 'x' };
  for (const y of ['', 'generated:\n  - docs/generated/**\n']) {
    const r = gen(run(proj(y, files), {}));
    assert.deepEqual(r.map((x) => x.file).sort(), ['docs/generated/_dir/a.txt', 'docs/generated/_hand.md']);
    assert.ok(r.every((x) => x.message.includes('_로 시작') && x.message.includes('바꿔요')));
  }
});

test('generated glob에 _ 조각이 있으면 ConfigError', () => {
  const d = proj('generated:\n  - docs/generated/_hand.md\n', {});
  assert.throws(() => loadConfig(d, {}), ConfigError);
});

test('generated에 .. 또는 폴더 자체를 쓰면 ConfigError', () => {
  for (const g of ['docs/generated/../specs/api.md', 'docs/generated/', 'docs/generated']) {
    assert.throws(() => loadConfig(proj(`generated:\n  - ${g}\n`, {}), {}), ConfigError, g);
  }
});

test('중복 선언은 한 번만 검사', () => {
  const r = gen(run(proj('generated:\n  - docs/generated/*.txt\n  - docs/generated/*.txt\n', {}), {}));
  assert.equal(r.length, 1);
});

test('맞는 파일 없음 메시지에 /** 안내', () => {
  const r = gen(run(proj('generated:\n  - docs/generated/api\n', {}), {}));
  assert.ok(r[0].message.includes('/**'));
});

test('records 모드에서 generated가 비어 있지 않으면 ConfigError', () => {
  assert.throws(() => loadConfig(proj('mode: records\ngenerated:\n  - docs/generated/*.txt\n', {}), {}), /work 모드에서만/);
  assert.doesNotThrow(() => loadConfig(proj('mode: records\ngenerated: []\n', {}), {}));
});

test('생성물 README의 records: 표기는 records-link 실패가 아니다', () => {
  const r = run(proj('generated:\n  - docs/generated/**\n', { 'docs/generated/api/README.md': 'records: x\n' }), {});
  assert.deepEqual(r.filter((x) => x.check === 'records-link'), []);
});

test('점 파일 생성물은 ** 선언으로 통과', () => {
  const r = run(proj('generated:\n  - docs/generated/**\n', { 'docs/generated/.nojekyll': '' }), {});
  assert.deepEqual(gen(r), []);
});

test('git 저장소에서 docs/generated 중간의 node_modules 아래 추적 파일도 생성물로 센다', () => {
  const dir = proj('', { 'docs/generated/api/node_modules/pkg/index.html': '<p>x</p>' });
  const g = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
  g('init', '-q');
  g('add', '-A');
  assert.deepEqual(gen(run(dir, {})).map((x) => x.file), ['docs/generated/api/node_modules/pkg/index.html']);
  fs.writeFileSync(path.join(dir, 'doccheck.yaml'), 'generated:\n  - docs/generated/**\n');
  assert.deepEqual(gen(run(dir, {})), []);
});
