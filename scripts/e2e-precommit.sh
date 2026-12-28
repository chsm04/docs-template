#!/usr/bin/env bash
# 견본 프로젝트(records 없음)에서 실제 pre-commit 훅을 끝까지 돌린다.
# 견본에 고정된 원격 doccheck 버전과 로컬 제품 문서 훅을 함께 검증한다.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
SAMPLE="$TMP/sample"
STEP="준비"
trap 'rc=$?; if [ "$rc" -ne 0 ]; then echo "e2e: 실패 - 단계: $STEP"; fi; rm -rf "$TMP"' EXIT

cp -R "$REPO/work-repo" "$SAMPLE"
cd "$SAMPLE" || exit 1
git init -q
git config user.email e2e@example.com
git config user.name e2e

# 깨끗한 견본은 통과해야 한다.
STEP="깨끗한 견본에서 pre-commit 실행"
git add -A
out="$(pre-commit run --all-files 2>&1)" && rc=0 || rc=$?
echo "$out"
[ "$rc" -eq 0 ] || exit 1
# 통과한 훅의 출력도 보여야 한다(조용히 건너뜀 방지).
STEP="건너뜀 줄이 보이는지"
grep -q '건너뜀 \[sources\]: records_path 없음' <<<"$out" || exit 1

# 로컬 제품 검사는 원격 doccheck의 고정 버전과 독립적으로 동작한다.
STEP="고정 버전에서 제품 정본과 로컬 훅 검사"
for file in definition prd features domain architecture roadmap; do
  mv "docs/$file.md" "$TMP/$file.md"
  out="$(pre-commit run product-docs --all-files 2>&1)" && rc=0 || rc=$?
  [ "$rc" -eq 1 ] || exit 1
  grep -q "docs/$file.md" <<<"$out" || exit 1
  mv "$TMP/$file.md" "docs/$file.md"
done
cp docs/prd.md "$TMP/prd.bak"
python3 - <<'PY2'
from pathlib import Path
p = Path('docs/prd.md')
s = p.read_text()
s = s.replace('사용자는 주소와 제목을 입력해 저장하고 목록에서 제목을 확인한 뒤 해당 주소를 열어요.', '미정')
p.write_text(s)
PY2
out="$(pre-commit run product-docs --all-files 2>&1)" && rc=0 || rc=$?
[ "$rc" -eq 1 ] || exit 1
cp "$TMP/prd.bak" docs/prd.md
cp AGENTS.md "$TMP/AGENTS.product.bak"
python3 - <<'PY2'
from pathlib import Path
p = Path('AGENTS.md')
p.write_text(p.read_text().replace('(docs/prd.md)', '(docs/missing.md)'))
PY2
out="$(pre-commit run product-docs --all-files 2>&1)" && rc=0 || rc=$?
[ "$rc" -eq 1 ] || exit 1
cp "$TMP/AGENTS.product.bak" AGENTS.md

# lychee와 markdownlint-cli2는 문서 자리만 검사한다. 코드 안 시험용 문서·문자열은 건너뛴다.
STEP="lychee·markdownlint가 문서 자리 밖을 건너뛰는지"
mkdir -p src/test
printf '#제목\n\n[x](./없음.md)\n' > src/test/sample.md
printf 'const s = "file:///없음/a.txt";\n' > src/test/a.test.js
git add -A
for h in lychee markdownlint-cli2; do
  out="$(pre-commit run "$h" --all-files 2>&1)" && rc=0 || rc=$?
  echo "$out"
  [ "$rc" -eq 0 ] || exit 1
done
STEP="lychee·markdownlint가 루트 AGENTS.md·README.md와 구성요소 README를 검사하는지"
cp AGENTS.md "$TMP/AGENTS.bak"
cp README.md "$TMP/README.bak"
printf '\n#제목\n\n[x](./없음-agents.md)\n' >> AGENTS.md
printf '\n#제목\n\n[x](./없음-readme.md)\n' >> README.md
mkdir -p svc
printf '#제목\n\n[x](./없음-svc.md)\n' > svc/README.md
git add -A
for h in lychee markdownlint-cli2; do
  out="$(pre-commit run "$h" --all-files 2>&1)" && rc=0 || rc=$?
  echo "$out"
  [ "$rc" -eq 1 ] || exit 1
  # 위반 보고 줄만 센다: lychee는 '[<경로>]:', markdownlint-cli2는 '<경로>:<줄>:'로 시작한다.
  # 줄 첫머리에 맞춰 svc/README.md가 루트 README.md로 세지지 않게 한다.
  for f in AGENTS.md README.md svc/README.md; do
    if [ "$h" = lychee ]; then pat="^\\[$f\\]:"; else pat="^$f:[0-9]+:"; fi
    grep -Eq "$pat" <<<"$out" || { echo "e2e: $h 출력에 $f 위반 보고가 없어요"; exit 1; }
  done
  ! grep -q 'src/test/' <<<"$out" || exit 1
done
cp "$TMP/AGENTS.bak" AGENTS.md
cp "$TMP/README.bak" README.md
rm -rf src svc
git add -A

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

STEP="끝"
echo "e2e: 통과"
