import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const source = path.resolve('work-repo');
const files = ['definition', 'prd', 'features', 'domain', 'architecture', 'roadmap'];
function sample(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'product-docs-'));
  try { fs.cpSync(source, dir, { recursive: true }); fn(dir); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function check(dir) {
  return spawnSync('python3', ['scripts/check-product-docs.py'], { cwd: dir, encoding: 'utf8' });
}
function edit(dir, file, transform) {
  const p = path.join(dir, file); fs.writeFileSync(p, transform(fs.readFileSync(p, 'utf8')));
}
test('제품 문서 견본은 통과하고 필수 파일 각각의 삭제는 실패', () => sample((dir) => {
  assert.equal(check(dir).status, 0);
  for (const name of files) {
    const p = path.join(dir, `docs/${name}.md`); const text = fs.readFileSync(p);
    fs.unlinkSync(p); assert.notEqual(check(dir).status, 0, name); fs.writeFileSync(p, text);
  }
}));
test('필수 절의 공란, 미정, 표 머리글, 주석과 코드만 있는 답변 및 중복은 실패', () => {
  for (const body of ['', '미정', '| 항목 | 설명 |\n|---|---|', '<!-- 본문 -->', '```text\n예시\n```', '    코드만 있어요']) sample((dir) => {
    edit(dir, 'docs/prd.md', (s) => s.replace(/(## 대표적인 사용 흐름\n)[\s\S]*?(?=\n## )/, `$1\n${body}\n`));
    assert.notEqual(check(dir).status, 0, body);
  });
  sample((dir) => { edit(dir, 'docs/prd.md', (s) => `${s}\n## 대표적인 사용 흐름\n\n중복이에요.\n`); assert.notEqual(check(dir).status, 0); });
});
test('색인의 각 문서 링크 누락은 실패', () => sample((dir) => {
  const p = path.join(dir, 'AGENTS.md'); const original = fs.readFileSync(p, 'utf8');
  for (const name of files) { fs.writeFileSync(p, original.replace(`docs/${name}.md`, `docs/missing-${name}.md`)); assert.notEqual(check(dir).status, 0, name); }
}));

test('색인에서 코드 안의 링크는 링크로 인정하지 않는다', () => sample((dir) => {
  edit(dir, 'AGENTS.md', (s) => s.replace('[prd](docs/prd.md)', '`[prd](docs/prd.md)`'));
  assert.notEqual(check(dir).status, 0);
}));

test('미정 문장과 선행 구분자 없는 표 머리글만 있는 절은 실패', () => {
  for (const body of ['미정입니다.', '항목 | 설명\n--- | ---']) sample((dir) => {
    edit(dir, 'docs/prd.md', (s) => s.replace(/(## 대표적인 사용 흐름\n)[\s\S]*?(?=\n## )/, `$1\n${body}\n`));
    assert.equal(check(dir).status, 1, body);
  });
});
test('표에 실제 행이 있으면 유효한 내용', () => sample((dir) => {
  edit(dir, 'docs/prd.md', (s) => s.replace(/(## 대표적인 사용 흐름\n)[\s\S]*?(?=\n## )/, '$1\n항목 | 설명\n--- | ---\n저장 | 주소를 보관해요.\n'));
  assert.equal(check(dir).status, 0);
}));
test('색인 밖의 링크는 색인에 있는 링크를 대체하지 못함', () => sample((dir) => {
  edit(dir, 'AGENTS.md', (s) => s.replace('| 제품 요구사항 | [prd](docs/prd.md) |\n', '').replace('## 리뷰 기준', '## 리뷰 기준\n\n[prd](docs/prd.md)'));
  assert.equal(check(dir).status, 1);
}));

test('한 열 표 머리글만 있는 절은 실패', () => sample((dir) => {
  edit(dir, 'docs/prd.md', (s) => s.replace(/(## 대표적인 사용 흐름\n)[\s\S]*?(?=\n## )/, '$1\n| 항목 |\n| --- |\n'));
  assert.equal(check(dir).status, 1);
}));
test('한 열 표의 데이터 행은 내용으로 인정', () => sample((dir) => {
  edit(dir, 'docs/prd.md', (s) => s.replace(/(## 대표적인 사용 흐름\n)[\s\S]*?(?=\n## )/, '$1\n| 항목 |\n| --- |\n| 주소를 저장해요. |\n'));
  assert.equal(check(dir).status, 0);
}));
test('이름 안의 미정은 미정 표시가 아님', () => sample((dir) => {
  edit(dir, 'docs/prd.md', (s) => s.replace(/(## 대표적인 사용 흐름\n)[\s\S]*?(?=\n## )/, '$1\n사용자 이미정은 주소를 저장해요.\n'));
  assert.equal(check(dir).status, 0);
}));
