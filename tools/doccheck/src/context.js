import { loadConfig } from './config.js';
import { listFiles, readDoc } from './files.js';

const RECORD_PATTERNS = ['*/decisions/*.md', '*/incidents/*.md', '*/analysis/*.md'];

export function buildCtx(root, env = process.env) {
  const config = loadConfig(root, env);
  const patterns = config.mode === 'records' ? RECORD_PATTERNS : config.scan;
  const files = listFiles(root, patterns, config.ignore);
  const docs = new Map();
  for (const f of files) if (f.endsWith('.md')) docs.set(f, readDoc(root, f));
  return { root, config, files, docs };
}
