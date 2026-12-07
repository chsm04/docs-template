import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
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

// vendor 스크립트를 이 레포의 임시 복제본에서 돌린다.
function cloneForVendor() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-'));
  for (const p of ['package.json', 'scripts/vendor-doccheck.mjs', 'tools/doccheck/src', 'tools/doccheck/schema', ...TARGETS]) {
    fs.cpSync(path.join(repo, p), path.join(tmp, p), { recursive: true });
  }
  return tmp;
}
const runVendor = (root, ...args) =>
  spawnSync(process.execPath, [path.join(root, 'scripts/vendor-doccheck.mjs'), ...args], { encoding: 'utf8' });
const snapshot = (dir) =>
  fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => {
      const f = path.relative(dir, path.join(e.parentPath, e.name));
      return [f, fs.readFileSync(path.join(dir, f), 'utf8')];
    })
    .sort();

test('vendor: 원본 일부가 없으면 실패하고 두 사본을 그대로 둔다', (t) => {
  const tmp = cloneForVendor();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const before = TARGETS.map((x) => snapshot(path.join(tmp, x)));
  fs.rmSync(path.join(tmp, 'tools/doccheck/schema'), { recursive: true });
  const r = runVendor(tmp);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /vendor: 실패: 원본/);
  assert.deepEqual(TARGETS.map((x) => snapshot(path.join(tmp, x))), before);
  for (const x of TARGETS) {
    assert.deepEqual(fs.readdirSync(path.dirname(path.join(tmp, x))), ['doccheck'], '임시 폴더가 남지 않는다');
  }
});

test('vendor: 사본의 바뀐 파일과 남는 파일을 원본대로 되돌린다', (t) => {
  const tmp = cloneForVendor();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.writeFileSync(path.join(tmp, TARGETS[0], 'src/run.js'), 'x\n');
  fs.writeFileSync(path.join(tmp, TARGETS[1], 'stray.txt'), 'x\n');
  assert.equal(runVendor(tmp, '--check').status, 1);
  assert.equal(runVendor(tmp).status, 0);
  assert.equal(runVendor(tmp, '--check').status, 0);
  for (const x of TARGETS) {
    assert.deepEqual(fs.readdirSync(path.dirname(path.join(tmp, x))), ['doccheck'], '임시 폴더가 남지 않는다');
  }
});
