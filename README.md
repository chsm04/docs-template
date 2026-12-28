# docs-template

정본 문서는 작업 레포에, 시점이 박힌 기록은 records 레포에 나눠 두고, 그 규칙을 검사로 강제하는 템플릿이다.

- 정본(지금 맞는 것)은 작업 레포에 두고 코드와 같은 PR에서 고친다.
- 기록(그때의 결정·사건·분석)은 records 레포에 두고 확정 당시의 본문을 보존한다.
- 규칙은 `doccheck`, lychee, markdownlint-cli2를 pre-commit과 CI에서 같은 명령으로 돌려 강제한다.

## 구조

작업 레포의 정본과 안내:

| 파일 | 내용 |
|---|---|
| `AGENTS.md` | 입구: 무엇이 어디 있는지, 문서 색인, 리뷰 기준 |
| `<구성요소>/README.md` | 무엇인지, 빌드·시험·배포 명령 |
| `docs/definition.md` | 사용자와 문제, 제품 경계, 원칙 |
| `docs/prd.md` | 사용 흐름, 보장 동작, 완료와 성공 기준 |
| `docs/features.md` | 기능별 인수 조건, 실패와 복구 |
| `docs/domain.md` | 용어, 상태와 수명, 불변식과 반례 |
| `docs/roadmap.md` | Now / Next / Later |
| `docs/architecture.md` | 구성요소 지도, 데이터 흐름, 배포 위치 |
| `docs/specs/<영역>.md` | 지켜야 하는 계약 |
| `docs/rules/*.md` | 작업 규칙 |
| `docs/upstream/*.md` | 원본 포크의 고정 버전과 패치 이유 |

records 레포 폴더 4개:

| 폴더 | 내용 |
|---|---|
| `decisions/` | 결정 원문과 선택 이유, 적용 범위, 결과, 재검토 조건, 대체 관계 |
| `incidents/` | 사건 보고 |
| `analysis/` | 조사·분석 보고서 |
| `archive/` | 정본에서 빠진 옛 문서 |

정본이 아닌 자리가 하나 더 있다. `docs/generated/`는 코드에서 기계로 뽑은 생성물을 커밋하는 곳이다. 손으로 고치지 않고 앞머리를 두지 않는다. 아래 "생성 문서 걸기"를 본다.

