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

주의: `cp -R`은 대상에 이미 있는 `README.md`, `AGENTS.md`, `.github/workflows/docs.yml`을 덮어쓴다. 기존 프로젝트라면 먼저 백업하거나 파일을 하나씩 골라 복사한다.

비공개 레포라서 CI에는 읽기 토큰이 필요하다. 이 레포를 읽을 수 있는 읽기 전용 토큰을 만들어 CI 비밀값 `DOCS_TEMPLATE_TOKEN`에 넣는다. 복사한 `.github/workflows/`가 이 값을 쓴다.

records 레포에 적용한다.

```bash
cp -R path/to/docs-template/records-repo/. .
mv _project myproject   # 프로젝트 이름으로 바꾼다
pre-commit install
```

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
| `allow` | 허용 경로 glob | 정본 `docs/` 경로 6종 |
| `records_path` | records 로컬 경로 | 없음 |
| `records_project` | records 안의 프로젝트 폴더 이름 | 없음 |
| `records_url` | records 원격 주소 | 없음 |
| `generated` | `docs/generated/` 아래 생성물 경로 glob 목록 | 없음 |

이름이 `_`로 시작하는 파일은 틀이라 모든 검사에서 빠진다.

## 검사 목록

`doccheck` 검사:

| 검사 id | 무엇을 잡나 | 결과 | records 필요 |
|---|---|---|---|
| `allow` | 허용 경로 밖의 문서 | 실패 | 아니오 |
| `date-name` | `docs/` 안 파일 이름의 `YYYY-MM-DD` | 실패 | 아니오 |
| `schema` | 정본 앞머리 없음 또는 스키마 위반 | 실패 | 아니오 |
| `topic-dup` | 같은 `topic`이 둘 이상 | 실패 | 아니오 |
| `records-link` | 본문의 records 주소나 `records:` 표기 | 실패 | 아니오 |
| `generated` | `docs/generated/` 아래 `generated`에 선언 안 한 파일, 또는 선언했는데 없는 생성물 | 실패 | 아니오 |
| `sources` | `sources` 기록이 없음, 앞머리 없음, `proposed`·`superseded`·`retired` | 실패 | 예 |
| `uncited` | `accepted` 결정인데 어느 정본에도 인용 안 됨 | 경고 | 예 |
| `record-schema` | 기록 앞머리 스키마 위반 (records 레포) | 실패 | records 레포 자체 |
| `supersede` | `superseded_by` 대상 없음, 또는 양쪽 불일치 (records 레포) | 실패 | records 레포 자체 |

records가 필요한 검사는 `records_path`가 없으면 건너뛰고 `건너뜀 [<id>]: <이유>` 줄을 출력한다. 조용히 넘어가지 않는다.

doccheck가 아닌 훅:

| 훅 | 무엇을 잡나 |
|---|---|
| lychee | 깨진 링크와 경로 (`--offline`) |
| markdownlint-cli2 | 마크다운 형식 위반 |

## 생성 문서 걸기

코드에서 기계로 뽑을 수 있는 문서(모듈 의존 그래프, API 레퍼런스 등)는 손으로 쓰지 않고 `docs/generated/`에 커밋한다. 흐름은 다섯 단계다.

1. 원천: 코드, 설정, 스키마. 사람이 고치는 것은 여기뿐이다.
2. 생성 명령: 원천에서 문서를 뽑는다. 프로젝트의 `package.json` 같은 곳에 두고, 도구는 devDependency로 고정한다.
3. 출력: `docs/generated/` 아래에 쓴다. 손으로 고치지 않는다.
4. 선언: `doccheck.yaml`의 `generated`에 파일을 적는다. `doccheck`가 선언 안 한 파일과 없는 생성물을 실패로 잡는다.
5. 검증 훅: 프로젝트가 `repo: local` pre-commit 훅으로 "다시 뽑아 비교"를 건다. `doccheck`는 생성 명령을 실행하지 않는다.

도구는 프로젝트가 고른다. 아래는 dependency-cruiser로 JS 모듈 의존 그래프를 뽑은 실측 예시일 뿐이다.

`package.json`:

```json
{
  "scripts": {
    "docs:gen": "dependency-cruiser --no-config --include-only \"^src\" --output-type mermaid --output-to docs/generated/module-graph.mmd src"
  },
  "devDependencies": {
    "dependency-cruiser": "^17.0.0"
  }
}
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
# docs/generated/를 비우고 다시 뽑은 뒤, 인덱스와 다르면 실패한다.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

rm -rf docs/generated
mkdir -p docs/generated
if ! npm run -s docs:gen; then
  echo "생성 명령(npm run docs:gen)이 실패했어요." >&2
  exit 1
fi

# 둘째 칸이 공백이 아니면 작업 트리가 인덱스와 다르다. ??는 추적 안 된 새 파일, D는 삭제다.
drift=$(git status --porcelain --untracked-files=all -- docs/generated | awk 'substr($0,2,1) != " "')
if [ -n "$drift" ]; then
  echo "docs/generated/가 원천과 맞지 않아요. 'npm run docs:gen' 뒤 'git add docs/generated'를 하세요." >&2
  echo "$drift" >&2
  exit 1
fi
```

