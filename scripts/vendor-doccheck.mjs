#!/usr/bin/env node
// tools/doccheck(원본)를 work-repo/·records-repo/의 scripts/doccheck/(사본)로 복사한다.
// 사용: node scripts/vendor-doccheck.mjs          사본을 원본대로 다시 쓴다
//       node scripts/vendor-doccheck.mjs --check  사본이 원본과 다르면 차이를 출력하고 종료 1
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(REPO, 'tools/doccheck');
const PARTS = ['src', 'schema'];
export const TARGETS = ['work-repo/scripts/doccheck', 'records-repo/scripts/doccheck'];

// 사본에 들어갈 파일: 상대 경로 -> 내용
export function expected() {
  const files = new Map();
  const walk = (rel) => {
    for (const ent of fs.readdirSync(path.join(SRC, rel), { withFileTypes: true })) {
      const r = `${rel}/${ent.name}`;
      if (ent.isDirectory()) walk(r);
      else if (ent.isFile()) files.set(r, fs.readFileSync(path.join(SRC, r)));
    }
  };
  for (const p of PARTS) walk(p);
  const { version } = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'));
  // type: module이 있어야 적용 레포의 package.json 설정과 무관하게 ESM으로 돈다.
  const pkg = {
    name: 'doccheck',
    version,
    private: true,
    description: 'docs-template에서 복사한 사본이다. 여기서 고치지 않고 템플릿에서 다시 복사한다.',
    type: 'module',
  };
  files.set('package.json', Buffer.from(`${JSON.stringify(pkg, null, 2)}\n`));
  return files;
}

function actual(dir) {
  const files = new Map();
  const walk = (rel) => {
    const abs = path.join(dir, rel);
    if (!fs.existsSync(abs)) return;
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) walk(r);
      else files.set(r, fs.readFileSync(path.join(dir, r)));
    }
  };
  walk('');
  return files;
}

// 사본 하나의 차이 목록
export function diff(target) {
  const want = expected();
  const have = actual(path.join(REPO, target));
  const out = [];
  for (const [f, buf] of want) {
    if (!have.has(f)) out.push(`${target}/${f}: 없음`);
    else if (!have.get(f).equals(buf)) out.push(`${target}/${f}: 원본과 다름`);
  }
  for (const f of have.keys()) if (!want.has(f)) out.push(`${target}/${f}: 원본에 없는 파일`);
  return out;
}

function write(target) {
  const dir = path.join(REPO, target);
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [f, buf] of expected()) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), buf);
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const out = TARGETS.flatMap(diff);
    if (out.length) {
      console.error(out.join('\n'));
      console.error("doccheck 사본이 원본(tools/doccheck)과 달라요. 'npm run vendor'로 다시 복사해요.");
      process.exitCode = 1;
    }
  } else {
    for (const t of TARGETS) write(t);
  }
}
