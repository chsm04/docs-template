#!/usr/bin/env bash
# 이 템플릿의 doccheck 사본을 적용 레포의 scripts/doccheck/에 넣거나 새 버전으로 바꾼다.
# 사용: bash path/to/docs-template/scripts/install-doccheck.sh <work|records> [적용 레포 경로, 기본 .]
#
# 기존 사본에 커밋 안 된 변경(추적 안 된 파일, 무시된 파일 포함)이 있으면 아무것도 바꾸지 않고 멈춘다.
# 커밋된 사본만 바꾸므로, 바꾼 뒤 'git diff -- scripts/doccheck'로 차이를 보고
# 'git restore -- scripts/doccheck'로 되돌릴 수 있다.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
fail() { echo "install-doccheck: $*" >&2; exit 1; }

kind="${1:-}"
case "$kind" in
  work | records) ;;
  *) echo "사용: install-doccheck.sh <work|records> [적용 레포 경로]" >&2; exit 2 ;;
esac
[ -d "${2:-.}" ] || fail "적용 레포 경로가 디렉터리가 아니에요: ${2:-.}"
target="$(cd "${2:-.}" && pwd -P)"
src="$REPO/$kind-repo/scripts/doccheck"

top="$(git -C "$target" rev-parse --show-toplevel 2>/dev/null)" || fail "git 레포가 아니에요: $target"
[ "$(cd "$top" && pwd -P)" = "$target" ] || fail "레포 최상위 경로를 줘요: $top"
[ "$target" != "$(cd "$REPO" && pwd -P)" ] || fail "템플릿 레포 자신에는 설치하지 않아요"

node "$REPO/scripts/vendor-doccheck.mjs" --check || fail "템플릿의 사본이 원본과 달라요. 템플릿에서 'npm run vendor'를 먼저 해요"

dest="$target/scripts/doccheck"
old_ver="없음"
if [ -e "$dest" ] || [ -L "$dest" ]; then
  [ -d "$dest" ] && [ ! -L "$dest" ] || fail "scripts/doccheck가 폴더가 아니에요. 직접 확인하고 옮겨요"
  changes="$(git -C "$target" status --porcelain --untracked-files=all --ignored -- scripts/doccheck)"
  if [ -n "$changes" ]; then
    echo "$changes" >&2
    fail "scripts/doccheck에 커밋 안 된 변경이 있어요. 커밋하거나 되돌린 뒤 다시 실행해요. 아무것도 바꾸지 않았어요"
  fi
  old_ver="$(node -p "require(process.argv[1]).version" "$dest/package.json" 2>/dev/null || echo "알 수 없음")"
fi
new_ver="$(node -p "require(process.argv[1]).version" "$src/package.json")"

# 새 사본을 옆 임시 폴더에 다 만든 뒤 바꿔 끼운다.
mkdir -p "$target/scripts"
tmp="$(mktemp -d "$target/scripts/.doccheck-new-XXXXXX")"
old="${tmp/.doccheck-new-/.doccheck-old-}"
trap 'rm -rf "$tmp"' EXIT
cp -R "$src/." "$tmp/"
if [ -d "$dest" ]; then
  mv "$dest" "$old"
  if ! mv "$tmp" "$dest"; then
    mv "$old" "$dest"
    fail "새 사본을 넣지 못해 기존 사본으로 되돌렸어요"
  fi
  rm -rf "$old"
else
  mv "$tmp" "$dest"
fi

echo "doccheck: $old_ver -> $new_ver ($dest)"
git -C "$target" status --short -- scripts/doccheck

# 설정은 고치지 않는다. 템플릿과 다른 곳만 알려 준다.
cfg="$target/.pre-commit-config.yaml"
want="$(grep -m1 'additional_dependencies:' "$REPO/$kind-repo/.pre-commit-config.yaml" | sed 's/^ *//')"
if [ ! -f "$cfg" ]; then
  echo "확인할 것: .pre-commit-config.yaml이 없어요. 템플릿의 $kind-repo/.pre-commit-config.yaml을 복사해요." >&2
else
  if grep -q 'github.com/chsm04/docs-template' "$cfg"; then
    echo "확인할 것: .pre-commit-config.yaml에 docs-template 원격 항목이 남아 있어요. 템플릿의 'repo: local' doccheck 항목으로 바꿔요." >&2
  fi
  if ! grep -qF "$want" "$cfg"; then
    echo "확인할 것: doccheck 훅의 의존성을 템플릿과 같게 해요: $want" >&2
  fi
fi
