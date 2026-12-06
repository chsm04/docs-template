import { resolveRecords, readRecord, listRecordIds } from '../records.js';

// canonical.schema.json 의 sources 항목 pattern 과 같아야 한다(중복 정의).
const SOURCE_ID = /^[a-z0-9][a-z0-9_-]*\/(decisions|incidents|analysis)\/[a-z0-9][^/]*$/;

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
    if (!r) fail(file, `인용한 기록 없음: ${id}`);
    else if (!r.hasFrontmatter) fail(file, `인용한 기록에 앞머리 없음: ${id}`);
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
  const cited = new Set(citedIds(ctx).map((c) => c.id));
  const results = [];
  for (const id of listRecordIds(rec.dir, project)) {
    if (!id.includes('/decisions/') || cited.has(id)) continue;
    const r = readRecord(rec.dir, id);
    if (r?.data?.status !== 'accepted') continue;
    results.push({ level: 'warn', check: 'uncited', file: id, message: '어느 문서도 인용하지 않은 결정이에요' });
  }
  return results;
}
