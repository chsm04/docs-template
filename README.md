# docs-template

정본 문서는 작업 레포에, 시점이 박힌 기록은 records 레포에 나눠 두고, 그 규칙을 검사로 강제하는 템플릿이다.

- 정본(지금 맞는 것)은 작업 레포에 두고 코드와 같은 PR에서 고친다.
- 기록(그때의 결정·사건·분석)은 records 레포에 두고 고치지 않는다.
- 규칙은 `doccheck`, lychee, markdownlint-cli2를 pre-commit과 CI에서 같은 명령으로 돌려 강제한다.

## 구조

작업 레포 정본 8종:

| 파일 | 내용 |
|---|---|
| `AGENTS.md` | 입구: 무엇이 어디 있는지, 문서 색인, 리뷰 기준 |
| `<구성요소>/README.md` | 무엇인지, 빌드·시험·배포 명령 |
| `docs/definition.md` | 무엇, 원칙, 소관, 용어 |
| `docs/roadmap.md` | Now / Next / Later |
| `docs/architecture.md` | 구성요소 지도, 데이터 흐름, 배포 위치 |
| `docs/specs/<영역>.md` | 지켜야 하는 계약 |
| `docs/rules/*.md` | 작업 규칙 |
| `docs/upstream/*.md` | 원본 포크의 고정 버전과 패치 이유 |

records 레포 폴더 4개:

| 폴더 | 내용 |
|---|---|
| `decisions/` | 결정 원문, 적용 범위, 대체 관계 |
| `incidents/` | 사건 보고 |
| `analysis/` | 조사·분석 보고서 |
| `archive/` | 정본에서 빠진 옛 문서 |

정본이 아닌 자리가 하나 더 있다. `docs/generated/`는 코드에서 기계로 뽑은 생성물을 커밋하는 곳이다. 손으로 고치지 않고 앞머리를 두지 않는다. 아래 "생성 문서 걸기"를 본다.

기록은 고치지 않는다. 바뀌면 새 기록을 쓰고 `supersedes`/`superseded_by`로 잇는다.

## 적용 방법

새 프로젝트에 적용한다. 이 레포 루트의 `README.md`는 구성요소 README의 틀이라 복사 대상이 아니다.

```bash
cp -R path/to/docs-template/work-repo/. .
pre-commit install
```

주의: `cp -R`은 대상에 이미 있는 `README.md`, `AGENTS.md`, `.github/workflows/docs.yml`, `scripts/doccheck/`를 덮어쓴다. 기존 프로젝트라면 먼저 백업하거나 파일을 하나씩 골라 복사한다. `doccheck` 사본만 넣거나 바꿀 때는 아래 "버전 올리는 법"의 `install-doccheck.sh`를 쓴다.

`doccheck` 코드는 복사할 때 `scripts/doccheck/`로 같이 들어간다. `.pre-commit-config.yaml`은 이 사본을 `repo: local` 훅으로 돌리므로 이 템플릿 레포를 원격으로 받지 않고, CI에 토큰이나 비밀값이 필요 없다. 사본의 버전은 `scripts/doccheck/package.json`의 `version`이다. 사본은 고치지 않는다. 고칠 것이 있으면 이 템플릿을 고치고 아래 "버전 올리는 법"대로 다시 복사한다.

훅이 처음 돌 때 pre-commit이 node(LTS)와 `doccheck` 의존성(`ajv`, `picomatch`, `yaml`, `.pre-commit-config.yaml`의 `additional_dependencies`에 정확한 버전으로 고정)을 받아 훅 환경에 설치한다. nodejs.org와 npm 레지스트리에 닿아야 한다. 의존성의 하위 의존성은 고정하지 않는다. `doccheck`는 이 훅 환경의 의존성을 쓰고, 적용 레포의 `node_modules`는 쓰지 않는다.

records 레포에 적용한다.

```bash
cp -R path/to/docs-template/records-repo/. .
# 프로젝트 이름으로 바꾼다. 같은 이름의 폴더가 이미 있으면 그 안으로 들어가므로 멈춘다.
if [ -e myproject ]; then echo "myproject가 이미 있어요"; else mv _project myproject; fi
pre-commit install
```

프로젝트 이름으로 `scripts`는 쓰지 않는다. `scripts/`는 `doccheck` 사본 자리라 이미 있고, 그 이름이면 `_project`가 `scripts/` 안으로 들어가 검사에서 빠진다.

작업 레포에서 records 검사까지 로컬에서 돌리려면 `DOCCHECK_RECORDS_PATH`에 records 레포 경로를 준다. `doccheck.yaml`의 `records_path`와 같고, 환경 변수가 먼저다.

```bash
DOCCHECK_RECORDS_PATH=../records pre-commit run --all-files
```

`doccheck.yaml`에서 `records_project`(records 안의 이 프로젝트 폴더 이름)와 `records_url`(본문 링크 검사용 records 주소)도 채운다.

## 설정 (`doccheck.yaml`)

| 키 | 뜻 | 기본값 |
|---|---|---|
| `mode` | `work` 또는 `records` | `work` |
| `scan` | 검사 범위 glob | `docs/**` |
| `ignore` | 검사에서 뺄 glob | 없음 |
| `allow` | 허용 경로 glob | 정본 경로 6종과 `docs/generated/**` |
| `records_path` | records 로컬 경로 | 없음 |
| `records_project` | records 안의 프로젝트 폴더 이름 | 없음 |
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