[결정 양식](records-repo/_project/decisions/_template.md)에는 다른 방법과 비교해 왜 이 방법을 택했는지 쓴다. 재검토할 조건이 구체적이면 함께 적는다. [결정 기록 작성 예시](records-repo/README.md#결정-기록)를 참고한다.

새 결정을 채택한 뒤에 [기존 결정 대체 절차](records-repo/README.md#기존-결정-대체)에 따라 두 기록을 연결하고 정본의 인용을 확인한다.

폴더 4개를 두는 자리는 레포가 담는 프로젝트 수로 정한다. 프로젝트는 하나의 제품이나 개발 목적이고, 작업 레포가 여럿이어도 프로젝트는 하나일 수 있다. 작업 레포마다 폴더를 나누지 않는다.

| records 레포 | 배치 | 기록 id |
|---|---|---|
| 프로젝트 하나만 담는다 | 레포 루트에 `decisions/` 등을 바로 둔다 | `decisions/2026-01-01-a` |
| 프로젝트 여럿을 담는다 | 프로젝트마다 폴더를 두고 그 아래에 둔다 | `myproject/decisions/2026-01-01-a` |

## 적용 방법

새 프로젝트에 적용한다. 이 레포 루트의 `README.md`는 구성요소 README의 틀이라 복사 대상이 아니다.

```bash
cp -R path/to/docs-template/work-repo/. .
pre-commit install
```

주의: `cp -R`은 대상에 이미 있는 `README.md`, `AGENTS.md`, `.github/workflows/docs.yml`을 덮어쓴다. 기존 프로젝트라면 먼저 백업하거나 파일을 하나씩 골라 복사한다.

제품 정본 여섯 파일은 합성 예시다. 프로젝트의 실제 내용으로 바꾸고 AGENTS.md 색인의 직접 링크와 필수 절을 유지한다. 로컬 `product-docs` 훅은 Python 3으로 파일·링크와 필수 절의 누락, 중복, 빈 내용 및 미정 표시를 검사한다. 코드와 주석만 있는 절은 빈 내용이다. 문서 내용의 타당성은 별도 리뷰한다. 기존 프로젝트에는 파일을 덮어쓰지 말고 기존 자료를 보존하면서 필요한 내용과 훅·명시적 allow를 수동으로 합친다.

`doccheck` 훅은 `.pre-commit-config.yaml`이 이 레포를 태그(`rev`)로 고정해 원격으로 받는다. 이 레포는 공개 레포라 로컬과 CI 모두 토큰이나 비밀값이 필요 없다.

프로젝트 여럿을 담는 records 레포에 적용한다. `T`와 `name`(프로젝트 이름)을 채워 레포 루트에서 통째로 붙여 넣는다. 프로젝트 이름 폴더, `_project`, 템플릿이 넣을 파일 중 하나라도 이미 있으면 아무것도 바꾸지 않고 종료 1로 멈추고, 복사·이름 바꾸기·`pre-commit install`도 하지 않는다.

```bash
T=path/to/docs-template/records-repo
name=myproject
(
  set -eu
  [ -d "$T/_project" ] || { echo "틀이 없어요: $T. 아무것도 바꾸지 않았어요" >&2; exit 1; }
  for f in "$name" _project $(cd "$T" && find . -type f ! -path './_project/*'); do
    if [ -e "$f" ]; then echo "이미 있어요: $f. 아무것도 바꾸지 않았어요" >&2; exit 1; fi
  done
  cp -R "$T/." .
  mv _project "$name"
  pre-commit install
)
```

프로젝트 하나만 담는 records 레포는 빈 레포에서 `_project/`의 내용을 루트로 올린다.

```bash
T=path/to/docs-template/records-repo
(
  set -eu
  [ -d "$T/_project" ] || { echo "틀이 없어요: $T. 아무것도 바꾸지 않았어요" >&2; exit 1; }
  for f in $(cd "$T" && ls -A) $(cd "$T/_project" && ls -A); do
    if [ -e "$f" ]; then echo "이미 있어요: $f. 아무것도 바꾸지 않았어요" >&2; exit 1; fi
  done
  cp -R "$T/." .
  mv _project/* .
  rm -f _project/.DS_Store
  rmdir _project
  rm INDEX.md
  pre-commit install
)
```

작업 레포에서 records 검사까지 로컬에서 돌리려면 `DOCCHECK_RECORDS_PATH`에 records 레포 경로를 준다. `doccheck.yaml`의 `records_path`와 같고, 환경 변수가 먼저다.

```bash
DOCCHECK_RECORDS_PATH=../records pre-commit run --all-files
```

`doccheck.yaml`에서 `records_project`(records 안의 이 프로젝트 폴더 이름, 루트 배치면 `.`)와 `records_url`(본문 링크 검사용 records 주소)도 채운다.

## 설정 (`doccheck.yaml`)

| 키 | 뜻 | 기본값 |
|---|---|---|
| `mode` | `work` 또는 `records` | `work` |
| `scan` | 검사 범위 glob | `docs/**` |
| `ignore` | 검사에서 뺄 glob | 없음 |
| `allow` | 허용 경로 glob | 제품 정본 6종, `docs/specs/*.md`, `docs/rules/*.md`, `docs/upstream/*.md`, `docs/generated/**` |
| `records_path` | records 로컬 경로 | 없음 |
| `records_project` | records 안의 프로젝트 폴더 이름. 기록을 레포 루트에 바로 두었으면 `.` | 없음 |
| `records_url` | records 원격 주소 | 없음 |
| `generated` | `docs/generated/` 아래 생성물 경로 glob 목록. 폴더는 `docs/generated/api/**`처럼 `/**`를 붙인다. `_`로 시작하는 조각, `..` 조각, `docs/generated/` 자체는 설정 오류다. 같은 경로를 두 번 적어도 한 번만 센다. `mode: records`에서 항목이 있으면 설정 오류다 | 없음 |

이름이 `_`로 시작하는 파일은 틀이라 `doccheck`의 모든 검사에서 빠진다. lychee와 markdownlint-cli2는 틀도 검사한다. 단 `docs/generated/` 아래는 예외다. 생성물 수집은 `scan`·`ignore`와 무관하게 `docs/generated/` 전체를 보고, 거기서 `_`로 시작하는 이름은 실패다. 생성물 이름은 `_`로 시작하지 않게 짓는다.

## 검사 목록

`doccheck` 검사:

| 검사 id | 무엇을 잡나 | 결과 | records 필요 |
|---|---|---|---|
| `allow` | 허용 경로 밖의 문서 | 실패 | 아니오 |
| `date-name` | `docs/` 안 파일 이름의 `YYYY-MM-DD` | 실패 | 아니오 |
| `schema` | 정본 앞머리 없음 또는 스키마 위반 | 실패 | 아니오 |
| `topic-dup` | 같은 `topic`이 둘 이상 | 실패 | 아니오 |
| `records-link` | 본문의 records 주소나 `records:` 표기 | 실패 | 아니오 |
| `generated` | `docs/generated/` 아래 `generated`에 선언 안 한 파일, 선언했는데 없는 생성물, `_`로 시작하는 이름. 없다는 메시지는 폴더면 `/**`를 붙이라고 안내한다 | 실패 | 아니오 |
| `sources` | `sources` 기록이 없음, 앞머리 없음, `proposed`·`superseded`·`retired` | 실패 | 예 |
| `uncited` | `accepted` 결정인데 어느 정본에도 인용 안 됨 | 경고 | 예 |
| `record-schema` | 기록 앞머리 스키마 위반 (records 레포) | 실패 | records 레포 자체 |
| `supersede` | `superseded_by` 대상 없음, 또는 양쪽 불일치 (records 레포) | 실패 | records 레포 자체 |

`doccheck`는 기록의 앞머리 형식과 대체 관계를 검사한다. 본문에 선택 이유가 드러나는지, 재검토 조건이 타당한지는 검토자가 확인한다.

records가 필요한 검사는 `records_path`가 없으면 건너뛰고 `건너뜀 [<id>]: <이유>` 줄을 출력한다. 조용히 넘어가지 않는다.

doccheck가 아닌 훅:

| 훅 | 무엇을 잡나 |
|---|---|
| lychee | 깨진 링크와 경로 (`--offline`). 생성물의 링크도 검사한다. 깨지면 손으로 고치지 않고 생성기 설정으로 고친다 |
| markdownlint-cli2 | 마크다운 형식 위반. `docs/generated/**`는 제외한다 |

작업 레포에서 두 훅은 같은 `files` 정규식 `'^(AGENTS\.md|(.+/)?README\.md|docs/.+)$'`에 맞는 파일만 받는다. 루트 `AGENTS.md`, 어느 깊이든 `README.md`, `docs/` 아래다. 훅의 기본 범위는 lychee가 모든 텍스트 파일, markdownlint-cli2가 모든 마크다운 파일이라 코드 안 시험용 문서·문자열까지 잡았다. 훅의 `files`는 [pre-commit 설정](https://pre-commit.com/#config-files)에서 기본 범위를 덮어쓰는 키이고, [`types`와 함께 걸러진다](https://pre-commit.com/#filtering-files-with-types).

두 훅은 pre-commit이 넘기는 git 추적 파일만 본다. 경로 패턴은 `doccheck`가 보는 자리(`scan` 기본값 `docs/**`, `records-link`가 보는 `AGENTS.md`와 `**/README.md`)를 따랐지만, 빼는 규칙은 도구마다 다르다.

| 도구 | 빼는 것 |
|---|---|
| `doccheck` | 이름이 `_`로 시작하는 경로 조각(`docs/generated/` 아래는 예외), `doccheck.yaml`의 `ignore`, git이 무시하는 파일 |
| lychee | 정규식 밖의 파일. `_`로 시작하는 경로(`docs/rules/_template.md`, `_fixtures/README.md` 등)도 검사하고 `doccheck.yaml`의 `ignore`는 따르지 않는다 |
| markdownlint-cli2 | lychee와 같고, `.markdownlint-cli2.yaml`의 `ignores`(`docs/generated/**`)를 더 뺀다 |

두 훅에서 더 뺄 곳(들여온 외부 코드의 `README.md` 등)은 각 훅에 `exclude`로 적는다. records 레포는 전부 문서라 범위를 좁히지 않는다.

## 생성 문서 걸기

코드에서 기계로 뽑을 수 있는 문서(모듈 의존 그래프, API 레퍼런스 등)는 손으로 쓰지 않고 `docs/generated/`에 커밋한다. 흐름은 다섯 단계다.

1. 원천: 코드, 설정, 스키마. 사람이 고치는 것은 여기뿐이다.
2. 생성 명령: 원천에서 문서를 뽑는다. 프로젝트의 `package.json` 같은 곳에 두고, 도구는 정확한 버전(`^` 범위 없이)과 잠금 파일로 고정한다.
3. 출력: `docs/generated/` 아래에 쓴다. 손으로 고치지 않는다.
4. 선언: `doccheck.yaml`의 `generated`에 파일을 적는다. `doccheck`가 선언 안 한 파일과 없는 생성물을 실패로 잡는다.
5. 검증 훅: 프로젝트가 `repo: local` pre-commit 훅으로 "다시 뽑아 비교"를 건다. `doccheck`는 생성 명령을 실행하지 않는다.

도구는 프로젝트가 고른다. 아래는 dependency-cruiser로 JS 모듈 의존 그래프를 뽑은 실측 예시일 뿐이다. 생성 명령은 출력 폴더를 인자로 받게 만든다. 훅이 같은 명령을 임시 폴더로 돌려 `docs/generated/`와 비교하기 때문이다.

`package.json`:

```json
{
  "scripts": {
    "docs:gen": "bash scripts/gen-docs.sh docs/generated"
  },
  "devDependencies": {
    "dependency-cruiser": "17.4.3"
  }
}
```

`scripts/gen-docs.sh`:

```bash
#!/usr/bin/env bash
# 사용: gen-docs.sh <출력 폴더>
set -euo pipefail
out="${1:?출력 폴더를 인자로 줘야 해요}"
mkdir -p "$out"
npx --no-install dependency-cruiser --no-config --include-only "^src" --output-type mermaid --output-to "$out/module-graph.mmd" src
```

`doccheck.yaml`:

```yaml
generated:
  - docs/generated/module-graph.mmd
```

`.pre-commit-config.yaml`:

```yaml
repos:
  - repo: local
    hooks:
      - id: docs-generated
        name: docs/generated 최신 여부
        entry: bash scripts/check-generated.sh
        language: system
        always_run: true
        pass_filenames: false
```

`scripts/check-generated.sh`:

```bash
#!/usr/bin/env bash
# 생성기를 임시 폴더에 돌려 docs/generated/와 비교한다. 작업 사본은 건드리지 않는다.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

if ! bash scripts/gen-docs.sh "$tmp"; then
  echo "생성 명령(bash scripts/gen-docs.sh <출력 폴더>)이 실패했어요." >&2
  exit 1
fi

# 차이, 새 파일(.gitignore 대상 포함), 사라진 파일을 모두 잡는다.
if ! diffout=$(LC_ALL=C diff -r "$tmp" docs/generated 2>&1); then
  echo "$diffout" >&2
  echo "docs/generated/가 원천과 맞지 않아요. 'npm run docs:gen'으로 다시 뽑고 'git add docs/generated'를 해요." >&2
  # 'Only in docs/generated' 줄의 파일은 생성기가 더 이상 만들지 않는 옛 출력이다.
  printf '%s\n' "$diffout" | sed -n 's#^Only in \(docs/generated[^:]*\): \(.*\)$#\1/\2#p' |
    while IFS= read -r old; do
      if git ls-files --error-unmatch -- "$old" >/dev/null 2>&1; then
        echo "생성기가 만들지 않는 파일이에요. 'git rm -r -- \"$old\"'를 해요." >&2
      else
        echo "생성기가 만들지 않는 파일이에요. 손으로 쓴 파일이면 docs/generated/ 밖으로 옮기고, 옛 출력이면 'rm -r -- \"$old\"'를 해요." >&2
      fi
    done
  exit 1
fi

# 작업 사본이 인덱스와 같은지 본다. 둘째 글자가 공백이 아닌 줄은
# 추적 안 됨(??), 무시됨(!!), 스테이징 안 된 변경이다.
pending=$(git status --porcelain --untracked-files=all --ignored -- docs/generated |
  awk 'substr($0, 2, 1) != " "')
if [ -n "$pending" ]; then
  echo "$pending" >&2
  echo "docs/generated/에 커밋에 안 들어가는 변경이 있어요. 'git add docs/generated'를 해요." >&2
  if printf '%s\n' "$pending" | grep -q '^!!'; then
    echo "'!!' 줄은 .gitignore에 걸린 파일이에요. 출력 이름을 바꾸거나 .gitignore 맨 끝에 '!docs/generated/**' 한 줄을 둬요." >&2
  fi
  exit 1
fi
```

CI에서는 `pre-commit run` 앞에 프로젝트가 생성 도구 설치 단계(예: `npm ci`)를 넣는다. 훅은 `language: system`이라 프로젝트 의존성을 설치하지 않고, 제공하는 CI도 설치하지 않는다. CI에서는 실측하지 않았다.

실측 환경은 macOS, node 22, pre-commit 4.5.1, dependency-cruiser 17.4.3이고 입력은 JS 모듈 5개다. 재현성은 두 가지로 쟀다. 같은 입력으로 `npm run docs:gen`을 3번 돌린 sha256이 같았고, 다른 경로에 clone해서 뽑은 sha256도 같았다. 시간은 5번씩 쟀을 때 생성 단독(`npm run docs:gen`)이 0.6~1.0초, 훅 전체(`pre-commit run --all-files`, 훅 하나, `git status` 대조 포함)가 0.9~1.5초였다.

확인한 동작은 다음과 같다. 위 스크립트를 그대로 옮겨 `pre-commit run --all-files`, 실제 `git commit`, 새 clone으로 돌렸다.

| 상황 | 결과 |
|---|---|
| 최신 상태 | 통과 |
| 원천만 바꾸고 재생성 안 함 | 실패 (`diff -r` 차이 출력) |
| 원천 변경 + 재생성, `git add` 안 함 | 실패 (`pre-commit run --all-files`는 `M` 줄, 실제 `git commit`은 `diff -r` 차이 출력). `git add docs/generated` 하면 통과 |
| 생성기가 새 출력 파일을 만듦, 재생성 전 | 실패 (`Only in <임시>: ...`) |
| 새 출력을 재생성했지만 `git add` 안 함 | 실패 (`??` 줄 출력). 실제 `git commit`도 막힌다. `git add docs/generated` 하고 커밋하면 통과하고, 그 커밋을 새로 clone해 돌려도 통과한다 |
| 새 출력이 `.gitignore` 패턴에 걸림 | 실패 (`!!` 줄 출력). `git add -f`로 넣으면 통과한다 |
| 생성기가 더 이상 만들지 않는 옛 출력 | 실패 (`Only in docs/generated: ...`와 지울 명령). 안내에 나온 명령(추적 중이면 `git rm -r -- "<경로>"`, 옛 출력이면 `rm -r -- "<경로>"`)을 하면 통과한다 |
| 추적 안 된 손 파일이 `docs/generated/`에 있음 | 실패. 훅이 파일을 지우지 않아 내용이 그대로 남는다 |
| 생성 명령 실패 | 실패 |
| `.DS_Store` 같은 OS 파일이 `docs/generated/`에 있음 | 실패 (`.gitignore`에 적어도 같다). 파일을 지우면 통과한다 |
| 생성기가 빈 하위 폴더를 만듦 | 실패. 그 폴더를 `docs/generated/`에 만들면 로컬은 통과하지만 git이 빈 폴더를 저장하지 않아 새 clone에서는 실패한다. 생성기가 빈 폴더를 만들지 않게 한다 |

훅은 두 가지를 본다. 먼저 임시 폴더에 뽑은 결과와 작업 사본을 `diff -r`로 비교하고, 같으면 `git status`로 `docs/generated/`의 작업 사본이 인덱스와 같은지 본다. 인덱스에 안 들어간 파일이 있으면 로컬 커밋이 통과하고 깨끗한 CI에서만 실패하기 때문이다. 생성물이 `.gitignore`에 걸리면 `doccheck`도 그 파일이 없다고 보므로, 출력 이름을 바꾸거나 `docs/generated/`를 예외(`.gitignore` 맨 끝에 `!docs/generated/**` 한 줄, 실측 통과)로 둔다.

### 언어별 생성 도구 후보

근거 보고서에 나온 도구만 적는다. 템플릿은 어느 것도 고르지 않는다.

| 대상 | 도구 | 출력 |
|---|---|---|
| JS·TS 모듈 의존 | [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | dot, mermaid |
| Python 모듈 의존 | pydeps | 확인 안 함 |
| Rust 모듈 구조 | [cargo-modules](https://github.com/regexident/cargo-modules) | 그래프 |
| Go 모듈 의존 | [go-arch-lint](https://github.com/fe3dback/go-arch-lint) | 확인 안 함 |
| 인프라 의존 | [terraform graph](https://developer.hashicorp.com/terraform/cli/commands/graph) | DOT |
| C4 뷰 | [Structurizr DSL export](https://docs.structurizr.com/getting-started/export-diagrams-as-code) | Mermaid, PlantUML (Docker 또는 Java 21 이상) |

생성되는 것은 뷰와 목록이다. 목표, 제약, 근거, 품질 목표, 규칙은 사람이 쓴다. 직접 실측한 것은 dependency-cruiser뿐이다. 나머지는 근거 보고서에 나온 것을 옮겼고 동작을 직접 확인하지 않았다. 보고서는 pydeps를 링크 없이 이름만 들었고, go-arch-lint는 링크와 함께 선언한 구조와 실제 import의 차이를 검사하는 도구로만 설명했다. 출력 형식은 둘 다 보고서에 없다.

LLM이 만든 개요(DeepWiki, Code Wiki 같은 것)는 정본으로 커밋하지 않는다. 근거 보고서는 이런 출력이 결정적이지 않아 "다시 뽑아 차이가 없으면 통과"라는 검사에 들어가지 않는다고 본다(보고서의 추론이며 직접 실측하지 않았다). DeepWiki는 AI가 만들어 오류가 있을 수 있다고 스스로 밝히고, 저장소가 바뀌어도 재생성되지 않거나 설정·구조 사실을 틀리게 썼다는 메인테이너의 일화 보고가 하나 있다. 이 템플릿은 탐색 보조로만 쓴다.

## 결정 기록을 다시 검토한 사례

GOV.UK 검색 팀은 [ADR 001](https://github.com/alphagov/search-api/blob/03dedda588d2bd255c78a9306bc59bf7727dffb0/doc/arch/adr-001-use-of-both-rabbitmq-and-sidekiq-queues.md)에서 병렬 처리와 재시도를 직접 구현하는 비용을 줄이기 위해 메시지 큐를 두 개 쓰기로 했다. 장애 지점이 늘고 메시지 추적이 어려워지는 점도 적었다.

이후 메시지 처리 도구가 병렬 실행을 지원했고, 두 번째 큐의 메모리 부담이 장애 두 건에 영향을 줬다. 팀은 [ADR 013](https://github.com/alphagov/search-api/blob/eca38c219fb79cbdfc6b41ca26122e17bb8116e5/docs/arch/adr-013-rabbitmq-sidekiq-removal.md)에서 재시도를 직접 구현하는 비용을 감수하고 해당 경로에서 두 번째 큐를 제거하기로 했다. [구현 PR](https://github.com/alphagov/search-api/pull/3228)에서 실제 적용 범위를 확인할 수 있다.

## 기준 출처

템플릿 틀에 반영한 출처다. 모두 근거 보고서에 링크가 있는 것이고, 이 레포에서 원문을 다시 열어 대조하지는 않았다.

| 반영한 것 | 출처 |
|---|---|
| `docs/architecture.md`의 절 구성, 품질 목표 | [arc42](https://docs.arc42.org/home/) |
| records의 결정 기록(수락 뒤 고치지 않고 새 기록으로 대체) | [Nygard, Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions), [MADR 템플릿](https://raw.githubusercontent.com/adr/madr/main/template/adr-template.md), [AWS ADR 절차](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html) |
| `docs/upstream/*.md`의 패치 이유 | [DEP-3](https://dep-team.pages.debian.net/deps/dep3/), [Electron patches](https://raw.githubusercontent.com/electron/electron/main/docs/development/patches.md) |
| `AGENTS.md`에서 생성 가능한 내용(디렉터리 구조, 의존성 목록)을 뺌 | [Claude Code memory](https://code.claude.com/docs/en/memory), [Claude Code best practices](https://code.claude.com/docs/en/best-practices) |
| 생성물을 커밋하고 다시 뽑아 비교 | [Kubernetes API 변경 규칙의 `--verify-only`](https://raw.githubusercontent.com/kubernetes/community/master/contributors/devel/sig-architecture/api_changes.md) |

## 알려진 한계

- `sources`가 없는 정본은 근거가 대체돼도 어떤 검사에도 걸리지 않는다. 결정에 기댄 정본이면 `sources`를 적는다.
- 소유자·검토일 필드와 산문 린트(Vale 등)는 넣지 않았다. 근거 보고서는 소유자·검토일 관행(Software Engineering at Google 10장)을 들지만 이를 검사하는 표준은 보고서 조사 범위에서 찾지 못했다. 한국어 산문 규칙 패키지도 그 조사에서 찾지 못했다. 두 검사 모두 효과를 수치로 입증한 자료를 보고서에서 찾지 못했다.
- 생성물 검증 시간은 모듈 5개 견본에서 쟀다. 큰 코드베이스와 CI는 재지 않았다. 프로젝트가 직접 잰다.

## 버전 올리는 법

`.pre-commit-config.yaml`은 훅 버전을 태그로 고정한다. 한 번에 올린다.

```bash
pre-commit autoupdate
pre-commit run --all-files
```

### v0.3.0

`doccheck`가 레포 루트의 `decisions/`, `incidents/`, `analysis/`도 검사한다. v0.2.0은 이 배치를 검사하지 않고 통과시켰다. 프로젝트 폴더 배치는 그대로 검사한다. 루트에 이 이름의 폴더를 다른 용도로 쓰던 records 레포는 그 안의 `.md`가 새로 검사된다.

작업 레포의 `sources`에 프로젝트 없는 id(`decisions/2026-01-01-a`)도 쓸 수 있다. `records_project`에 프로젝트 이름을 적어 두면 프로젝트를 빠뜨린 id를 records가 없는 CI에서도 실패로 잡는다. `records_project`가 비어 있으면 구분하지 못한다.

### v0.2.0 적용 레포 갱신

v0.2.0을 이미 쓰던 작업 레포에 틀의 변경만 옮기는 절차다. `doccheck`의 `rev`는 바꾸지 않아도 된다.

1. 작업 레포의 `.github/workflows/docs.yml`에서 "비공개 템플릿 레포 읽기 권한" 단계를 지운다. 템플릿의 `work-repo/.github/workflows/docs.yml`과 같아진다.
2. 작업 레포의 `.pre-commit-config.yaml`에서 lychee와 markdownlint-cli2 훅에 템플릿의 `files` 줄을 넣는다.
3. `pre-commit run --all-files`로 확인한다.

CI 비밀값 `DOCS_TEMPLATE_TOKEN`을 등록했다면, 1번이 머지되고 `main`의 CI가 통과한 뒤 지운다. 토큰은 그것을 쓰던 모든 레포가 옮겨진 뒤 폐기한다.

## 이 레포의 시험

```bash
npm test
bash scripts/e2e-precommit.sh
```
