import fs from 'node:fs';
import path from 'node:path';
import { readDoc } from './files.js';

const KINDS = ['decisions', 'incidents', 'analysis'];

export function resolveRecords(config) {
  if (!config.recordsPath) return { available: false, reason: 'records_path 없음' };
  let ok = false;
  try {
    ok = fs.statSync(config.recordsPath).isDirectory();
  } catch {
    ok = false;
  }
  if (!ok) return { available: false, reason: `records_path 없음 (${config.recordsPath})` };
  return { available: true, dir: config.recordsPath };
}

export function readRecord(dir, id) {
  const base = path.resolve(dir);
  const file = path.resolve(base, `${id}.md`);
  if (!file.startsWith(base + path.sep)) return null;
  try {
    if (!fs.statSync(file).isFile()) return null;
  } catch {
    return null;
  }
  return readDoc(base, path.relative(base, file).split(path.sep).join('/'));
}

function names(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

// project가 '.'이면 프로젝트 폴더 없이 레포 루트에 둔 기록이다.
export function listRecordIds(dir, project) {
  const projects = project
    ? [project]
    : ['.', ...names(dir).filter((e) => e.isDirectory()).map((e) => e.name)];
  const ids = [];
  for (const p of projects) {
    if (p.startsWith('_') || p === '.git' || p === 'node_modules') continue;
    for (const kind of KINDS) {
      for (const e of names(path.join(dir, p, kind))) {
        if (!e.isFile() || !e.name.endsWith('.md') || e.name.startsWith('_')) continue;
        ids.push(path.posix.join(p, kind, e.name.slice(0, -3)));
      }
    }
  }
  return ids.sort();
}