records가 필요한 검사는 `records_path`가 없으면 건너뛰고 `건너뜀 [<id>]: <이유>` 줄을 출력한다. 조용히 넘어가지 않는다.

doccheck가 아닌 훅:

| 훅 | 무엇을 잡나 |
|---|---|
| lychee | 깨진 링크와 경로 (`--offline`). 생성물의 링크도 검사한다. 깨지면 손으로 고치지 않고 생성기 설정으로 고친다 |
| markdownlint-cli2 | 마크다운 형식 위반. `docs/generated/**`는 제외한다 |

작업 레포에서 두 훅은 문서 자리만 본다. `.pre-commit-config.yaml`의 각 훅에 `files: '^(AGENTS\.md|(.+/)?README\.md|docs/.+)$'`를 두어 `AGENTS.md`, 모든 `README.md`, `docs/` 아래만 넘긴다. `doccheck`의 정본 자리(`docs/**`, `records-link`가 보는 `AGENTS.md`와 `**/README.md`)와 같은 범위다. 두 훅은 기본으로 lychee는 모든 텍스트 파일, markdownlint-cli2는 모든 마크다운 파일을 받아서, 코드 안 시험용 문서·문자열까지 잡았다. 훅의 `files`는 [pre-commit 설정](https://pre-commit.com/#config-files)에서 훅의 기본 범위를 덮어쓰는 키다. 들여온 외부 코드의 `README.md`처럼 더 뺄 곳은 같은 훅에 `exclude`로 적는다. records 레포는 전부 문서라 범위를 좁히지 않는다.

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

lychee와 markdownlint-cli2는 `.pre-commit-config.yaml`에 태그로 고정한다. `pre-commit autoupdate`로 올린다. `doccheck`는 `repo: local` 훅이라 `autoupdate`가 건드리지 않는다.

```bash
pre-commit autoupdate
pre-commit run --all-files
```

`doccheck`는 템플릿의 `scripts/install-doccheck.sh`로 넣거나 올린다. 작업 레포는 `work`, records 레포는 `records`를 준다(두 사본은 같다).

```bash
bash path/to/docs-template/scripts/install-doccheck.sh work .
git diff -- scripts/doccheck   # 바뀐 내용 확인
```

스크립트는 다음을 한다.

- `scripts/`가 없으면 만든다.
- 기존 `scripts/doccheck/`에 커밋 안 된 변경(추적 안 된 파일, 무시된 파일 포함)이 있으면 아무것도 바꾸지 않고 종료 1로 멈춘다. 커밋된 사본만 바꾸므로 바꾼 뒤에도 `git restore -- scripts/doccheck`로 되돌릴 수 있다. 사본을 직접 고친 흔적이 `git diff`에 보이면 그 변경은 템플릿으로 옮긴다.
- 새 사본을 옆 임시 폴더에 다 만든 뒤 바꿔 끼우고, 이전·새 버전을 출력한다.
- `.pre-commit-config.yaml`은 고치지 않는다. docs-template 원격 항목이 남았거나 `doccheck` 훅의 `additional_dependencies`가 템플릿과 다르면 "확인할 것"으로 알려 준다. 그대로 고친다.

끝으로 `pre-commit run --all-files`로 확인하고 한 PR에 담는다.

### v0.2.0에서 옮기기

v0.2.0은 `doccheck`를 이 레포에서 원격으로 받았다. v0.3.0으로 옮기려면 적용 레포에서 다음을 한 PR에 담는다.

1. `install-doccheck.sh`로 `scripts/doccheck/`를 넣는다. v0.2.0 견본에는 `scripts/`가 없고, 스크립트가 만든다.
2. `.pre-commit-config.yaml`에서 `repo: https://github.com/chsm04/docs-template` 항목을 지우고, 템플릿의 `repo: local` `doccheck` 항목을 그 자리에 넣는다. 작업 레포는 lychee·markdownlint-cli2의 `files` 줄도 템플릿대로 넣는다.
3. 작업 레포는 `.github/workflows/docs.yml`에서 "비공개 템플릿 레포 읽기 권한" 단계를 지운다. 템플릿의 `work-repo/.github/workflows/docs.yml`과 같아진다.
4. `pre-commit run --all-files`로 확인한다.

비밀값과 토큰은 순서대로 정리한다. 새 워크플로가 머지되고 `main`의 CI가 통과한 뒤 그 레포의 CI 비밀값 `DOCS_TEMPLATE_TOKEN`을 지운다. 토큰 자체는 그 토큰을 쓰던 모든 레포가 옮겨진 뒤 폐기한다. 비밀값을 등록한 적이 없으면 이 단계는 없다.

## 이 레포의 시험

```bash
npm test
bash scripts/e2e-precommit.sh
```

`doccheck`의 원본은 `tools/doccheck/`다. 원본을 고치면 `npm run vendor`로 `work-repo/scripts/doccheck/`와 `records-repo/scripts/doccheck/`를 다시 쓴다. 사본이 원본과 다르거나, 훅의 `additional_dependencies`가 `package.json`·잠금 파일의 버전과 다르면 `npm test`가 실패한다. 사본의 `version`은 루트 `package.json`의 `version`을 따른다.

`scripts/e2e-precommit.sh`는 `work-repo/.`과 `records-repo/.`을 새 git 레포에 그대로 복사해 실제 pre-commit 훅을 돌리고, `scripts/`가 없는 레포에 `install-doccheck.sh`를 돌린다. GitHub 자격(`GH_TOKEN`, `GITHUB_TOKEN`, git 자격 도우미)을 끈 채 돈다.
