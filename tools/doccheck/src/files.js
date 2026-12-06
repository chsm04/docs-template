import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import picomatch from 'picomatch';
import { parse } from 'yaml';

function walk(root, rel, out, keepUnderscore = false, keepNodeModules = false) {
  for (const ent of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const name = ent.name;
    if (name === '.git' || (!keepNodeModules && name === 'node_modules') || (!keepUnderscore && name.startsWith('_'))) continue;
    const r = rel ? `${rel}/${name}` : name;
    if (ent.isDirectory()) walk(root, r, out, keepUnderscore, keepNodeModules);
    else if (ent.isFile()) out.push(r);
  }
}

// 루트가 git 레포면 git이 무시하는 파일을 빼고 목록을 얻는다. 아니면 null.
function gitFiles(root, keepUnderscore = false, keepNodeModules = false) {
  const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 });
  try {
    if (fs.realpathSync(git(['rev-parse', '--show-toplevel']).trim()) !== fs.realpathSync(root)) return null;
    return git(['ls-files', '-z', '--cached', '--others', '--exclude-standard'])
      .split('\0')
      .filter((f) => f && fs.existsSync(path.join(root, f)) && !f.split('/').some((m) => m === '.git' || (!keepNodeModules && m === 'node_modules') || (!keepUnderscore && m.startsWith('_'))));
  } catch {
    return null;
  }
}

// docs/generated/ 아래 전부. scan·ignore와 무관하고, `_`로 시작하는 이름과 node_modules 아래 추적 파일도 포함한다.
export function listGenerated(root, dir = 'docs/generated/') {
  let all = gitFiles(root, true, true);
  if (!all) {
    all = [];
    const base = dir.replace(/\/$/, '');
    if (fs.existsSync(path.join(root, base))) walk(root, base, all, true, true);
  }
  return all.filter((f) => f.startsWith(dir)).sort();
}

export function listFiles(root, patterns, ignore) {
  let all = gitFiles(root);
  if (!all) {
    all = [];
    walk(root, '', all);
  }
  const match = picomatch(patterns, { dot: true });
  const skip = ignore.length ? picomatch(ignore, { dot: true }) : () => false;
  return all.filter((f) => match(f) && !skip(f)).sort();
}

export function readDoc(root, relPath) {
  let text = fs.readFileSync(path.join(root, relPath), 'utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  text = text.replace(/\r\n?/g, '\n');
  const doc = { path: relPath, hasFrontmatter: false, data: null, parseError: null, body: text };
  if (!/^---[ \t]*(\n|$)/.test(text)) return doc;
  doc.hasFrontmatter = true;
  const rest = text.slice(text.indexOf('\n') + 1);
  const lines = rest.split('\n');
  const end = lines.findIndex((l) => /^---[ \t]*$/.test(l));
  if (end === -1 || !/^---[ \t]*(\n|$)/.test(text)) {
    doc.parseError = '앞머리를 닫는 --- 줄이 없어요. 앞머리 끝에 ---를 추가해요';
    doc.body = '';
    return doc;
  }
  doc.body = lines.slice(end + 1).join('\n');
  try {
    const data = parse(lines.slice(0, end).join('\n'), { schema: 'core' });
    if (data === null || data === undefined) doc.data = {};
    else if (typeof data !== 'object' || Array.isArray(data)) doc.parseError = '앞머리는 키-값 목록이어야 해요. `키: 값` 형태로 고쳐요';
    else doc.data = data;
  } catch (e) {
    doc.parseError = String(e.message).split('\n')[0].replace(/\s+/g, ' ').trim();
  }
  return doc;
}
