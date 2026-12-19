#!/usr/bin/env bash
# 安装本仓库脚本的依赖（acorn 做静态检查，playwright-core 做手机视口冒烟和出图）
# 用法：bash shared/scripts/setup.sh
set -euo pipefail
cd "$(dirname "$0")/.tools"
npm install --no-audit --no-fund
# playwright-core 不自带浏览器：优先用本机 Chrome；没有就装一个 Chromium
node -e "
const { chromium } = require('playwright-core');
chromium.launch().then(b => { console.log('✓ 浏览器可用'); return b.close(); })
  .catch(() => chromium.launch({ channel: 'chrome' }).then(b => { console.log('✓ 使用本机 Chrome'); return b.close(); })
  .catch(() => { console.log('… 没找到浏览器，安装 Chromium'); require('child_process').execSync('npx playwright-core install chromium', { stdio: 'inherit' }); }));
"
