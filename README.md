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
