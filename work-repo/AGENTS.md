# AGENTS.md

이 레포를 처음 여는 사람과 에이전트가 가장 먼저 읽는 문서다.

## 무엇이 어디 있나

- 구성요소별 빌드·시험·배포 명령: 각 구성요소의 `README.md`
- 프로젝트의 정의·원칙·소관·용어: `docs/definition.md`
- 앞으로의 계획: `docs/roadmap.md`
- 구성요소 지도와 배포 위치: `docs/architecture.md`
- 지켜야 하는 계약: `docs/specs/`
- 작업 규칙: `docs/rules/`
- 원본 포크의 고정 버전과 패치 이유: `docs/upstream/`

## 문서 색인

| 문서 | 경로 |
|---|---|
| 정의 | `docs/definition.md` |
| 로드맵 | `docs/roadmap.md` |
| 아키텍처 | `docs/architecture.md` |
| 계약 | `docs/specs/<영역>.md` |
| 규칙 | `docs/rules/*.md` |
| 포크 | `docs/upstream/*.md` |
| 구성요소 안내 | `<구성요소>/README.md` |
| 입구 | `AGENTS.md` |

## 리뷰 기준

- 계약(동작, 인터페이스, 데이터 형식)을 바꾸면 `docs/specs/`도 같은 PR에서 고친다.
- 문서 파일 이름은 날짜 없이 짓고, 바뀐 내용은 새 파일을 만들지 말고 문서를 직접 고친다.
- `docs/` 문서는 앞머리 `topic`(레포 안에서 유일)을 가진다.
