#!/usr/bin/env node
import path from 'node:path';
import { ConfigError } from './config.js';
import { run } from './run.js';
import { format, exitCode } from './report.js';

function parseArgs(argv) {
  let root = '.';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') {
      if (i + 1 >= argv.length) throw new ConfigError('--root 값이 없어요');
      root = argv[++i];
    } else if (argv[i].startsWith('--root=')) {
      root = argv[i].slice('--root='.length);
    } else {
      throw new ConfigError(`알 수 없는 인자예요: ${argv[i]}`);
    }
  }
  return path.resolve(root);
}

try {
  const results = run(parseArgs(process.argv.slice(2)));
  console.log(format(results));
  process.exitCode = exitCode(results);
} catch (e) {
  if (e instanceof ConfigError) {
    console.error(`doccheck: 설정 오류: ${e.message}`);
    process.exitCode = 2;
  } else {
    throw e;
  }
}
