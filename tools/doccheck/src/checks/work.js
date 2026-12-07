import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import picomatch from 'picomatch';
import Ajv from 'ajv';
import { listFiles, readDoc } from '../files.js';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../schema/canonical.schema.json');
let validator;
function getValidator() {
  if (!validator) validator = new Ajv({ allErrors: true }).compile(JSON.parse(fs.readFileSync(schemaPath, 'utf8')));
  return validator;
}

// 접두 매칭이 `…/records`로 `…/records-ui`를 잡지 않도록 뒤에 경계를 요구한다.
function hasUrl(body, url) {
  const u = url.replace(/\/+$/, '');
  let i = body.indexOf(u);
  while (i !== -1) {
    const next = body[i + u.length];
    if (next === undefined || !/[A-Za-z0-9_-]/.test(next)) return true;
    i = body.indexOf(u, i + 1);
  }
  return false;
}

const fail = (check, file, message) => ({ level: 'fail', check, file, message });

export function checkAllow(ctx) {
  const ok = picomatch(ctx.config.allow, { dot: true });
  return [...ctx.files, ...ctx.generatedFiles]
    .sort()
    .filter((f) => !ok(f))
    .map((f) => fail('allow', f, '허용 경로 밖의 문서예요. 허용 경로로 옮기거나 doccheck.yaml의 allow에 추가해요'));
}

export function checkDateName(ctx) {
  return ctx.files
    .filter((f) => /\d{4}-\d{2}-\d{2}/.test(path.posix.basename(f)))
    .map((f) => fail('date-name', f, '파일 이름에 날짜가 있어요. 날짜 없는 이름으로 바꾸고 문서를 직접 고쳐요'));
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

export function checkRecordsLink(ctx) {
  const { root, config } = ctx;
  const targets = new Set(ctx.docs.keys());
  for (const f of listFiles(root, ['AGENTS.md', '**/README.md'], config.ignore)) {
    if (!f.startsWith('docs/generated/')) targets.add(f);
  }
  const out = [];
  for (const file of [...targets].sort()) {
    const body = ctx.docs.get(file)?.body ?? readDoc(root, file).body;
    if (config.recordsUrl && hasUrl(body, config.recordsUrl)) {
      out.push(fail('records-link', file, '본문에 records 주소가 있어요'));
    } else if (/\brecords:/.test(body)) {
      out.push(fail('records-link', file, '본문에 records: 표기가 있어요'));
    }
  }
  return out;
}

export function checkGenerated(ctx) {
  const globs = ctx.config.generated;
  const out = [];
  const declared = globs.length ? picomatch(globs, { dot: true }) : () => false;
  for (const f of ctx.generatedFiles) {
    if (f.slice('docs/generated/'.length).split('/').some((m) => m.startsWith('_'))) {
      out.push(fail('generated', f, '생성물 이름은 _로 시작할 수 없어요. 생성기의 출력 이름을 바꿔요'));
    } else if (!declared(f)) {
      out.push(fail('generated', f, '선언하지 않은 생성물이에요. doccheck.yaml의 generated에 이 경로를 선언하거나, 생성물이 아니면 지워요'));
    }
  }
  for (const g of globs) {
    if (!ctx.generatedFiles.some((f) => picomatch.isMatch(f, g, { dot: true }))) {
      out.push(fail('generated', undefined, `generated에 선언한 ${g}에 맞는 파일이 없어요. 생성 명령을 돌려 파일을 만들고 커밋해요. 폴더라면 끝에 /**를 붙여요`));
    }
  }
  return out;
}
