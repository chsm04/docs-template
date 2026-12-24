import { loadConfig } from './config.js';
import { listFiles, listGenerated, readDoc } from './files.js';

const GENERATED_DIR = 'docs/generated/';
// 프로젝트 폴더 아래(`acme/decisions/`)와 레포 루트(`decisions/`) 배치를 모두 받는다.
const RECORD_PATTERNS = ['decisions', 'incidents', 'analysis'].flatMap((k) => [`${k}/*.md`, `*/${k}/*.md`]);

export function buildCtx(root, env = process.env) {
  const config = loadConfig(root, env);
  const patterns = config.mode === 'records' ? RECORD_PATTERNS : config.scan;
  const listed = listFiles(root, patterns, config.ignore);
  // docs/generated/ 아래는 정본이 아니다. allow와 generated 검사만 받는다.
  const isGen = (f) => config.mode === 'work' && f.startsWith(GENERATED_DIR);
  const files = listed.filter((f) => !isGen(f));
  // 생성물은 scan·ignore와 무관하게 docs/generated/ 아래 전부를 모은다.
  const generatedFiles = config.mode === 'work' ? listGenerated(root, GENERATED_DIR) : [];
  const docs = new Map();
  for (const f of files) if (f.endsWith('.md')) docs.set(f, readDoc(root, f));
  return { root, config, files, generatedFiles, docs };
}
