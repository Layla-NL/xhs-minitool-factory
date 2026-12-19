/* 2026 人生小票 v2 · 冒烟流程（被 shared/scripts/smoke.mjs 调用） */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STEP = 520; // 打印 300ms + 切题 140ms + 余量

// 随机生成一套合法答案（在页面里读题库，保证和真实数据一致）
async function randomPlan(page) {
  return page.evaluate(() => {
    const D = window.RECEIPT_DATA;
    const L = window.ReceiptLogic;
    const plan = [];
    for (let qi = 0; qi < L.count(D); qi++) {
      const q = L.question(D, qi);
      const len = L.options(D, qi).length;
      if (q.type === 'multi') {
        const k = 1 + Math.floor(Math.random() * q.max);
        const pool = [...Array(len).keys()];
        const p = [];
        for (let j = 0; j < k; j++) p.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
        plan.push(p.sort((a, b) => a - b));
      } else plan.push(Math.floor(Math.random() * len));
    }
    return plan;
  });
}

async function answerOne(page, a) {
  if (Array.isArray(a)) {
    for (const k of a) await page.locator(`#c-opts .opt[data-i="${k}"]`).tap();
    await page.locator('#c-go').tap();
  } else {
    await page.locator(`#c-opts .opt[data-i="${a}"]`).tap();
  }
  await sleep(STEP);
}

async function answerFrom(page, plan, from) {
  for (let i = from; i < plan.length; i++) await answerOne(page, plan[i]);
}

