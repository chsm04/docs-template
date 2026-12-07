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

// 필수 파일. 원본이 이 중 하나라도 없으면 아무것도 쓰지 않는다.
const REQUIRED = ['src/cli.js', 'src/deps.js', 'schema/canonical.schema.json', 'schema/record.schema.json', 'package.json'];

// 원본을 모두 읽고 검증한다. 실패하면 던진다.
function validated() {
  let files;
  try {
    files = expected();
  } catch (e) {
    throw new Error(`원본(tools/doccheck)을 읽을 수 없어요: ${e.message}`);
  }
  for (const f of REQUIRED) if (!files.has(f)) throw new Error(`원본에 ${f}가 없어요`);
  for (const [f, buf] of files) {
    if (!f.endsWith('.json')) continue;
    try {
      JSON.parse(buf.toString('utf8'));
    } catch (e) {
      throw new Error(`${f}가 JSON이 아니에요: ${e.message}`);
    }
  }
  const { version } = JSON.parse(files.get('package.json').toString('utf8'));
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw new Error(`루트 package.json의 version이 x.y.z가 아니에요: ${version}`);
  return files;
}

// 원본을 검증하고, 임시 폴더에 두 사본을 모두 만든 뒤 바꿔 끼운다.
// 바꿔 끼우다 실패하면 이미 바꾼 사본을 되돌린다.
function writeAll() {
  const files = validated();
  const staged = [];
  const dropTemps = () => {
    for (const s of staged) if (s.tmp) fs.rmSync(s.tmp, { recursive: true, force: true });
  };
  try {
    for (const t of TARGETS) {
      const dir = path.join(REPO, t);
      fs.mkdirSync(path.dirname(dir), { recursive: true });
      const s = { dir, tmp: fs.mkdtempSync(path.join(path.dirname(dir), '.doccheck-new-')), old: null, placed: false };
      staged.push(s);
      for (const [f, buf] of files) {
        fs.mkdirSync(path.dirname(path.join(s.tmp, f)), { recursive: true });
        fs.writeFileSync(path.join(s.tmp, f), buf);
      }
    }
  } catch (e) {
    dropTemps();
    throw e;
  }
  const moved = [];
  try {
    for (const s of staged) {
      if (fs.existsSync(s.dir)) {
        s.old = `${s.tmp.replace('.doccheck-new-', '.doccheck-old-')}`;
        fs.renameSync(s.dir, s.old);
      }
      moved.push(s);
      fs.renameSync(s.tmp, s.dir);
      s.tmp = null;
      s.placed = true;
    }
  } catch (e) {
    for (const s of moved.reverse()) {
      if (s.placed) fs.rmSync(s.dir, { recursive: true, force: true });
      if (s.old) fs.renameSync(s.old, s.dir);
    }
    dropTemps();
    throw new Error(`사본을 바꾸다 실패해서 기존 사본으로 되돌렸어요: ${e.message}`);
  }
  for (const s of staged) if (s.old) fs.rmSync(s.old, { recursive: true, force: true });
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
    try {
      writeAll();
    } catch (e) {
      console.error(`vendor: 실패: ${e.message}`);
      process.exitCode = 1;
    }
  }
}
