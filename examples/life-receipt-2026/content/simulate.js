#!/usr/bin/env node
/* 2026 人生小票 · 分布模拟 + 生成 src/data.js
 *
 *   node content/simulate.js            打印分布
 *   node content/simulate.js --write    同时把 receipt.json + 稀有度写进 src/data.js
 *   node content/simulate.js --n 400000 抽样次数
 *
 * 题目组合太多无法穷举，用均匀随机作答抽样（多选题先均匀取选几项，再均匀取子集）。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'receipt.json'), 'utf8'));
data.rarity = {};
const L = require(path.join(ROOT, 'src/logic.js'));
const M = require(path.join(ROOT, 'src/model.js'));

const args = process.argv.slice(2);
const N = Number(args[args.indexOf('--n') + 1]) || 300000;
const WRITE = args.includes('--write');

// 可复现的随机数
let s0 = 20261231;
function rand() {
  s0 = (s0 + 0x6D2B79F5) >>> 0;
  let t = s0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (n) => Math.floor(rand() * n);

function randomAnswers() {
  const n = L.count(data);
  const out = [];
  for (let qi = 0; qi < n; qi++) {
    const q = L.question(data, qi);
    const len = L.options(data, qi).length;
    if (q.type === 'multi') {
      const k = 1 + ri(q.max);
      const pool = [...Array(len).keys()];
      const pick = [];
      for (let j = 0; j < k; j++) pick.push(pool.splice(ri(pool.length), 1)[0]);
      out.push(pick.sort((a, b) => a - b));
    } else {
      out.push(ri(len));
    }
  }
  return out;
}

// ---------- 静态检查 ----------
const problems = [];
const maxD = Object.fromEntries(data.dims.map((k) => [k, 0]));
data.questions.forEach((q, i) => {
  const per = Object.fromEntries(data.dims.map((k) => [k, 0]));
  q.opts.forEach((o, oi) => {
    for (const [k, v] of Object.entries(o.d || {})) {
      if (!data.dims.includes(k)) problems.push(`${q.id}#${oi} 未知维度 ${k}`);
      per[k] = Math.max(per[k], v);
    }
    const lim = q.type === 'multi' || q.opts.length > 7 ? 8 : 16;
    if ([...o.t].length > lim) problems.push(`${q.id}#${oi} 按钮超长(${[...o.t].length}>${lim})：${o.t}`);
    if ([...String(o.item).replace('{mainItem}', '主线 · 多线程')].length > 12) problems.push(`${q.id}#${oi} 商品名超长：${o.item}`);
    if (o.note && [...o.note].length > 6) problems.push(`${q.id}#${oi} 备注超长：${o.note}`);
    if (o.why && [...o.why].length > 12) problems.push(`${q.id}#${oi} why 超长：${o.why}`);
    if (o.label && [...o.label].length > 8) problems.push(`${q.id}#${oi} label 超长：${o.label}`);
    if (!o.note) problems.push(`${q.id}#${oi} 缺备注`);
    if (o.amt) problems.push(`${q.id}#${oi} 还留着金额字段`);
  });
  // 多选题按最多选 max 项计最大值（近似：取单项最大 × max）
  for (const k of data.dims) maxD[k] += q.type === 'multi' ? per[k] * q.max : per[k];
  if (q.opts.length > 10) problems.push(`${q.id} 选项超过 10 个，答案编码不支持`);
});
const keys = Object.keys(data.identities);
const names = new Set();
for (const [k, v] of Object.entries({ ...data.identities, ...data.hidden })) {
  if (names.has(v.name)) problems.push(`身份重名：${v.name}`);
  names.add(v.name);
  if (v.best && !data.identities[v.best]) problems.push(`${k} best 指向不存在：${v.best}`);
  if (v.rival && !data.identities[v.rival]) problems.push(`${k} rival 指向不存在：${v.rival}`);
  if ([...v.line].length > 48) problems.push(`${k} line 超长(${[...v.line].length})`);
  if (!v.traits || v.traits.length !== 3) problems.push(`${k} traits 不是 3 个`);
}
if (keys.length !== data.dims.length * (data.dims.length - 1)) problems.push(`常规身份数量 ${keys.length} ≠ 30`);
const allTags = new Set();
for (let qi = 0; qi < L.count(data); qi++) L.options(data, qi).forEach((o) => { (o.tags || []).forEach((t) => allTags.add(t)); if (o.flag) allTags.add(o.flag); });
data.pride.forEach((r, i) => {
  [...(r.all || []), ...(r.any || []), ...(r.not || [])].forEach((t) => { if (!allTags.has(t)) problems.push(`pride#${i} 引用了不存在的 tag：${t}`); });
  if ([...r.text].length > 34) problems.push(`pride#${i} 超长(${[...r.text].length})：${r.text}`);
});

// ---------- 第一遍：随机作答的期望得分 → 归一化系数 ----------
{
  const sum = Object.fromEntries(data.dims.map((k) => [k, 0]));
  const M0 = 100000;
  for (let i = 0; i < M0; i++) {
    const sc = L.score({ ...data, norm: null }, randomAnswers());
    for (const k of data.dims) sum[k] += sc.dims[k];
  }
  data.norm = Object.fromEntries(data.dims.map((k) => [k, Math.round((sum[k] / M0) * 100) / 100]));
  console.log('随机作答期望得分（归一化系数）：', data.norm);
}

// ---------- 抽样 ----------
const idCount = {};
const ratingCount = {};
const prideCount = {};
let fallbackPride = 0;
let noReason = 0;
let reasonsLen = 0;
let noLabel = 0;
for (let i = 0; i < N; i++) {
  const a = randomAnswers();
  const sc = L.score(data, a);
  const key = L.identityKey(data, sc);
  idCount[key] = (idCount[key] || 0) + 1;
  const r = L.rating(data, sc).key;
  ratingCount[r] = (ratingCount[r] || 0) + 1;
  if (i < 60000) {
    const m = M.build(data, L, a, 12345678 + i);
    prideCount[m.pride] = (prideCount[m.pride] || 0) + 1;
    if (data.pride.find((p) => p.text === m.pride && !p.p)) fallbackPride++;
    if (!m.reasons.length) noReason++;
    reasonsLen += m.reasons.length;
    if (!m.label) noLabel++;
    // 往返编码
    const back = L.decode(data, L.encode(a));
    if (JSON.stringify(back) !== JSON.stringify(a)) problems.push('编码往返失败：' + L.encode(a));
  }
}
const pct = (c) => Math.round((c / N) * 1000) / 10;

console.log('\n维度最大可得分（近似）：', maxD);
console.log('\n身份分布（%）：');
const rows = Object.entries(idCount).sort((a, b) => b[1] - a[1]);
for (const [k, c] of rows) {
  const id = L.identity(data, k);
  console.log(`  ${k.padEnd(6)} ${id.name.padEnd(8, '　')} ${String(pct(c)).padStart(5)}%`);
}
const missing = [...keys, ...Object.keys(data.hidden)].filter((k) => !idCount[k]);
if (missing.length) console.log('  ⚠ 从未出现：', missing.join(', '));
console.log('\n评级分布（%）：', Object.fromEntries(data.ratings.map((r) => [r.key, pct(ratingCount[r.key] || 0)])));
const S = Math.min(N, 60000);
console.log(`\n店长备注：${Object.keys(prideCount).length} 种被命中 / 共 ${data.pride.length} 条；兜底占 ${(fallbackPride / S * 100).toFixed(1)}%`);
const unusedPride = data.pride.filter((p) => !prideCount[p.text]).map((p) => p.text);
if (unusedPride.length) console.log('  从未命中：\n   - ' + unusedPride.join('\n   - '));
console.log(`判定依据：平均 ${(reasonsLen / S).toFixed(2)} 条，空的占 ${(noReason / S * 100).toFixed(2)}%；专属标签缺失 ${(noLabel / S * 100).toFixed(1)}%`);

if (problems.length) {
  console.log('\n问题：');
  [...new Set(problems)].slice(0, 60).forEach((p) => console.log('  ✗ ' + p));
} else {
  console.log('\n静态检查：通过');
}

if (WRITE) {
  const rarity = {};
  for (const [k, c] of Object.entries(idCount)) rarity[k] = Math.max(0.1, pct(c));
  const out = { ...data, rarity };
  const js = '/* 由 content/simulate.js --write 从 content/receipt.json 生成，请勿手改 */\n' +
    'window.RECEIPT_DATA = ' + JSON.stringify(out) + ';\n';
  fs.writeFileSync(path.join(ROOT, 'src/data.js'), js);
  console.log(`\n已写入 src/data.js（${(js.length / 1024).toFixed(1)} KB）`);
}
process.exitCode = problems.length ? 1 : 0;
