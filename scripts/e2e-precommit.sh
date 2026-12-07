#!/usr/bin/env bash
# work-repo/.과 records-repo/.을 그대로 복사한 견본에서 실제 pre-commit 훅을 끝까지 돌린다.
# doccheck는 견본에 복사된 scripts/doccheck/ 사본을 local 훅으로 돌린다. docs-template을 원격으로 받지 않는다.
# GitHub 자격(GH_TOKEN, git 자격 도우미)을 끈 채 돌려, 비공개 레포 읽기 권한 없이 되는지 본다.
# lychee와 markdownlint-cli2는 공개 원격 레포를, doccheck 의존성은 npm 레지스트리를 쓴다.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
SAMPLE="$TMP/sample"
STEP="준비"
trap 'rc=$?; if [ "$rc" -ne 0 ]; then echo "e2e: 실패 - 단계: $STEP"; fi; rm -rf "$TMP"' EXIT

# 사본이 원본과 같아야 견본이 이 레포의 doccheck를 돈다.
STEP="doccheck 사본이 원본과 같은지"
node "$REPO/scripts/vendor-doccheck.mjs" --check

unset GH_TOKEN GITHUB_TOKEN
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_TERMINAL_PROMPT=0

new_sample() {
  rm -rf "$SAMPLE"
  mkdir "$SAMPLE"
  cp -R "$REPO/$1/." "$SAMPLE"
  cd "$SAMPLE" || exit 1
  git init -q
  git config user.email e2e@example.com
  git config user.name e2e
  if grep -q 'docs-template' .pre-commit-config.yaml; then
    STEP="$1 설정에 docs-template 원격이 남음"
    exit 1
  fi
}

new_sample work-repo

# 깨끗한 견본은 통과해야 한다.
STEP="깨끗한 견본에서 pre-commit 실행"
git add -A
out="$(pre-commit run --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 0 ] || exit 1
# 통과한 훅의 출력도 보여야 한다(조용히 건너뜀 방지).
STEP="건너뜀 줄이 보이는지"
grep -q '건너뜀 \[sources\]: records_path 없음' <<<"$out" || exit 1

# 허용 경로 밖 문서는 allow가 잡아야 한다.
STEP="doccheck가 허용 경로 밖 문서를 잡는지"
printf -- '---\ntopic: notes\n---\n\n# 메모\n' > docs/notes.md
git add -A
out="$(pre-commit run doccheck --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 1 ] || exit 1
grep -q '실패 \[allow\] docs/notes.md' <<<"$out" || exit 1
rm docs/notes.md

# 적용 레포의 node_modules에 다른 ajv가 있어도 훅 환경의 고정 버전을 써야 한다.
STEP="doccheck가 적용 레포의 node_modules를 쓰지 않는지"
mkdir -p node_modules/ajv
printf '{"name":"ajv","version":"0.0.0","main":"index.js"}\n' > node_modules/ajv/package.json
printf 'throw new Error("적용 레포의 ajv를 읽었어요");\n' > node_modules/ajv/index.js
printf 'node_modules/\n' > .gitignore
git add -A
out="$(pre-commit run doccheck --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 0 ] || exit 1
rm -rf node_modules .gitignore

# 깨진 상대 링크는 lychee가 잡아야 한다.
STEP="lychee가 깨진 링크를 잡는지"
cp docs/roadmap.md "$TMP/roadmap.bak"
printf '\n[x](./없음.md)\n' >> docs/roadmap.md
git add -A
# 훅이 실제로 돌아 실패(종료 1)했고, 출력에 깨진 링크가 보여야 한다.
out="$(pre-commit run lychee --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 1 ] || exit 1
grep -q '없음.md\|%EC%97%86%EC%9D%8C.md' <<<"$out" || exit 1
grep -q 'hook id: lychee' <<<"$out" || exit 1
cp "$TMP/roadmap.bak" docs/roadmap.md

# 공백 없는 제목은 markdownlint-cli2가 잡아야 한다.
STEP="markdownlint-cli2가 공백 없는 제목을 잡는지"
printf '\n#제목\n' >> docs/roadmap.md
git add -A
out="$(pre-commit run markdownlint-cli2 --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 1 ] || exit 1
grep -q 'MD018' <<<"$out" || exit 1
grep -q 'hook id: markdownlint-cli2' <<<"$out" || exit 1
cp "$TMP/roadmap.bak" docs/roadmap.md

