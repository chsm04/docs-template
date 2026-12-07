---
topic: docs-rules
---

# 문서 규칙

## 문서 종류별 기준

| 문서 | 담는 것 | 언제 고치나 | 생성하나 |
|---|---|---|---|
| `AGENTS.md` | 문서 색인, 검증 명령, 리뷰 기준 | 문서를 추가·삭제·이동할 때 | 아니오 |
| `docs/definition.md` | 정의, 원칙, 소관, 용어 | 범위나 용어가 바뀔 때 | 아니오 |
| `docs/roadmap.md` | 앞으로 할 일 | 계획이 바뀌거나 항목이 끝날 때 | 아니오 |
| `docs/architecture.md` | 품질 목표, 제약, 해법 전략, 1단계 구성요소 지도, 데이터 흐름, 배포 위치 | 구조나 배포가 바뀔 때 | 아니오. 상세 뷰는 `docs/generated/` |
| `docs/specs/` | 밖에서 관찰할 수 있는 동작, 기계 계약 위치, 예시 | 계약을 바꾸는 PR에서 | 필드 정의는 계약 파일에서 생성할 수 있다 |
| `docs/rules/` | 상황, 쓸 도구·명령, 확인 방법, 이유, 강제 수단 | 작업 방식이 바뀔 때 | 아니오 |
| `docs/upstream/` | 고정 버전, 패치 표 | 버전을 올리거나 패치를 더하고 뺄 때 | 아니오 |
| 구성요소 `README.md` | 준비 조건, 첫 실행, 성공 확인, 빌드, 시험, 배포 | 명령이 바뀔 때 | 아니오 |
| `docs/generated/` | 코드에서 뽑은 문서 | 원천이 바뀔 때 | 예 |

## 생성물

- 같은 입력이면 같은 출력이 나오는 생성 명령만 쓴다.
- 생성물은 `docs/generated/`에 두고 `doccheck.yaml`의 `generated`에 선언한다.
- 생성물은 손으로 고치지 않고 생성 명령으로 다시 뽑는다.
- 생성물 이름은 `_`로 시작하지 않게 짓는다.
- 다시 뽑아 비교하는 훅은 프로젝트가 `repo: local` pre-commit 훅으로 건다.

## 문서 검사 도구

- `scripts/doccheck/`는 docs-template에서 복사한 사본이다. 이 레포에서 고치지 않는다.
- 고칠 것이 있으면 docs-template에서 고치고, docs-template의 `scripts/install-doccheck.sh work .`로 새 사본을 받는다. `.pre-commit-config.yaml`의 `doccheck` 훅 의존성도 템플릿과 같게 한다.
- 확인: `git diff -- scripts/doccheck`에 템플릿에 없는 변경이 없어야 한다. 버전은 `scripts/doccheck/package.json`의 `version`이다.
- 이유: 사본을 직접 고치면 다음 버전을 받을 때 그 변경이 사라지고, 레포마다 검사가 달라진다.

## 근거 수준

이 규칙은 여러 프로젝트에서 쓰이는 검증된 관행까지만 근거로 삼는다. 효과가 수치로 증명된 방법은 아니다.

## 강제 수단

`doccheck`(`allow`, `date-name`, `schema`, `topic-dup`, `records-link`, `generated`), `lychee`, `markdownlint-cli2`. 생성물 재생성 비교는 프로젝트가 건 훅이 맡는다.
