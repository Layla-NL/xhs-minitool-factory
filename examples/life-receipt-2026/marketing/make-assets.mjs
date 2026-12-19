// 生成发布素材：图标（1:1）、封面（3:4）、笔记配图（3:4 样例小票）
// 用法：node examples/life-receipt-2026/marketing/make-assets.mjs
// 依赖 dist/build（先 pack），playwright-core 在 shared/scripts/.tools
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const build = path.resolve(here, '../dist/build');
const out = path.resolve(here, 'assets');
fs.mkdirSync(out, { recursive: true });
const require = createRequire(path.join(root, 'shared/scripts/'));
const { chromium } = require('./.tools/node_modules/playwright-core');

// 样例答案（编码同 logic.encode 前的数组形式）
const SAMPLES = [
  { file: 'note-3-sample.png', answers: [0, 2, [2, 5], [1], 2, 0, 0, [0, 1], [4, 5], 6, 1], seed: 47190386 },
  { file: 'note-4-sample.png', answers: [0, 1, [0, 7], [3, 5], 1, 1, 5, [1, 6], [2, 7], 5, 1], seed: 83526174 },
  { file: 'note-5-sample.png', answers: [1, 3, [0, 8], [7], 0, 4, 8, [4], [3, 9], 5, 4], seed: 61204957 },
  { file: 'note-6-hidden.png', answers: [0, 0, [1], [0], 2, 0, 6, [1], [0, 1, 2], 0, 0], seed: 29873140 }
];

const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
const p = await b.newPage();
await p.goto(pathToFileURL(path.join(build, 'index.html')).href);
await p.waitForTimeout(400);

