#!/usr/bin/env bash
# 小工具打包：组装 → 静态检查 → Skill 审计 → 压缩 → ZIP 自检 → 摘要
# 用法：在仓库根目录执行 shared/scripts/pack.sh tools/<slug> [version]   （参数是工具目录路径，不是 slug）
# 约定：tools/<slug>/src 为源码；shared/lib 中被 index.html 引用的文件自动拷入；产物在 tools/<slug>/dist/
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TOOL="$(cd "$1" && pwd)"
SLUG="$(basename "$TOOL")"
VER="${2:-$(date +%Y%m%d-%H%M)}"
BUILD="$TOOL/dist/build"
ZIP="$TOOL/dist/${SLUG}-v${VER}.zip"
# 官方 minitool-zip-builder Skill 自带审计脚本；按常见 Agent 的技能目录查找，也可用 MINITOOL_SKILL_DIR 指定
SKILL_AUDIT=""
for d in "${MINITOOL_SKILL_DIR:-}" "$ROOT/.agents/skills/minitool-zip-builder" "$ROOT/.claude/skills/minitool-zip-builder" \
         "$HOME/.agents/skills/minitool-zip-builder" "$HOME/.claude/skills/minitool-zip-builder" \
         "$HOME/.codex/skills/minitool-zip-builder" "$HOME/.cursor/skills/minitool-zip-builder" \
         "$HOME/.gemini/config/skills/minitool-zip-builder"; do
  if [ -n "$d" ] && [ -f "$d/scripts/audit_artifact.mjs" ]; then SKILL_AUDIT="$d/scripts/audit_artifact.mjs"; break; fi
done
if [ -z "$SKILL_AUDIT" ]; then
  FOUND="$(find "$ROOT" "$HOME/.agents" "$HOME/.claude" "$HOME/.codex" "$HOME/.cursor" -path '*minitool-zip-builder/scripts/audit_artifact.mjs' 2>/dev/null | head -1 || true)"
  SKILL_AUDIT="$FOUND"
fi
[ -n "$SKILL_AUDIT" ] || { echo "ERROR 找不到官方 minitool-zip-builder Skill（先按 pipeline/00-setup.md 安装，或设置 MINITOOL_SKILL_DIR）"; exit 1; }

echo "== 组装 $SLUG v$VER"
rm -rf "$BUILD"
mkdir -p "$BUILD"
# 只拷贝运行时文件（排除隐藏文件）
(cd "$TOOL/src" && find . -type f ! -name '.*' -print0 | while IFS= read -r -d '' f; do mkdir -p "$BUILD/$(dirname "$f")"; cp "$f" "$BUILD/$f"; done)
# 共享库：index.html 引用了且源码目录没有的，从 shared/lib 拷入
for src in $(grep -oE 'src="\./[^"]+\.js"' "$TOOL/src/index.html" | sed -E 's/src="\.\/(.*)"/\1/'); do
  if [ ! -f "$BUILD/$src" ] && [ -f "$ROOT/shared/lib/$src" ]; then cp "$ROOT/shared/lib/$src" "$BUILD/$src"; echo "   + shared/lib/$src"; fi
done

echo "== 静态检查"
case "$TOOL" in "$ROOT"/examples/*) export ALLOW_PLACEHOLDER=1;; esac
node "$ROOT/shared/scripts/check.mjs" "$BUILD"

echo "== Skill 审计（目录）"
node "$SKILL_AUDIT" "$BUILD"

echo "== 压缩"
rm -f "$ZIP"
(cd "$BUILD" && zip -q -X -r "$ZIP" . -x '.*' '*/.*')

echo "== ZIP 自检"
node "$SKILL_AUDIT" "$ZIP"
unzip -tq "$ZIP"
LIST="$(unzip -Z1 "$ZIP")"
echo "$LIST" | grep -qx 'index.html' || { echo "ERROR 根目录没有 index.html"; exit 1; }
if echo "$LIST" | grep -qE '(^/|\.\./)'; then echo "ERROR 存在绝对路径或 .. 路径"; exit 1; fi
DUP="$(echo "$LIST" | sort | uniq -d)"; [ -z "$DUP" ] || { echo "ERROR 重复条目：$DUP"; exit 1; }
COUNT="$(echo "$LIST" | grep -c .)"
ZSIZE="$(wc -c < "$ZIP" | tr -d ' ')"
USIZE="$(unzip -l "$ZIP" | tail -1 | awk '{print $1}')"
[ "$COUNT" -le 2000 ] || { echo "ERROR 条目超过 2000"; exit 1; }
[ "$ZSIZE" -le 10485760 ] || { echo "ERROR ZIP 超过 10 MiB"; exit 1; }
[ "$USIZE" -le 31457280 ] || { echo "ERROR 解压超过 30 MiB"; exit 1; }

echo
echo "== 摘要"
echo "产物：$ZIP"
KIB="$(awk -v s="$ZSIZE" 'BEGIN{printf "%.1f", s/1024}')"
echo "ZIP 大小：$ZSIZE 字节（$KIB KiB）· 解压 $USIZE 字节 · 条目 $COUNT"
echo "文件："; echo "$LIST" | sed 's/^/  /'
