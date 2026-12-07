import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { TARGETS, diff } from '../../../scripts/vendor-doccheck.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
const CONFIGS = ['work-repo/.pre-commit-config.yaml', 'records-repo/.pre-commit-config.yaml'];

for (const t of TARGETS) {
  test(`${t}: 사본이 tools/doccheck 원본과 같다 ('npm run vendor'로 맞춘다)`, () => {
    assert.deepEqual(diff(t), []);
  });
}

// 훅의 additional_dependencies는 이 레포가 시험한 버전(package.json, 잠금 파일)과 같아야 한다.
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
const wantDeps = Object.entries(pkg.dependencies).map(([name, ver]) => `${name}@${ver}`).sort();

test('package.json 의존성은 정확한 버전이고 잠금 파일과 같다', () => {
  for (const [name, ver] of Object.entries(pkg.dependencies)) {
    assert.match(ver, /^\d+\.\d+\.\d+$/, `${name}: ^·~ 범위 없이 적어요`);
    assert.equal(lock.packages[`node_modules/${name}`].version, ver, name);
  }
});

for (const f of CONFIGS) {
  test(`${f}: doccheck는 local 훅이고 의존성이 package.json과 같다`, () => {
    const cfg = parse(read(f));
    assert.ok(!cfg.repos.some((r) => /docs-template/.test(r.repo)), '원격 docs-template을 받지 않는다');
    const hooks = cfg.repos.filter((r) => r.repo === 'local').flatMap((r) => r.hooks).filter((h) => h.id === 'doccheck');
    assert.equal(hooks.length, 1);
    assert.equal(hooks[0].language, 'node');
    assert.equal(hooks[0].entry, 'node scripts/doccheck/src/cli.js');
    assert.deepEqual([...hooks[0].additional_dependencies].sort(), wantDeps);
  });
}
