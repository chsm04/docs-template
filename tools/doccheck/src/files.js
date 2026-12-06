import fs from 'node:fs';
import path from 'node:path';
import picomatch from 'picomatch';
import { parse } from 'yaml';

function walk(root, rel, out) {
  for (const ent of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const name = ent.name;
    if (name === '.git' || name === 'node_modules' || name.startsWith('_')) continue;
    const r = rel ? `${rel}/${name}` : name;
    if (ent.isDirectory()) walk(root, r, out);
    else if (ent.isFile()) out.push(r);
  }
}

export function listFiles(root, patterns, ignore) {
  const all = [];
  walk(root, '', all);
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
    doc.parseError = '앞머리를 닫는 --- 줄이 없습니다';
    doc.body = '';
    return doc;
  }
  doc.body = lines.slice(end + 1).join('\n');
  try {
    const data = parse(lines.slice(0, end).join('\n'), { schema: 'core' });
    if (data === null || data === undefined) doc.data = {};
    else if (typeof data !== 'object' || Array.isArray(data)) doc.parseError = '앞머리는 키-값 목록이어야 합니다';
    else doc.data = data;
  } catch (e) {
    doc.parseError = String(e.message).split('\n')[0].replace(/\s+/g, ' ').trim();
  }
  return doc;
}
