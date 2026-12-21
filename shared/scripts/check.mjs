#!/usr/bin/env node
/* 小工具产物静态合规检查（对照 platform/spec-checklist.md）
 * 用法：node shared/scripts/check.mjs <build-dir>
 * 退出码：有 ERROR 时为 1
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const acorn = require('./.tools/node_modules/acorn');

const root = process.argv[2];
if (!root || !fs.existsSync(root)) {
  console.error('用法：node shared/scripts/check.mjs <build-dir>');
  process.exit(2);
}

// .mp3 / .m4a：2026-12-21 真机实测包内音频能上传、过预览检测、iOS 能播（data:/blob: 被 CSP 拦）
const ALLOWED = new Set(['.html', '.css', '.js', '.json', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.woff', '.woff2', '.mp3', '.m4a']);
const errors = [];
const warns = [];
const ok = [];

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) { errors.push(`符号链接：${path.relative(root, p)}`); continue; }
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const files = walk(root);
const rel = (p) => path.relative(root, p).split(path.sep).join('/');

// 1. 入口与文件类型
const htmls = files.filter((f) => f.endsWith('.html'));
if (!fs.existsSync(path.join(root, 'index.html'))) errors.push('根目录缺少 index.html');
// 模板占位符没替换（例如结果图落款还是「你的小红书号」）：示例工程可用 ALLOW_PLACEHOLDER=1 放行
for (const f of files) {
  if (!/\.(html|js|json|css)$/.test(f)) continue;
  const s = fs.readFileSync(f, 'utf8');
  if (/你的小红书号|工具名（≤14 字）|your-tool-slug/.test(s)) {
    (process.env.ALLOW_PLACEHOLDER ? warns : errors).push(`模板占位符未替换（落款 / 工具名）：${path.relative(root, f)}`);
  }
}
if (htmls.length !== 1) errors.push(`HTML 文件应只有 1 个（实际 ${htmls.length}）`);
for (const f of files) {
  const ext = path.extname(f).toLowerCase();
  const base = path.basename(f);
  if (base.startsWith('.')) errors.push(`隐藏文件：${rel(f)}`);
  else if (!ALLOWED.has(ext)) errors.push(`不在白名单的文件类型：${rel(f)}`);
  if (/\.map$|node_modules|\.git\//.test(rel(f))) errors.push(`不应打包：${rel(f)}`);
}
ok.push(`文件 ${files.length} 个，类型均在白名单内`);

// 2. HTML 规则
const htmlPath = path.join(root, 'index.html');
if (fs.existsSync(htmlPath)) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  if (!/^<!DOCTYPE html>/i.test(html.trim())) errors.push('index.html 缺少 <!DOCTYPE html>');
  if (!/<html[^>]*lang="zh-CN"/i.test(html)) warns.push('index.html 未设置 lang="zh-CN"');
  if (!/<meta[^>]+charset="?utf-8/i.test(html)) errors.push('index.html 缺少 UTF-8 charset');
  const vp = html.match(/<meta[^>]+name="viewport"[^>]*>/i);
  if (!vp) errors.push('缺少 viewport meta');
  else if (!/width=device-width/.test(vp[0]) || !/viewport-fit=cover/.test(vp[0])) errors.push('viewport 需包含 width=device-width 与 viewport-fit=cover');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const s of scripts) {
    const attrs = s[1];
    if (s[2].trim()) errors.push('存在内联 <script> 内容');
    if (/type\s*=\s*"?module/i.test(attrs)) errors.push('存在 type="module" 脚本');
    const src = attrs.match(/src\s*=\s*"([^"]+)"/i);
    if (!src) errors.push('存在无 src 的 <script>');
    else if (!src[1].startsWith('./')) errors.push(`脚本应使用 ./ 相对路径：${src[1]}`);
    else if (!fs.existsSync(path.join(root, src[1]))) errors.push(`脚本不存在：${src[1]}`);
  }
  if (/\son[a-z]+\s*=\s*["']/i.test(html.replace(/<script[\s\S]*?<\/script>/gi, ''))) errors.push('存在行内事件属性（onclick= 等）');
  if (/javascript:/i.test(html)) errors.push('存在 javascript: URI');
  if (/<base\b/i.test(html)) errors.push('存在 <base>');
  if (/<(iframe|object|embed)\b/i.test(html)) errors.push('存在 iframe/object/embed');
  if (/http-equiv\s*=\s*"?Content-Security-Policy/i.test(html)) errors.push('不要自建 CSP meta');
  if (/target\s*=\s*"_blank"/i.test(html)) errors.push('存在 target="_blank"');
  if (/<form\b/i.test(html)) warns.push('存在 <form>，确认已阻止提交跳转');
  if (/(src|href)\s*=\s*"(https?:)?\/\//i.test(html)) errors.push('HTML 引用了外部资源');
  if (/(src|href)\s*=\s*"\/(?!\/)/i.test(html)) errors.push('HTML 使用了根绝对路径');
  // 首屏：去掉 script 后仍有可见文字
  const body = (html.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [, ''])[1]
    .replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, '').replace(/\s+/g, '');
  if (body.length < 20) errors.push('JS 执行前首屏几乎没有可见内容');
  else ok.push(`静态首屏可见文字 ${body.length} 字`);
}

// 3. JS：ES2017 语法 + 禁用能力扫描
const FORBIDDEN = [
  [/\bfetch\s*\(/, 'fetch('], [/XMLHttpRequest/, 'XMLHttpRequest'], [/new\s+WebSocket\s*\(/, 'WebSocket'],
  [/new\s+EventSource\s*\(/, 'EventSource'], [/RTCPeerConnection/, 'WebRTC'], [/navigator\.geolocation/, 'navigator.geolocation'],
  [/navigator\.clipboard/, '剪贴板'], [/execCommand\s*\(\s*['"](copy|cut|paste)/, 'execCommand 剪贴板'],
  [/navigator\.(bluetooth|usb|hid|serial)/, '硬件连接'], [/navigator\.(getBattery|connection|credentials|locks)\b/, '设备/凭据信息'],
  [/enumerateDevices|getDisplayMedia/, '媒体设备枚举/屏幕共享'], [/navigator\.storage\.persist|serviceWorker\.register/, '持久化/SW'],
  [/new\s+(Shared)?Worker\s*\(/, 'Worker'], [/new\s+(Accelerometer|Gyroscope|Magnetometer)\s*\(/, 'Web 传感器'],
  [/devicemotion|deviceorientation|DeviceMotionEvent|DeviceOrientationEvent/, '设备运动/朝向'],
  [/requestFullscreen/, 'requestFullscreen'], [/\beval\s*\(/, 'eval('], [/new\s+Function\s*\(/, 'new Function('],
  [/WebAssembly\./, 'WebAssembly'], [/window\.open\s*\(/, 'window.open'], [/window\.prompt\s*\(|\bprompt\s*\(/, 'prompt'],
  [/location\.(href\s*=|assign\s*\(|replace\s*\()/, '页面跳转'], [/\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|document\.cookie/, '浏览器存储（应使用容器 Storage）'],
  [/https?:\/\/(?!www\.w3\.org)/, '外部 URL'], [/\bimport\s*\(|^\s*import\s|^\s*export\s/m, 'ES module 语法'],
];
let jsTotal = 0;
for (const f of files.filter((x) => x.endsWith('.js'))) {
  const code = fs.readFileSync(f, 'utf8');
  jsTotal += code.length;
  try {
    acorn.parse(code, { ecmaVersion: 2017, sourceType: 'script' });
  } catch (e) {
    errors.push(`${rel(f)} 不符合 ES2017：${e.message}`);
  }
  const stripped = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  for (const [re, name] of FORBIDDEN) if (re.test(stripped)) errors.push(`${rel(f)} 命中禁用能力：${name}`);
  for (const api of ['replaceAll', '.at(', 'structuredClone', 'Object.hasOwn', '?.', '??']) {
    if (stripped.includes(api)) warns.push(`${rel(f)} 使用了 Chrome 61 之后的能力：${api}（需检测或替换）`);
  }
}
ok.push('JS 均可按 ES2017 解析，未命中禁用能力扫描清单');

// 4. CSS：外部资源与需要回退的现代能力
const cssSources = files.filter((f) => f.endsWith('.css')).map((f) => [rel(f), fs.readFileSync(f, 'utf8')]);
if (fs.existsSync(htmlPath)) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) cssSources.push(['index.html <style>', m[1]]);
}
for (const [name, css] of cssSources) {
  if (/url\(\s*['"]?(https?:)?\/\//i.test(css)) errors.push(`${name} 引用了外部资源`);
  if (/@import\s+url\(\s*['"]?https?:/i.test(css)) errors.push(`${name} @import 外部样式`);
  for (const [re, label] of [[/(^|[;{\s])gap\s*:/m, 'flex gap'], [/aspect-ratio/, 'aspect-ratio'], [/\bclamp\(|\bmin\(|\bmax\(/, 'clamp/min/max'],
    [/:has\(/, ':has()'], [/@container/, '@container'], [/\b\d+(dvh|svh|lvh)\b/, '动态视口单位'], [/\binset\s*:/, 'inset'],
    [/backdrop-filter/, 'backdrop-filter'], [/color-mix\(|oklch\(|oklab\(/, '现代颜色']]) {
    if (re.test(css)) warns.push(`${name} 使用了 ${label}，确认有 Chrome 61 回退`);
  }
}

// 5. 体积
let textTotal = 0;
for (const f of files) {
  const size = fs.statSync(f).size;
  if (/\.(html|css|js|json)$/.test(f)) {
    textTotal += size;
    if (size > 2 * 1024 * 1024) warns.push(`${rel(f)} 超过 2 MiB`);
  }
  const txt = /\.(html|css|js|json)$/.test(f) ? fs.readFileSync(f, 'utf8') : '';
  for (const m of txt.matchAll(/data:[a-z]+\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=]{1000,})/g)) {
    const bytes = Math.floor(m[1].length * 3 / 4);
    if (bytes > 1024 * 1024) errors.push(`${rel(f)} 单条 Base64 超过 1 MiB`);
    else if (bytes > 100 * 1024) warns.push(`${rel(f)} 单条 Base64 超过 100 KiB`);
  }
}
if (textTotal > 5 * 1024 * 1024) warns.push('文本文件合计超过 5 MiB');
ok.push(`文本合计 ${(textTotal / 1024).toFixed(1)} KiB`);

for (const s of ok) console.log(`OK    ${s}`);
for (const w of warns) console.log(`WARN  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`\n静态检查：${errors.length} 个错误，${warns.length} 个警告`);
process.exit(errors.length ? 1 : 0);
