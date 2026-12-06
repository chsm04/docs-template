import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import picomatch from 'picomatch';
import Ajv from 'ajv';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../schema/canonical.schema.json');
let validator;
function getValidator() {
  if (!validator) validator = new Ajv({ allErrors: true }).compile(JSON.parse(fs.readFileSync(schemaPath, 'utf8')));
  return validator;
}

const fail = (check, file, message) => ({ level: 'fail', check, file, message });

export function checkAllow(ctx) {
  const ok = picomatch(ctx.config.allow, { dot: true });
  return ctx.files
    .filter((f) => !ok(f))
    .map((f) => fail('allow', f, '허용 경로 밖의 문서예요'));
}

export function checkDateName(ctx) {
  return ctx.files
    .filter((f) => /\d{4}-\d{2}-\d{2}/.test(path.posix.basename(f)))
    .map((f) => fail('date-name', f, '파일 이름에 날짜를 넣지 말아요'));
}

export function checkSchema(ctx) {
  const out = [];
  for (const [file, doc] of ctx.docs) {
    if (!doc.hasFrontmatter) {
      out.push(fail('schema', file, '앞머리가 없어요'));
    } else if (doc.parseError) {
      out.push(fail('schema', file, `앞머리 YAML을 읽을 수 없어요: ${doc.parseError}`));
    } else {
      const v = getValidator();
      if (!v(doc.data)) {
        const detail = v.errors
          .map((e) => `${e.instancePath || '(최상위)'} ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`)
          .join('; ');
        out.push(fail('schema', file, `앞머리가 스키마에 맞지 않아요: ${detail}`));
      }
    }
  }
  return out;
}

export function checkTopicDup(ctx) {
  const byTopic = new Map();
  for (const [file, doc] of ctx.docs) {
    const t = doc.data?.topic;
    if (typeof t !== 'string') continue;
    if (!byTopic.has(t)) byTopic.set(t, []);
    byTopic.get(t).push(file);
  }
  const out = [];
  for (const [t, files] of byTopic) {
    if (files.length < 2) continue;
    for (const f of files) {
      out.push(fail('topic-dup', f, `topic '${t}'이 다른 문서와 겹쳐요: ${files.filter((x) => x !== f).join(', ')}`));
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}
