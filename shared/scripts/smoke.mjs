#!/usr/bin/env node
/* 手机视口冒烟测试（Chromium 无头，仅作冒烟，不能替代创服模拟器与真机验收）
 * 用法：node shared/scripts/smoke.mjs <build-dir> <out-dir> <tool-test.mjs>
 * tool-test.mjs 导出 async function play(page, ctx) 与可选 mockXhs 选项，跑每个工具自己的流程
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('./.tools/node_modules/playwright-core');

const [buildDir, outDir, testFile] = process.argv.slice(2);
if (!buildDir || !outDir || !testFile) {
  console.error('用法：node shared/scripts/smoke.mjs <build-dir> <out-dir> <tool-test.mjs>');
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });
const url = pathToFileURL(path.resolve(buildDir, 'index.html')).href;
const test = await import(pathToFileURL(path.resolve(testFile)).href);

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x740', width: 360, height: 740 },
  { name: '375x667', width: 375, height: 667 },
  { name: '390x844', width: 390, height: 844 },
];

// 模拟容器：版本号、Storage、存图、评论、振动、窗口信息、分享；调用记录在 window.__calls
function mockScript(opts) {
  return `(() => {
    const store = {};
    const calls = [];
    window.__calls = calls;
    const ok = (name, extra) => (args) => { calls.push({ name, args }); return Promise.resolve(Object.assign({ errMsg: name + ':ok' }, extra ? extra(args) : {})); };
    window.xhs = {
      launchOptions: { miniToolEnv: { buildVersion: 9560000 } ${opts.snapshot ? `, miniToolSnapshotInfo: ${JSON.stringify(JSON.stringify(opts.snapshot))}` : ''} },
      miniTool: {
        getLaunchOptions: ok('getLaunchOptions'),
        setStorage: (a) => { calls.push({ name: 'setStorage', args: a }); store[a.key] = a.data; return Promise.resolve({ errMsg: 'setStorage:ok' }); },
        getStorage: (a) => { calls.push({ name: 'getStorage', args: a }); return Promise.resolve({ errMsg: 'getStorage:ok', data: store[a.key] || '' }); },
        writeTempFile: ok('writeTempFile', () => ({ filePath: 'xhsfile://tmp/receipt.png' })),
        saveImageToPhotosAlbum: ok('saveImageToPhotosAlbum'),
        interactionOpenApi: ok('interactionOpenApi', () => ({ routed: true, savedToAlbum: true })),
        vibrateShort: ok('vibrateShort'), vibrateLong: ok('vibrateLong'),
        share: ok('share'),
        getWindowInfo: ok('getWindowInfo', () => ({ windowWidth: innerWidth, windowHeight: innerHeight, safeArea: { top: 44, left: 0, right: innerWidth, bottom: innerHeight - 34, width: innerWidth, height: innerHeight - 78 },
          menuButtons: { capsule: { left: innerWidth - 95, top: 50, right: innerWidth - 8, bottom: 82, width: 87, height: 32 }, back: null, me: null, share: null } })),
      },
    };
  })();`;
}

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const report = [];
let failed = 0;

async function run(vp, mode, extra = {}) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    javaScriptEnabled: mode !== 'nojs', locale: 'zh-CN',
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) errs.push('network: ' + r.url()); });
  if (mode === 'mock') await page.addInitScript(mockScript(extra));
  await page.goto(url);
  const tag = `${vp.name}-${mode}${extra.tag ? '-' + extra.tag : ''}`;
  const shot = (name) => page.screenshot({ path: path.join(outDir, `${tag}-${name}.png`) });
  const checks = [];
  const check = (cond, msg) => { checks.push((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) failed++; };
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  try {
    await test.play(page, { mode, vp, shot, check, overflow, extra });
  } catch (e) {
    check(false, '流程异常：' + e.message.split('\n')[0]);
    await shot('error').catch(() => {});
  }
  check(errs.length === 0, '无报错/无外网请求' + (errs.length ? '：' + errs.slice(0, 3).join(' | ') : ''));
  report.push(`[${tag}]\n  ` + checks.join('\n  '));
  await ctx.close();
}

for (const vp of VIEWPORTS) {
  await run(vp, 'browser');
  await run(vp, 'mock');
  await run(vp, 'nojs');
}
if (test.extraRuns) for (const r of test.extraRuns) await run(VIEWPORTS[r.vp || 1], 'mock', r);

await browser.close();
console.log(report.join('\n'));
console.log(`\n冒烟结果：${failed ? failed + ' 项失败' : '全部通过'}（截图：${outDir}）`);
process.exit(failed ? 1 : 0);
