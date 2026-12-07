// 외부 의존성은 여기서만 읽는다.
//
// 적용 레포에서는 pre-commit의 `repo: local`, `language: node` 훅이 additional_dependencies를
// 훅 환경에 설치하고 그 폴더를 NODE_PATH로 준다. ESM `import`는 NODE_PATH를 보지 않으므로
// CommonJS `require`로 읽는다. 찾는 기준을 그 폴더로 잡아, 적용 레포의 node_modules에 있는
// 다른 버전(예: eslint가 끌어온 ajv 6)을 집지 않게 한다.
// pre-commit 밖(이 템플릿의 npm test)에서는 이 파일 기준으로 찾는다.
import { createRequire } from 'node:module';
import path from 'node:path';

const hookDeps = process.env.NODE_VIRTUAL_ENV ? process.env.NODE_PATH?.split(path.delimiter)[0] : '';
const require = createRequire(hookDeps ? path.join(hookDeps, 'doccheck-deps.js') : import.meta.url);

export const Ajv = require('ajv');
export const picomatch = require('picomatch');
export const { parse } = require('yaml');