실측(모듈 5개 견본, macOS, node 22, pre-commit 4.5.1, dependency-cruiser 17.4.3): 같은 입력으로 3번 뽑은 sha256이 같고 다른 경로에 clone해도 같다. 생성 1회 0.25초, 훅 전체 0.5초다.

확인한 동작은 다음과 같다.

| 상황 | 결과 |
|---|---|
| 최신 상태 | 통과 |
| 원천만 바꾸고 재생성 안 함 | 실패 |
| 생성기가 새 출력 파일을 만듦(추적 안 됨) | 실패. pre-commit의 "hook이 파일을 고쳤다" 감지는 추적 중인 파일만 봐서 이것만으로는 통과한다. 스크립트의 `git status --porcelain --untracked-files=all`이 잡는다 |
| 생성기가 더 이상 만들지 않는 옛 출력 | 실패. 생성 전에 폴더를 비워야 삭제로 잡힌다 |
| 생성 명령 실패 | 실패 |

재생성한 뒤 `git add docs/generated`를 하지 않아도 실패한다. 훅은 인덱스와 비교한다.

### 언어별 생성 도구 후보

근거 보고서에 나온 도구만 적는다. 템플릿은 어느 것도 고르지 않는다.

| 대상 | 도구 | 출력 |
|---|---|---|
| JS·TS 모듈 의존 | [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | dot, mermaid |
| Python 모듈 의존 | pydeps | 그래프 |
| Rust 모듈 구조 | [cargo-modules](https://github.com/regexident/cargo-modules) | 그래프 |
| Go 모듈 의존 | go-arch-lint | 규칙 검사 |
| 인프라 의존 | [terraform graph](https://developer.hashicorp.com/terraform/cli/commands/graph) | DOT |
| C4 뷰 | [Structurizr DSL export](https://docs.structurizr.com/getting-started/export-diagrams-as-code) | Mermaid, PlantUML (Docker 또는 Java 21 이상) |

생성되는 것은 뷰와 목록이다. 목표, 제약, 근거, 품질 목표, 규칙은 사람이 쓴다. pydeps와 go-arch-lint는 근거 보고서가 링크 없이 이름만 든 도구라 동작을 직접 확인하지 않았다.

LLM이 만든 개요(DeepWiki, Code Wiki 같은 것)는 정본으로 커밋하지 않는다. 출력이 매번 달라서 "다시 뽑아 차이가 없으면 통과"라는 검사에 들어가지 않고, 저장소가 바뀌어도 재생성되지 않거나 설정·구조 사실을 틀리게 쓴 사례가 보고돼 있다. 탐색 보조로만 쓴다.

## 기준 출처

템플릿 틀에 반영한 1차 출처다.

| 반영한 것 | 출처 |
|---|---|
| `docs/architecture.md`의 절 구성, 품질 목표 | [arc42](https://docs.arc42.org/home/) |
| records의 결정 기록(수락 뒤 고치지 않고 새 기록으로 대체) | [Nygard, Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions), [MADR 템플릿](https://raw.githubusercontent.com/adr/madr/main/template/adr-template.md), [AWS ADR 절차](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html) |
| `docs/upstream/*.md`의 패치 이유 | [DEP-3](https://dep-team.pages.debian.net/deps/dep3/), [Electron patches](https://raw.githubusercontent.com/electron/electron/main/docs/development/patches.md) |
| `AGENTS.md`에서 생성 가능한 내용(디렉터리 구조, 의존성 목록)을 뺌 | [Claude Code memory](https://code.claude.com/docs/en/memory), [Claude Code best practices](https://code.claude.com/docs/en/best-practices) |
| 생성물을 커밋하고 다시 뽑아 비교 | [Kubernetes API 변경 규칙의 `--verify-only`](https://raw.githubusercontent.com/kubernetes/community/master/contributors/devel/sig-architecture/api_changes.md) |

## 알려진 한계

- `sources`가 없는 정본은 근거가 대체돼도 어떤 검사에도 걸리지 않는다. 결정에 기댄 정본이면 `sources`를 적는다.
- 소유자·검토일 필드와 산문 린트(Vale 등)는 넣지 않았다. 소유자·검토일 검사에는 따를 표준이 없다. 한국어 산문 규칙 패키지는 찾지 못했다. 두 검사 모두 효과를 정량으로 입증한 자료를 찾지 못했다.
- 생성물 검증 시간은 모듈 5개 견본에서 쟀다. 큰 코드베이스는 프로젝트가 직접 잰다.

## 버전 올리는 법

`.pre-commit-config.yaml`은 훅 버전을 태그로 고정한다. 한 번에 올린다.

```bash
pre-commit autoupdate
pre-commit run --all-files
```

## 이 레포의 시험

```bash
npm test
bash scripts/e2e-precommit.sh
```