const res = await p.evaluate(async (SAMPLES) => {
  const D = window.RECEIPT_DATA, L = window.ReceiptLogic, M = window.ReceiptModel, R = window.ReceiptRender;
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
  const SANS = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif';
  const MONO = '"SF Mono", Menlo, "PingFang SC", monospace';
  const PAPER = '#fffdf6', RED = '#d63a3a', CREAM = 'rgba(255, 253, 246, ';

  const cards = SAMPLES.map((s) => {
    const m = M.build(D, L, s.answers, s.seed);
    return { file: s.file, name: m.identity.name, rating: m.rating.key, hl: m.items[m.featured] && m.items[m.featured].name, url: R.renderCard(m) };
  });

  function bg(ctx, w, h) {
    const g = ctx.createRadialGradient(w / 2, 0, 10, w / 2, 0, h * 0.95);
    g.addColorStop(0, '#4a423b');
    g.addColorStop(1, '#2a2522');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  function zig(ctx, x, y, w, dir, z) {
    ctx.beginPath();
    for (let i = x; i < x + w; i += z * 2) {
      ctx.moveTo(i, y);
      ctx.lineTo(i + z, y + dir * z * 1.3);
      ctx.lineTo(Math.min(i + z * 2, x + w), y);
    }
    ctx.fill();
  }
  function stamp(ctx, cx, cy, r, small, big) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-12 * Math.PI / 180);
    ctx.strokeStyle = RED;
    ctx.fillStyle = RED;
    ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = r * 0.03;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center';
    if (small) { ctx.font = `600 ${r * 0.24}px ${SANS}`; ctx.fillText(small, 0, -r * 0.3); }
    ctx.font = `900 ${r * (small ? 0.62 : 0.78)}px ${SANS}`;
    ctx.fillText(big, 0, small ? r * 0.38 : r * 0.28);
    ctx.restore();
  }

  // —— 图标 1024×1024 ——
  const ic = document.createElement('canvas');
  ic.width = 1024; ic.height = 1024;
  let c = ic.getContext('2d');
  bg(c, 1024, 1024);
  c.save();
  c.translate(512, 530);
  c.rotate(-6 * Math.PI / 180);
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 40; c.shadowOffsetY = 16;
  c.fillStyle = PAPER;
  const pw = 560, ph = 700;
  c.fillRect(-pw / 2, -ph / 2, pw, ph);
  c.shadowColor = 'transparent';
  zig(c, -pw / 2, -ph / 2, pw, -1, 20);
  zig(c, -pw / 2, ph / 2, pw, 1, 20);
  c.fillStyle = '#2b2a28';
  c.textAlign = 'center';
  c.font = `800 150px ${MONO}`;
  c.fillText('2026', 0, -150);
  c.strokeStyle = '#b9b2a6'; c.lineWidth = 6; c.setLineDash([16, 12]);
  c.beginPath(); c.moveTo(-220, -95); c.lineTo(220, -95); c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#5c5850';
  [[-220, -10, 300], [-220, 70, 230], [-220, 150, 270]].forEach(([x, y, w]) => {
    c.fillRect(x, y - 22, w, 30);
    c.fillRect(150, y - 22, 70, 30);
  });
  c.restore();
  stamp(c, 690, 735, 150, '', '已结');

  // —— 封面 1080×1440 ——
  const cv = document.createElement('canvas');
  cv.width = 1080; cv.height = 1440;
  c = cv.getContext('2d');
  bg(c, 1080, 1440);
  c.textAlign = 'center';
  c.fillStyle = CREAM + '0.55)';
  c.font = `500 34px ${MONO}`;
  c.fillText('★  人 生 便 利 店  ★', 540, 118);
  c.fillStyle = CREAM + '1)';
  c.font = `900 116px ${SANS}`;
  c.fillText('2026 人生小票', 540, 252);
  c.font = `600 48px ${SANS}`;
  const sub1 = '答 11 题，结出你的', sub2 = '年度身份';
  const w1 = c.measureText(sub1).width, w2 = c.measureText(sub2).width;
  c.textAlign = 'left';
  c.fillStyle = CREAM + '0.88)';
  c.fillText(sub1, 540 - (w1 + w2) / 2, 336);
  c.fillStyle = '#ff7a68';
  c.fillText(sub2, 540 - (w1 + w2) / 2 + w1, 336);
  // 两张样例小票（裁出纸面）
  const crop = [40, 28, 670, 936];
  const back = await load(cards[3].url), front = await load(cards[0].url);
  function drawCard(img, cx, top, w, deg, alpha) {
    const h = w * crop[3] / crop[2];
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, top + h / 2);
    c.rotate(deg * Math.PI / 180);
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 36; c.shadowOffsetY = 14;
    c.drawImage(img, crop[0], crop[1], crop[2], crop[3], -w / 2, -h / 2, w, h);
    c.restore();
  }
  drawCard(back, 650, 430, 560, 6, 0.85);
  drawCard(front, 470, 410, 640, -3, 1);
  c.textAlign = 'center';
  c.fillStyle = CREAM + '0.6)';
  c.font = `500 30px ${SANS}`;
  c.fillText('33 种身份 · 3 种隐藏款 · 每个答案都打印在小票上', 540, 1408);

  // —— 身份价目表 1080×1440 ——
  const pl = document.createElement('canvas');
  pl.width = 1080; pl.height = 1440;
  c = pl.getContext('2d');
  bg(c, 1080, 1440);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 30; c.shadowOffsetY = 10;
  c.fillStyle = PAPER;
  c.fillRect(70, 60, 940, 1320);
  c.restore();
  c.fillStyle = PAPER;
  zig(c, 70, 60, 940, -1, 14);
  zig(c, 70, 1380, 940, 1, 14);
  c.textAlign = 'center';
  c.fillStyle = '#8a857c';
  c.font = `500 28px ${MONO}`;
  c.fillText('★ 人生便利店 · 2026 ★', 540, 130);
  c.fillStyle = '#1f1e1c';
  c.font = `900 64px ${SANS}`;
  c.fillText('本店身份价目表', 540, 212);
  c.fillStyle = '#8a857c';
  c.font = `400 26px ${SANS}`;
  c.fillText('33 种身份 · 右边是结出这一单的顾客比例', 540, 258);
  c.strokeStyle = '#2b2a28'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(120, 286); c.lineTo(960, 286); c.moveTo(120, 294); c.lineTo(960, 294); c.stroke();
  const keys = Object.keys(D.identities);
  keys.forEach((k, i) => {
    const col = i < 15 ? 0 : 1, row = i % 15;
    const x = col ? 560 : 120, y = 346 + row * 56;
    c.textAlign = 'left';
    c.fillStyle = '#2b2a28';
    c.font = `500 31px ${SANS}`;
    c.fillText(D.identities[k].name, x, y);
    c.textAlign = 'right';
    c.fillStyle = '#8a857c';
    c.font = `400 26px ${MONO}`;
    c.fillText((D.rarity[k] || 0) + '%', x + 400, y);
  });
  c.setLineDash([10, 8]); c.strokeStyle = '#b9b2a6'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(120, 1196); c.lineTo(960, 1196); c.stroke(); c.setLineDash([]);
  ['big', 'tough', 'sober'].forEach((k, i) => {
    const x = 120 + i * 290, y = 1258;
    c.textAlign = 'left';
    c.fillStyle = RED;
    c.fillRect(x, y - 30, 96, 40);
    c.fillStyle = '#fff';
    c.font = `700 24px ${SANS}`;
    c.fillText('隐藏款', x + 12, y - 2);
    c.fillStyle = '#2b2a28';
    c.font = `700 31px ${MONO}`;
    c.fillText('？？？', x + 108, y);
    c.fillStyle = '#8a857c';
    c.font = `400 24px ${MONO}`;
    c.fillText((D.rarity[k] || 0) + '%', x + 108, y + 38);
  });
  c.textAlign = 'center';
  c.fillStyle = RED;
  c.font = `600 34px "Kaiti SC", STKaiti, ${SANS}`;
  c.fillText('你结出了哪一款？评论区对个暗号', 540, 1356);

  return {
    list: pl.toDataURL('image/png'),
    icon: ic.toDataURL('image/png'),
    cover: cv.toDataURL('image/png'),
    cards: cards.map((x) => ({ file: x.file, name: x.name, rating: x.rating, hl: x.hl, url: x.url }))
  };
}, SAMPLES);

