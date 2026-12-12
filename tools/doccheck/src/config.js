import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

const DEFAULT_ALLOW = [
  'docs/definition.md',
  'docs/roadmap.md',
  'docs/architecture.md',
  'docs/specs/*.md',
  'docs/rules/*.md',
  'docs/upstream/*.md',
  'docs/generated/**',
];

function strList(raw, key, fallback) {
  if (raw[key] === undefined || raw[key] === null) return [...fallback];
  if (!Array.isArray(raw[key]) || !raw[key].every((v) => typeof v === 'string')) {
    throw new ConfigError(`doccheck.yaml: ${key}는 문자열 목록이어야 해요`);
  }
  return [...raw[key]];
}

function optStr(raw, key) {
  if (raw[key] === undefined || raw[key] === null) return null;
  if (typeof raw[key] !== 'string') {
    throw new ConfigError(`doccheck.yaml: ${key}는 문자열이어야 해요`);
  }
  return raw[key];
}

function generatedList(raw) {
  const list = [...new Set(strList(raw, 'generated', []))];
  for (const g of list) {
    if (!g.startsWith('docs/generated/') || g === 'docs/generated/') {
      throw new ConfigError(`doccheck.yaml: generated의 ${g}는 docs/generated/ 아래 파일이나 폴더(/**)를 가리켜야 해요`);
    }
    const parts = g.split('/');
    if (parts.includes('..')) {
      throw new ConfigError(`doccheck.yaml: generated의 ${g}에는 .. 를 쓸 수 없어요. docs/generated/ 아래 경로만 써요`);
    }
    if (parts.some((m) => m.startsWith('_'))) {
      throw new ConfigError(`doccheck.yaml: generated의 ${g}에는 _로 시작하는 이름을 쓸 수 없어요. 생성기의 출력 이름을 바꿔요`);
    }
  }
  return list;
}

const RECORD_CITATIONS = ['optional', 'disabled'];

// record_citations는 정본이 앞머리 sources로 records 기록을 인용하는 방식을 정한다.
// optional(기본)은 지금까지의 동작이다. sources는 없어도 되고, 있으면 records와 대조한다.
// disabled는 기록을 인용하지 않는 작업 레포가 고르는 값이다. sources 키가 있으면 실패하고 records는 읽지 않는다.
function recordCitations(raw, mode) {
  const has = Object.hasOwn(raw, 'record_citations');
  // records 모드에는 인용하는 정본이 없다. 키가 있으면 값과 상관없이 잘못 둔 설정이다.
  if (mode === 'records') {
    if (has) throw new ConfigError('doccheck.yaml: record_citations는 work 모드에서만 써요. records 모드에서는 지워요');
    return 'optional';
  }
  if (!has) return 'optional';
  // 빈 값(null), 대소문자가 다른 값, 불리언도 기본값으로 넘기지 않고 멈춘다.
  // 조용히 optional로 돌아가면 끈 줄 알았던 인용이 records 대조 없이 통과한다.
  const v = raw.record_citations;
  if (!RECORD_CITATIONS.includes(v)) {
    throw new ConfigError(`doccheck.yaml: record_citations는 optional 또는 disabled여야 해요 (받은 값 ${JSON.stringify(v)})`);
  }
  return v;
}

export function loadConfig(root, env = process.env) {
  const file = path.join(root, 'doccheck.yaml');
  let raw = {};
  if (fs.existsSync(file)) {
    try {
      raw = parse(fs.readFileSync(file, 'utf8'), { schema: 'core' }) ?? {};
    } catch (e) {
      throw new ConfigError(`doccheck.yaml을 읽을 수 없어요: ${e.message}`);
    }
    if (typeof raw !== 'object' || Array.isArray(raw)) {
      throw new ConfigError('doccheck.yaml: 최상위는 키-값 목록이어야 해요');
    }
  }
  const mode = raw.mode ?? 'work';
  if (mode !== 'work' && mode !== 'records') {
    throw new ConfigError(`doccheck.yaml: mode는 work 또는 records여야 해요 (받은 값: ${mode})`);
  }
  const generated = generatedList(raw);
  if (mode === 'records' && generated.length) {
    throw new ConfigError('doccheck.yaml: generated는 work 모드에서만 써요. records 모드에서는 지워요');
  }
  const rp = env?.DOCCHECK_RECORDS_PATH || optStr(raw, 'records_path');
  return {
    mode,
    scan: strList(raw, 'scan', ['docs/**']),
    ignore: strList(raw, 'ignore', []),
    allow: strList(raw, 'allow', DEFAULT_ALLOW),
    generated,
    recordCitations: recordCitations(raw, mode),
    recordsPath: rp ? path.resolve(root, rp) : null,
    recordsProject: optStr(raw, 'records_project'),
    recordsUrl: optStr(raw, 'records_url'),
  };
}
