import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv } from '../deps.js';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../schema/record.schema.json');
let validate;
function getValidate() {
  validate ??= new Ajv({ allErrors: true }).compile(JSON.parse(fs.readFileSync(schemaPath, 'utf8')));
  return validate;
}

const idOf = (file) => file.replace(/\.md$/, '');

export function checkRecordSchema(ctx) {
  const v = getValidate();
  const results = [];
  for (const [file, doc] of ctx.docs) {
    const fail = (message) => results.push({ level: 'fail', check: 'record-schema', file, message });
    if (!doc.hasFrontmatter) fail('앞머리가 없어요');
    else if (doc.parseError) fail(`앞머리를 읽을 수 없어요: ${doc.parseError}`);
    else if (!v(doc.data)) {
      const msgs = v.errors.map((e) => `${e.instancePath || '(최상위)'} ${e.message}`);
      fail(`앞머리가 스키마에 맞지 않아요: ${msgs.join('; ')}`);
    }
  }
  return results;
}

export function checkSupersede(ctx) {
  const recs = new Map();
  for (const [file, doc] of ctx.docs) {
    if (doc.data && typeof doc.data === 'object') recs.set(idOf(file), { file, data: doc.data });
  }
  const results = [];
  const bad = (id, message) => results.push({ level: 'fail', check: 'supersede', file: recs.get(id).file, message });
  for (const [id, { data }] of recs) {
    const by = typeof data.superseded_by === 'string' ? data.superseded_by : null;
    const list = Array.isArray(data.supersedes) ? data.supersedes.filter((s) => typeof s === 'string') : [];
    if (by === id) bad(id, '자기 자신을 대체할 수 없어요');
    else if (by) {
      const t = recs.get(by);
      if (!t) bad(id, `superseded_by가 가리키는 기록이 없어요: ${by}`);
      else if (!Array.isArray(t.data.supersedes) || !t.data.supersedes.includes(id)) {
        bad(id, `${by}의 supersedes에 이 기록이 없어요`);
      }
    }
    if (data.status === 'superseded' && !by) bad(id, 'status가 superseded인데 superseded_by가 비었어요');
    if (data.status !== 'superseded' && by) bad(id, `superseded_by가 있는데 status가 ${data.status}예요`);
    for (const s of list) {
      if (s === id) bad(id, 'supersedes에 자기 자신이 있어요');
      else if (!recs.has(s)) bad(id, `supersedes가 가리키는 기록이 없어요: ${s}`);
      else if (recs.get(s).data.superseded_by !== id) bad(id, `${s}의 superseded_by가 이 기록이 아니에요`);
    }
    // 순환: 한 칸씩 따라가되 이미 본 기록이면 멈춘다
    const seen = new Set([id]);
    let cur = by;
    while (cur && cur !== id && recs.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      const n = recs.get(cur).data.superseded_by;
      cur = typeof n === 'string' ? n : null;
    }
    if (by && by !== id && cur === id) bad(id, '대체 관계가 순환해요');
  }
  return results;
}
