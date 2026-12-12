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

// record_citations가 disabled면 sources와 uncited는 records를 열지 않는다.
// records_path나 DOCCHECK_RECORDS_PATH가 남아 있어도 결과가 그 경로에 따라 달라지지 않게 한다.
const disabled = (ctx) => ctx.config.recordCitations === 'disabled';

// 빈 목록과 빈 값도 실패다. sources 키가 아예 없다는 한 가지 규칙이어야
// 앞머리만 보고 이 레포가 기록을 인용하지 않는다는 것을 알 수 있다.
function sourcesKeyPresent(ctx) {
  const results = [];
  for (const [file, doc] of ctx.docs) {
    if (!doc.data || !Object.hasOwn(doc.data, 'sources')) continue;
    results.push({
      level: 'fail',
      check: 'sources',
      file,
      message: 'record_citations가 disabled라 앞머리에 sources를 둘 수 없어요. 빈 목록이어도 sources 키를 지워요',
    });
  }
  return results;
}

export function checkSources(ctx) {
  if (disabled(ctx)) return sourcesKeyPresent(ctx);
  const rec = resolveRecords(ctx.config);
  if (!rec.available) return skip('sources', rec.reason);
  const results = [];
  const fail = (file, message) => results.push({ level: 'fail', check: 'sources', file, message });
  for (const { file, id } of citedIds(ctx)) {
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
  // 조용히 빼지 않고 건너뜀 줄을 남긴다. records가 필요한 검사를 건너뛸 때는 늘 이유를 보인다.
  if (disabled(ctx)) return skip('uncited', 'record_citations가 disabled라 records를 읽지 않아요');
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
    if (r?.data?.status !== 'accepted') continue;
    results.push({ level: 'warn', check: 'uncited', file: id, message: '어느 정본도 인용하지 않는 확정 결정이에요' });
  }
  return results;
}
