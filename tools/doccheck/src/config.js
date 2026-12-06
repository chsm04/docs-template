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
  const list = strList(raw, 'generated', []);
  for (const g of list) {
    if (!g.startsWith('docs/generated/')) {
      throw new ConfigError(`doccheck.yaml: generated의 ${g}는 docs/generated/로 시작해야 해요`);
    }
  }
  return list;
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
  const rp = env?.DOCCHECK_RECORDS_PATH || optStr(raw, 'records_path');
  return {
    mode,
    scan: strList(raw, 'scan', ['docs/**']),
    ignore: strList(raw, 'ignore', []),
    allow: strList(raw, 'allow', DEFAULT_ALLOW),
    generated: generatedList(raw),
    recordsPath: rp ? path.resolve(root, rp) : null,
    recordsProject: optStr(raw, 'records_project'),
    recordsUrl: optStr(raw, 'records_url'),
  };
}