export async function play(page, { mode, shot, check, overflow, extra }) {
  if (mode === 'nojs') {
    const q = await page.locator('#c-q').innerText();
    const opts = await page.locator('#c-opts .opt').count();
    check(q.length > 5 && opts === 6, '禁用 JS 时首屏可见标题、第 1 题与 6 个选项');
    await shot('static');
    return;
  }

  await sleep(150);
  check((await page.locator('#c-q').innerText()).length > 5, '首屏直接出现第 1 题');
  check(!(await overflow()), '首屏无横向溢出');
  if (extra.snapshot) {
    check(await page.locator('#peer').isVisible(), '评论区快照：显示「你点开了 TA 的小票」');
  }
  await shot('1-start');

  const plan = extra.plan || (await randomPlan(page));

  // 连点：只记一次
  await page.locator('#c-opts .opt[data-i="1"]').tap();
  await page.locator('#c-opts .opt[data-i="2"]').tap({ force: true, timeout: 500 }).catch(() => {});
  await sleep(STEP);
  check((await page.locator('#c-step').innerText()).includes('2 /'), '快速连点只前进一题');
  check((await page.locator('#r-customer').innerText()) !== '待确认', '场景题：小票抬头登记顾客类型');

  // 退回：回到第 1 题，并高亮上次的选择
  await page.locator('#c-back').tap();
  await sleep(STEP);
  check((await page.locator('#c-step').innerText()).includes('1 /'), '「上一题」可撤销');
  check(await page.locator('#c-opts .opt.on[data-i="1"]').count() === 1, '退回后高亮上次选的项');
  check((await page.locator('#c-hint').innerText()).startsWith('单选'), '单选题标明「单选」');

  // 正式答题：前 2 题
  await answerFrom(page, plan.slice(0, 2), 0);
  // 第 3 题（多选，最多 3）：超选被拒
  check(await page.locator('#c-go').isVisible(), '多选题出现「就这些」按钮');
  check((await page.locator('#c-hint').innerText()).startsWith('可多选'), '多选题标明「可多选」');
  check(await page.locator('#c-go').isDisabled(), '未选时「就这些」不可点');
  for (const k of [0, 1, 2, 3]) await page.locator(`#c-opts .opt[data-i="${k}"]`).tap();
  await sleep(120);
  check(await page.locator('#c-opts .opt.on').count() === 3, '多选上限 3：第 4 个被拒绝');
  check((await page.locator('#c-hint.warn').count()) === 1, '超选提示出现在选项上方（不是远处的浮层）');
  await shot('2-multi');
  // 清掉，按计划作答
  for (const k of [0, 1, 2]) await page.locator(`#c-opts .opt[data-i="${k}"]`).tap();
  await answerOne(page, plan[2]);
  // 退回多选题：恢复之前的勾选
  await page.locator('#c-back').tap();
  await sleep(STEP);
  check(await page.locator('#c-opts .opt.on').count() === plan[2].length, '退回多选题：恢复之前的勾选');
  await page.locator('#c-go').tap();
  await sleep(STEP);
  check(!(await overflow()), '答题中无横向溢出');

  await answerFrom(page, plan, 3);
  await sleep(2600); // 结账 700ms + 逐行出票 + 盖章 + 红圈
  await shot('3-result');

  const expected = await page.evaluate((p) => {
    const L = window.ReceiptLogic;
    let n = 0;
    for (let qi = 0; qi < p.length; qi++) n += L.picks(p[qi]).length;
    return n;
  }, plan);
  const name = await page.locator('.r-id-name').innerText().catch(() => '');
  check(name.length >= 2, `出结果：「${name}」`);
  check((await page.locator('#items li').count()) === expected, `小票商品行数 = 所选项数（${expected}）`);
  check((await page.locator('.r-traits').innerText()).split('·').length === 3, '身份带 3 个特质');
  check(await page.locator('.r-why').isVisible(), '有判定依据');
  check(await page.locator('.r-pride').isVisible(), '有店长手写备注');
  check(await page.locator('#items li.hl').count() === 1, '默认圈出 1 行本单主打');
  check(await page.locator('#acts').isVisible(), '结果页出现操作按钮');
  check(!(await overflow()), '结果页无横向溢出');
  if (extra.expectName) check(name === extra.expectName, `隐藏身份触发：期望「${extra.expectName}」`);

  // 换一行当主打
  if (await page.locator('#items li:not(.hl)').count()) {
    const target = page.locator('#items li:not(.hl)').first();
    await target.scrollIntoViewIfNeeded();
    await target.tap();
    await sleep(200);
    check(await page.locator('#items li.hl').count() === 1, '点另一行：红圈移过去');
  }

  // 出图：3:4 分享卡 + 完整长票
  const img = await page.evaluate(() => Promise.all(['renderCard', 'renderReceipt'].map((fn) => new Promise((res) => {
    const D = window.RECEIPT_DATA;
    const L = window.ReceiptLogic;
    const a = L.decode(D, '0-0-148-02-0-0-6-12-012-0-0');
    const d = window.ReceiptRender[fn](window.ReceiptModel.build(D, L, a, 1), 3);
    const im = new Image();
    im.onload = () => res({ w: im.width, h: im.height, len: d.length });
    im.src = d;
  }))));
  check(img[0].w === 750 && img[0].h === 1000 && img[0].len < 1.5e6, `分享卡 ${img[0].w}×${img[0].h}，${(img[0].len / 1024).toFixed(0)} KB`);
  check(img[1].w === 750 && img[1].h > 1400 && img[1].len < 2e6, `完整长票 ${img[1].w}×${img[1].h}，${(img[1].len / 1024).toFixed(0)} KB`);

  await page.locator('#btn-save').tap();
  await sleep(600);
  if (mode === 'browser') {
    check(await page.locator('.sheet').isVisible(), '浏览器环境：保存降级为图片预览');
    await shot('4-save-fallback');
    await page.locator('.sheet button').tap();
    await page.locator('#btn-comment').tap();
    await sleep(300);
    check(await page.locator('.toast').isVisible(), '浏览器环境：评论按钮给出提示');
  } else {
    const calls = await page.evaluate(() => window.__calls.map((c) => c.name));
    check(calls.includes('saveImageToPhotosAlbum') && calls.includes('writeTempFile'), 'Mock 容器：保存走 writeTempFile → saveImageToPhotosAlbum');
    check(calls.includes('setStorage'), 'Mock 容器：结果写入容器 Storage');
    check(calls.includes('getWindowInfo'), 'Mock 容器：读取窗口信息做顶部避让');
    const top = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--content-top').trim());
    check(top === '92px', `顶部避让 --content-top=${top}`);
    await page.locator('#btn-comment').tap();
    await sleep(600);
    const c = await page.evaluate(() => window.__calls.find((x) => x.name === 'interactionOpenApi'));
    const p = c && c.args && c.args.payload;
    check(p && p.action === 'post_comment' && p.media_bean && p.media_bean[0].cover_image_url && p.miniToolSnapshotInfo && p.miniToolSnapshotInfo.length <= 2000,
      'Mock 容器：评论带图 + 文案 + 快照（' + (p ? p.content : '无') + '）');
    check(await page.locator('#btn-share').isVisible(), 'Mock 容器(9.56)：显示「分享给朋友」');
  }

  const hlText = await page.locator('#items li.hl .n').innerText();

  // 再结一单：第一下只提示，第二下才清空
  await page.locator('#btn-again').tap();
  await sleep(150);
  check((await page.locator('.r-id-name').count()) === 1 && (await page.locator('#btn-again').innerText()).includes('再点一次'), '「再结一单」第一下只提示，不清空');
  await page.locator('#btn-again').tap();
  await sleep(250);
  check((await page.locator('#items li').count()) === 0 && (await page.locator('#c-step').innerText()).includes('1 /'), '「再结一单」重置');
  if (mode === 'mock') {
    check(await page.locator('#c-last').isVisible(), 'Mock 容器：显示「上次结出」入口');
    await page.locator('#c-last').tap();
    await sleep(250);
    check((await page.locator('.r-id-name').innerText()) === name, '「上次结出」可恢复同一张小票');
    check((await page.locator('#items li.hl .n').innerText()) === hlText, '恢复时保留用户圈的本单主打');
  }
}

export const extraRuns = [
  { tag: 'hidden-big', plan: [0, 0, [1], [0], 2, 0, 6, [1], [0, 1, 2], 0, 0], expectName: '大结果本人' },
  { tag: 'hidden-tough', plan: [3, 1, [7], [7], 5, 2, 7, [6], [9], 7, 3], expectName: '硬扛冠军' },
  { tag: 'peer', snapshot: { v: 2, a: '0-0-1-0-2-0-6-1-012-0-0', s: 1, k: 'big', n: '大结果本人' } },
];
