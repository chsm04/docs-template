import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveRecords, readRecord, listRecordIds } from '../records.js';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../schema/canonical.schema.json');
const SOURCE_ID = new RegExp(JSON.parse(fs.readFileSync(schemaPath, 'utf8')).properties.sources.items.pattern);

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

const skip = (check, message) => [{ level: 'skip', check, message }];

function citedIds(ctx) {
  const out = [];
  for (const [file, doc] of ctx.docs) {
    const s = doc.data && Array.isArray(doc.data.sources) ? doc.data.sources : [];
    for (const id of s) if (typeof id === 'string' && SOURCE_ID.test(id)) out.push({ file, id });
  }
  return out;
}

const isRootLayout = (project) => path.posix.resolve('/', project) === '/';

export function checkSources(ctx) {
  const results = [];
  const fail = (file, message) => results.push({ level: 'fail', check: 'sources', file, message });
  // 프로젝트 폴더 배치에서 프로젝트를 빠뜨린 id는 records가 없는 CI에서도 잡는다.
  const project = ctx.config.recordsProject;
  const needsProject = Boolean(project) && !isRootLayout(project);
  const cited = citedIds(ctx).filter(({ file, id }) => {
    if (!needsProject || id.split('/').length > 2) return true;
    fail(file, `기록 id에 프로젝트 이름이 없어요. ${path.posix.join(project, id)}처럼 적어요: ${id}`);
    return false;
  });
  const rec = resolveRecords(ctx.config);
  if (!rec.available) return [...results, ...skip('sources', rec.reason)];
  for (const { file, id } of cited) {
    const r = readRecord(rec.dir, id);
    if (!r) fail(file, `인용한 기록이 없어요: ${id}`);
    else if (!r.hasFrontmatter) fail(file, `인용한 기록에 앞머리가 없어요: ${id}`);
    else if (!r.data) fail(file, `인용한 기록의 앞머리를 읽을 수 없어요: ${id}`);
    else if (r.data.status !== 'accepted') {
      const shown = r.data.status === undefined || r.data.status === null ? 'status 없음' : `${r.data.status} 상태`;
      fail(file, `인용한 기록이 ${shown}예요. accepted인 기록만 인용할 수 있어요: ${id}`);
    }
  }
  return results;
}

export function checkUncited(ctx) {
  const rec = resolveRecords(ctx.config);
  if (!rec.available) return skip('uncited', rec.reason);
  const project = ctx.config.recordsProject;
  if (!project) return skip('uncited', 'records_project 없음');
  if (!isDir(path.join(rec.dir, project))) return skip('uncited', `records_project 없음 (${project})`);
  const ids = listRecordIds(rec.dir, project);
  if (!ids.length) return skip('uncited', `records_project에 기록이 없음 (${project})`);
  const cited = new Set(citedIds(ctx).map((c) => c.id));
  const results = [];
  for (const id of ids) {
    if (!/(^|\/)decisions\/[^/]+$/.test(id) || cited.has(id)) continue;
    const r = readRecord(rec.dir, id);
    if (r?.data?.status !== 'accepted') continue;
    results.push({ level: 'warn', check: 'uncited', file: id, message: '어느 정본도 인용하지 않는 확정 결정이에요' });
  }
  return results;
}