// —— 玩法截图：答到第 6 题时的手机画面，放进 3:4 配图 ——
const ph = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
await ph.goto(pathToFileURL(path.join(build, 'index.html')).href);
await ph.waitForTimeout(500);
for (const a of [0, 3, [0, 7, 8], [3, 6], 1, 1]) {
  const opts = await ph.$$('#c-body .opt');
  for (const i of [].concat(a)) { await opts[i].click(); await ph.waitForTimeout(160); }
  if (Array.isArray(a)) await ph.click('#c-go');
  await ph.waitForTimeout(900);
}
await ph.waitForTimeout(800);
const shot = (await ph.screenshot()).toString('base64');
const play = await ph.evaluate(async (shot) => {
  const SANS = '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/png;base64,' + shot; });
  const cv = document.createElement('canvas');
  cv.width = 1080; cv.height = 1440;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(540, 0, 10, 540, 0, 1368);
  g.addColorStop(0, '#4a423b'); g.addColorStop(1, '#2a2522');
  c.fillStyle = g; c.fillRect(0, 0, 1080, 1440);
  c.textAlign = 'center';
  c.fillStyle = '#fffdf6';
  c.font = `800 60px ${SANS}`;
  c.fillText('每答一题，小票就打印一行', 540, 118);
  c.fillStyle = 'rgba(255,253,246,0.7)';
  c.font = `500 34px ${SANS}`;
  c.fillText('选了什么，就印什么 · 选错了能退回重选', 540, 176);
  const h = 1180, w = h * img.width / img.height, x = (1080 - w) / 2, y = 222;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 40; c.shadowOffsetY = 16;
  c.fillStyle = '#111';
  const r = 54, bz = 14;
  const rr = (X, Y, W2, H2, R) => { c.beginPath(); c.moveTo(X + R, Y); c.arcTo(X + W2, Y, X + W2, Y + H2, R); c.arcTo(X + W2, Y + H2, X, Y + H2, R); c.arcTo(X, Y + H2, X, Y, R); c.arcTo(X, Y, X + W2, Y, R); c.closePath(); };
  rr(x - bz, y - bz, w + bz * 2, h + bz * 2, r + bz); c.fill();
  c.restore();
  c.save(); rr(x, y, w, h, r); c.clip(); c.drawImage(img, x, y, w, h); c.restore();
  return cv.toDataURL('image/png');
}, shot);

const save = (file, url) => fs.writeFileSync(path.join(out, file), Buffer.from(url.split(',')[1], 'base64'));
save('icon.png', res.icon);
save('cover.png', res.cover);
save('note-1-cover.png', res.cover);
save('note-7-list.png', res.list);
save('note-2-play.png', play);
for (const c of res.cards) {
  save(c.file, c.url);
  console.log(c.file, c.name, c.rating, c.hl);
}
await b.close();
console.log('素材已写入', out);
