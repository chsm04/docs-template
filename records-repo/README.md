# records

시점이 박힌 기록을 모으는 레포다. 정본은 작업 레포의 `docs/`에 있다.

## 폴더

| 폴더 | 뜻 |
|---|---|
| `decisions/` | 결정 원문, 적용 범위, 대체 관계 |
| `incidents/` | 사건 보고 |
| `analysis/` | 조사·분석 보고서 |
| `archive/` | 정본에서 빠진 옛 문서 |

## 규칙

- 기록은 고치지 않는다. 바뀌면 새 기록을 쓰고 `supersedes`/`superseded_by`로 잇는다.
- 기록 id는 레포 루트 기준 경로에서 `.md`를 뗀 것이다.

## 시작하기

`_project/`를 프로젝트 이름으로 바꿔 쓴다. `scripts`는 검사 도구 자리라 프로젝트 이름으로 쓰지 않는다. 프로젝트가 여럿이면 폴더를 하나씩 더 둔다. `_`로 시작하는 폴더와 파일은 검사에서 빠진다.

`scripts/doccheck/`는 docs-template에서 복사한 검사 도구 사본이다. 이 레포에서 고치지 않고, docs-template의 `scripts/install-doccheck.sh records .`로 바꾼다. 버전은 `scripts/doccheck/package.json`에 있다.