# 생성물 선언이 있고 파일도 있는 깨끗한 상태는 통과해야 한다(날짜 이름·비md여도).
STEP="선언한 생성물이 있는 상태에서 doccheck 통과"
cp doccheck.yaml "$TMP/doccheck.bak"
printf 'generated:\n  - docs/generated/*.txt\n' >> doccheck.yaml
mkdir -p docs/generated
printf 'dump\n' > docs/generated/2026-12-07-dump.txt
git add -A
out="$(pre-commit run doccheck --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 0 ] || exit 1
STEP="markdownlint가 생성물을 제외하는지"
printf '#제목\n' > docs/generated/bad.md
printf '  - docs/generated/bad.md\n' >> doccheck.yaml
git add -A
out="$(pre-commit run markdownlint-cli2 --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 0 ] || exit 1
rm docs/generated/bad.md
STEP="lychee가 생성물의 깨진 상대 링크를 잡는지"
printf '[x](./없음.md)\n' > docs/generated/link.md
printf '  - docs/generated/link.md\n' >> doccheck.yaml
git add -A
out="$(pre-commit run lychee --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 1 ] || exit 1
grep -q 'docs/generated/link.md' <<<"$out" || exit 1
grep -q '없음.md\|%EC%97%86%EC%9D%8C.md' <<<"$out" || exit 1
grep -q 'hook id: lychee' <<<"$out" || exit 1
rm docs/generated/link.md
cp "$TMP/doccheck.bak" doccheck.yaml
rm -rf docs/generated

# 생성물 위반 1: 선언 안 한 파일은 generated만 실패한다.
STEP="doccheck가 선언 안 한 생성물을 잡는지"
mkdir -p docs/generated
printf 'x\n' > docs/generated/stray.txt
git add -A
out="$(pre-commit run doccheck --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 1 ] || exit 1
grep -q '실패 \[generated\] docs/generated/stray.txt' <<<"$out" || exit 1
! grep -E '^실패 \[(allow|schema|date-name|topic-dup|records-link)\]' <<<"$out" || exit 1
rm -rf docs/generated

# 생성물 위반 2: 선언했는데 파일이 없으면 generated만 실패한다.
STEP="doccheck가 선언했는데 없는 생성물을 잡는지"
printf 'generated:\n  - docs/generated/*.txt\n' >> doccheck.yaml
git add -A
out="$(pre-commit run doccheck --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 1 ] || exit 1
grep -q '실패 \[generated\]: generated에 선언한 docs/generated/\*.txt' <<<"$out" || exit 1
cp "$TMP/doccheck.bak" doccheck.yaml

# 생성물 위반 3: _로 시작하는 생성물은 선언해도 generated만 실패한다.
STEP="doccheck가 _로 시작하는 생성물을 잡는지"
mkdir -p docs/generated
printf 'x\n' > docs/generated/_hand.txt
printf 'generated:\n  - docs/generated/**\n' >> doccheck.yaml
git add -A
out="$(pre-commit run doccheck --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 1 ] || exit 1
grep -q '실패 \[generated\] docs/generated/_hand.txt' <<<"$out" || exit 1
! grep -E '^실패 \[(allow|schema|date-name|topic-dup|records-link)\]' <<<"$out" || exit 1
cp "$TMP/doccheck.bak" doccheck.yaml

# records 견본: 복사한 그대로 통과하고, 틀린 기록은 record-schema가 잡아야 한다.
new_sample records-repo
mv _project acme
mkdir -p acme/decisions
printf -- '---\nstatus: accepted\ndecided: 2026-12-07\nsupersedes: []\nsuperseded_by: null\n---\n\n# 결정\n' > acme/decisions/2026-12-07-a.md
STEP="records 견본에서 pre-commit 실행"
git add -A
out="$(pre-commit run --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 0 ] || exit 1
grep -q 'doccheck: 실패 0' <<<"$out" || exit 1

STEP="records에서 doccheck가 틀린 기록을 잡는지"
printf -- '---\nstatus: done\ndecided: 2026-12-07\nsupersedes: []\nsuperseded_by: null\n---\n\n# 결정\n' > acme/decisions/2026-12-07-b.md
git add -A
out="$(pre-commit run doccheck --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 1 ] || exit 1
grep -q '실패 \[record-schema\] acme/decisions/2026-12-07-b.md' <<<"$out" || exit 1

STEP="끝"
echo "e2e: 통과"
