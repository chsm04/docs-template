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

export function checkSources(ctx) {
  const rec = resolveRecords(ctx.config);
  if (!rec.available) return skip('sources', rec.reason);
  const results = [];
  const fail = (file, message) => results.push({ level: 'fail', check: 'sources', file, message });
  for (const { file, id } of citedIds(ctx)) {
    const r = readRecord(rec.dir, id);
    if (!r) fail(file, `인용한 기록이 없어요: ${id}`);
    else if (!r.hasFrontmatter) fail(file, `인용한 기록에 앞머리가 없어요: ${id}`);
    else if (!r.data) fail(file, `인용한 기록의 앞머리를 읽을 수 없어요: ${id}`);
    else if (['proposed', 'superseded', 'retired'].includes(r.data.status)) {
      fail(file, `인용한 기록이 ${r.data.status} 상태예요: ${id}`);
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
  const cited = new Set(citedIds(ctx).map((c) => c.id));
  const results = [];
  for (const id of listRecordIds(rec.dir, project)) {
    if (!id.includes('/decisions/') || cited.has(id)) continue;
    const r = readRecord(rec.dir, id);
    const status = r?.data?.status;
    if (['proposed', 'superseded', 'retired'].includes(status)) continue;
    if (status !== 'accepted') {
      const shown = status === undefined || status === null ? 'status 없음' : `status가 ${status}`;
      results.push({ level: 'fail', check: 'uncited', file: id, message: `결정 상태를 알 수 없어요 (${shown}). proposed, accepted, superseded, retired 중 하나로 고쳐요` });
      continue;
    }
    results.push({ level: 'warn', check: 'uncited', file: id, message: '어느 정본도 인용하지 않는 확정 결정이에요' });
  }
  return results;
}
