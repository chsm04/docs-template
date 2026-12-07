# AGENTS.md

이 레포를 처음 여는 사람과 에이전트가 가장 먼저 읽는 문서다.

## 문서 색인

| 찾는 것 | 경로 |
|---|---|
| 프로젝트의 정의·원칙·소관·용어 | `docs/definition.md` |
| 앞으로의 계획 | `docs/roadmap.md` |
| 구성요소 지도와 배포 위치 | `docs/architecture.md` |
| 지켜야 하는 계약 | `docs/specs/<영역>.md` |
| 작업 규칙 | `docs/rules/*.md` |
| 원본 포크의 고정 버전과 패치 이유 | `docs/upstream/*.md` |
| 코드에서 뽑은 문서(있으면) | `docs/generated/` |
| 구성요소별 빌드·시험·배포 명령 | `<구성요소>/README.md` |

## 검증 명령

```sh
pre-commit run --all-files
```

## 리뷰 기준

- 계약(동작, 인터페이스, 데이터 형식)을 바꾸면 `docs/specs/`도 같은 PR에서 고친다.
- 손으로 쓰는 정본(`docs/generated/` 제외)의 파일 이름은 날짜 없이 짓고, 바뀐 내용은 그 문서를 직접 고친다.
- 손으로 쓰는 정본(`docs/generated/` 제외)은 앞머리 `topic`(레포 안에서 유일)을 가진다.
- `docs/generated/`의 파일은 생성 명령으로 다시 뽑아 고친다.
- `scripts/doccheck/`는 docs-template에서 복사한 검사 도구 사본이라 이 레포에서 고치지 않는다. 버전은 `scripts/doccheck/package.json`에 있다.
