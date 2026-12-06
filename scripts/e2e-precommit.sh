#!/usr/bin/env bash
# 견본 프로젝트(records 없음)에서 실제 pre-commit 훅을 끝까지 돌린다.
# doccheck 훅은 이 레포의 현재 HEAD를, lychee와 markdownlint는 원격 레포를 쓴다.
set -u

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HEAD_SHA="$(git -C "$REPO" rev-parse HEAD)" || { echo "e2e: 실패 - 이 레포의 HEAD를 읽을 수 없어요"; exit 1; }
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
SAMPLE="$TMP/sample"
STEP="준비"
trap 'rc=$?; [ "$rc" -ne 0 ] && echo "e2e: 실패 - 단계: $STEP"; rm -rf "$TMP"' EXIT

cp -R "$REPO/work-repo" "$SAMPLE"
cd "$SAMPLE" || exit 1
git init -q
git config user.email e2e@example.com
git config user.name e2e

# doccheck 항목만 이 레포의 로컬 경로와 HEAD로 바꾼다.
awk -v repo="$REPO" -v rev="$HEAD_SHA" '
  /repo: https:\/\/github.com\/chsm04\/docs-template/ { print "  - repo: " repo; mode = 1; next }
  mode == 1 && /rev:/ { print "    rev: " rev; mode = 0; next }
  { print }
' .pre-commit-config.yaml > .pre-commit-config.yaml.new && mv .pre-commit-config.yaml.new .pre-commit-config.yaml
# 로컬에 설치된 node를 그대로 쓴다(pre-commit이 node를 따로 내려받다 실패하는 환경을 피한다).
printf 'default_language_version:\n  node: system\n' | cat - .pre-commit-config.yaml > .pre-commit-config.yaml.new && mv .pre-commit-config.yaml.new .pre-commit-config.yaml
grep -q "repo: $REPO" .pre-commit-config.yaml || { STEP="설정 치환"; exit 1; }

# 깨끗한 견본은 통과해야 한다.
STEP="깨끗한 견본에서 pre-commit 실행"
git add -A
pre-commit run --all-files || exit 1

# 깨진 상대 링크는 lychee가 잡아야 한다.
STEP="lychee가 깨진 링크를 잡는지"
cp docs/roadmap.md "$TMP/roadmap.bak"
printf '\n[x](./없음.md)\n' >> docs/roadmap.md
git add -A
if pre-commit run lychee --all-files; then exit 1; fi
cp "$TMP/roadmap.bak" docs/roadmap.md

# 공백 없는 제목은 markdownlint-cli2가 잡아야 한다.
STEP="markdownlint-cli2가 공백 없는 제목을 잡는지"
printf '\n#제목\n' >> docs/roadmap.md
git add -A
if pre-commit run markdownlint-cli2 --all-files; then exit 1; fi

STEP="끝"
echo "e2e: 통과"
