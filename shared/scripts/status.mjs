#!/usr/bin/env node
// 流水线状态：列出 tools/*/factory.json（和 examples/）的当前站、关口、下一步
// 用法：node shared/scripts/status.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const STAGES = ['design', 'build', 'first-playable', 'blind-test', 'launch-kit', 'ship', 'after-launch'];
const STATUS = { 0: '未发布', 1: '审核中', 2: '已发布', 3: '未通过', 4: '已下架' };
const rows = [];
for (const dir of ['tools', 'examples']) {
  const base = path.join(root, dir);
  if (!fs.existsSync(base)) continue;
  for (const name of fs.readdirSync(base)) {
    if (name.startsWith('_')) continue;
    const f = path.join(base, name, 'factory.json');
    if (!fs.existsSync(f)) continue;
    try { rows.push({ dir, ...JSON.parse(fs.readFileSync(f, 'utf8')) }); }
    catch (e) { console.log(`✗ ${dir}/${name}/factory.json 解析失败：${e.message}`); }
  }
}
const skillDirs = ['.agents/skills', '.claude/skills', '.codex/skills', '.cursor/skills', '.gemini/config/skills']
  .flatMap((d) => [path.join(process.env.HOME || '', d), path.join(root, d)]);
const has = (n) => skillDirs.some((d) => fs.existsSync(path.join(d, n, 'SKILL.md')));
console.log('官方 Skill：minitool-zip-builder ' + (has('minitool-zip-builder') ? '✓' : '✗ 未找到') +
  ' · redapp-cli ' + (has('redapp-cli') ? '✓' : '✗ 未找到') + (has('minitool-zip-builder') && has('redapp-cli') ? '' : '  → 见 pipeline/00-setup.md'));
console.log('本仓库依赖：' + (fs.existsSync(path.join(root, 'shared/scripts/.tools/node_modules/playwright-core')) ? '✓' : '✗ 运行 bash shared/scripts/setup.sh'));
console.log('');
const mine = rows.filter((r) => r.dir === 'tools');
if (!mine.length) console.log('tools/ 下还没有工具 → 先按 pipeline/00-setup.md 核对环境、拉官方文档比对，再从 pipeline/01-research.md 开始');
const local = path.join(root, 'factory.local.json');
if (!fs.existsSync(local)) console.log('还没有 factory.local.json → 复制 factory.local.example.json，填用户的小红书号（结果图落款用）');
for (const r of rows) {
  const g = r.gates || {};
  const gate = (k) => (g[k] && (g[k].passed || g[k].rounds) ? '✓' : '·');
  const st = r.release && r.release.status != null ? STATUS[r.release.status] || r.release.status : '—';
  console.log(`${r.dir === 'examples' ? '[示例] ' : ''}${r.name}（${r.slug}）v${r.version?.code ?? '?'}`);
  const bad = /工具名（|your-tool-slug/.test(JSON.stringify(r)) ? '  ⚠ factory.json 还是模板占位，先改 slug / name' : '';
  console.log(`  站：${String(STAGES.indexOf(r.stage) + 3).padStart(2, '0')} ${r.stage}（共 00–09）  关口：选题${gate('proposal')} 初版${gate('first-playable')} 盲测${gate('blind-test')} 预览${gate('preview')}  审核：${st}${bad}`);
  console.log(`  下一步：${r.next || '—'}`);
}
