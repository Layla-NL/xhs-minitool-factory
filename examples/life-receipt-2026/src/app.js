/* 2026 人生小票 · 交互主流程 v2 */
(function () {
  'use strict';

  var D = window.RECEIPT_DATA;
  var L = window.ReceiptLogic;
  var M = window.ReceiptModel;
  var R = window.ReceiptRender;
  var X = window.XHS;
  var STORE_KEY = 'last_receipt_v2';
  var SNAP_V = 2;
  var N = L.count(D);
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    stage: $('stage'), peer: $('peer'), items: $('items'), pending: $('pending'), result: $('result'), no: $('r-no'),
    customer: $('r-customer'),
    quiz: $('quiz'), step: $('c-step'), back: $('c-back'), bar: $('c-bar'), body: $('c-body'), q: $('c-q'),
    hint: $('c-hint'), opts: $('c-opts'), go: $('c-go'), last: $('c-last'),
    checkout: $('checkout'), acts: $('acts'),
    save: $('btn-save'), comment: $('btn-comment'), again: $('btn-again'), share: $('btn-share'), long: $('btn-long')
  };

  var state = {
    answers: [],   // 已确认的答案
    draft: [],     // 当前多选题的勾选
    prev: null,    // 退回时，这一题之前的答案（用于高亮）
    hl: -1,        // 「本单主打」：被红笔圈出的那一行
    seed: newSeed(), busy: false, model: null, image: null, peer: null, lastSaved: null
  };

  function newSeed() {
    var a = new Uint32Array(1);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a);
    else a[0] = Math.floor(Math.random() * 4294967295);
    return a[0] % 100000000 || 20261231;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function later(fn, ms) { return setTimeout(fn, REDUCED ? 0 : ms); }

  var toastTimer = 0;
  function toast(msg, ms) {
    var t = document.querySelector('.toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'toast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 1800);
  }

  function smoothTo(top) {
    var s = el.stage;
    top = Math.max(0, Math.min(top, s.scrollHeight - s.clientHeight));
    if (!REDUCED && 'scrollBehavior' in document.documentElement.style) s.scrollTo({ top: top, behavior: 'smooth' });
    else s.scrollTop = top;
  }
  function scrollToBottom() { smoothTo(el.stage.scrollHeight); }
  function scrollToIdentity() {
    var idBox = document.querySelector('.r-id');
    if (!idBox) return scrollToBottom();
    var s = el.stage;
    smoothTo(idBox.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 20);
  }

  function fmtNo(seed) {
    var no = String(seed % 100000000);
    while (no.length < 8) no = '0' + no;
    return 'No. 2026-' + no.slice(0, 4) + '-' + no.slice(4);
  }

  function scene() { return M.sceneOf(D, state.answers); }

  // ---------- 题目 ----------
  function isMulti(q) { return q.type === 'multi'; }

  function optHTML(o, k, on, grid) {
    return '<button type="button" class="opt' + (grid ? ' chip' : '') + (on ? ' on' : '') + '" data-i="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<span class="t">' + esc(M.fill(o.t, scene())) + '</span><i class="tick" aria-hidden="true"></i></button>';
  }

  function paintQuestion() {
    var i = state.answers.length;
    var q = L.question(D, i);
    var opts = L.options(D, i);
    var multi = isMulti(q);
    var grid = multi || opts.length > 7;
    el.step.textContent = '第 ' + (i + 1) + ' / ' + N + ' 题';
    el.bar.style.width = ((i + 1) / N * 100) + '%';
    el.back.hidden = i === 0;
    el.q.textContent = M.fill(q.q, scene());
    el.hint.hidden = false;
    el.hint.classList.remove('warn');
    el.hint.textContent = multi ? '可多选 · 最多 ' + q.max + ' 项，选好点下面的按钮' : '单选 · 点一下就打印';
    el.opts.setAttribute('data-kind', multi ? 'multi' : 'single');
    var prev = L.picks(state.prev);
    if (multi) state.draft = prev.slice();
    var html = '';
    for (var k = 0; k < opts.length; k++) {
      var on = multi ? state.draft.indexOf(k) >= 0 : prev.indexOf(k) >= 0;
      html += optHTML(opts[k], k, on, grid);
    }
    el.opts.className = 'c-opts' + (grid ? ' grid' : '') + (!multi && prev.length ? ' was' : '');
    el.opts.innerHTML = html;
    el.go.hidden = !multi;
    updateGo();
  }

  // 切题动画：dir = 1 前进（新题从右进），-1 后退
  function renderQuestion(dir) {
    if (!dir || REDUCED) { paintQuestion(); return; }
    var b = el.body;
    b.className = 'c-body leave' + (dir > 0 ? ' l' : ' r');
    setTimeout(function () {
      paintQuestion();
      b.className = 'c-body enter' + (dir > 0 ? ' r' : ' l');
      void b.offsetWidth; // 触发重排，让过渡生效
      b.className = 'c-body';
      setTimeout(keepReceiptInView, 30);
    }, 140);
  }

  // 底部面板高度变化后，小票保持滚到最新一行
  function keepReceiptInView() {
    if (state.answers.length) scrollToBottom();
  }

  function updateGo() {
    var q = L.question(D, state.answers.length);
    if (!isMulti(q)) return;
    var n = state.draft.length;
    el.go.disabled = n === 0;
    el.go.textContent = n === 0 ? '至少选 1 项' : '就这些，打印 ' + n + ' 行 →';
  }

  function itemHTML(line, isNew, delay) {
    return '<li class="r-item' + (isNew ? ' new' : '') + '" data-q="' + line.qi + '"' +
      (isNew && delay ? ' style="animation-delay:' + delay + 'ms"' : '') + '>' +
      '<div class="l"><span class="n">' + esc(line.name) + '</span>' +
      (line.qtyText ? '<span class="q">' + esc(line.qtyText) + '</span>' : '') +
      '</div><div class="a">' + esc(line.note) + '</div></li>';
  }

  function setCustomer(text, flash) {
    el.customer.textContent = text || '待确认';
    if (flash && !REDUCED) {
      el.customer.classList.remove('flash');
      void el.customer.offsetWidth;
      el.customer.classList.add('flash');
    }
  }

  // 确认当前题答案 → 打印 → 下一题
  function commit(answer) {
    var i = state.answers.length;
    state.busy = true;
    el.opts.classList.add('busy');
    state.answers.push(answer);
    state.prev = null;
    el.last.hidden = true;
    var teaser = el.pending.querySelector('.r-teaser');
    if (teaser) teaser.hidden = true;
    var pt = $('pending-t');
    if (pt) pt.textContent = '正在打印';

    if (i === 0) {
      var sc = scene();
      setCustomer(sc ? sc.customer || sc.t : '', true);
    }
    var lines = M.linesFor(D, L, state.answers, state.seed, i);
    el.items.insertAdjacentHTML('beforeend', lines.map(function (ln, k) { return itemHTML(ln, true, k * 110); }).join(''));
    later(scrollToBottom, 30);

    later(function () {
      state.busy = false;
      if (state.answers.length >= N) checkout();
      else renderQuestion(1);
    }, 300);
  }

  function onOpt(idx, btn) {
    if (state.busy) return;
    var i = state.answers.length;
    if (i >= N) return;
    var q = L.question(D, i);
    if (isMulti(q)) {
      var at = state.draft.indexOf(idx);
      if (at >= 0) {
        state.draft.splice(at, 1);
      } else if (state.draft.length >= q.max) {
        if (q.max === 1) {
          state.draft = [idx];
        } else {
          btn.classList.remove('nope');
          void btn.offsetWidth;
          btn.classList.add('nope');
          el.hint.textContent = '最多选 ' + q.max + ' 项 · 先点掉一个再换';
          el.hint.classList.remove('warn');
          void el.hint.offsetWidth;
          el.hint.classList.add('warn');
          X.vibrate('light');
          return;
        }
      } else {
        state.draft.push(idx);
      }
      var all = el.opts.querySelectorAll('.opt');
      for (var k = 0; k < all.length; k++) {
        var on = state.draft.indexOf(k) >= 0;
        all[k].classList.toggle('on', on);
        all[k].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      X.vibrate('light');
      updateGo();
      return;
    }
    var prevOn = el.opts.querySelector('.opt.on');
    if (prevOn && prevOn !== btn) prevOn.classList.remove('on');
    el.opts.classList.remove('was');
    btn.classList.add('on');
    X.vibrate('light');
    commit(idx);
  }

  function onGo() {
    if (state.busy || !state.draft.length) return;
    X.vibrate('light');
    commit(state.draft.slice().sort(function (a, b) { return a - b; }));
    state.draft = [];
  }

  function undo() {
    if (state.busy || !state.answers.length) return;
    state.busy = true;
    var i = state.answers.length - 1;
    state.prev = state.answers.pop();
    var gone = el.items.querySelectorAll('[data-q="' + i + '"]');
    for (var k = 0; k < gone.length; k++) gone[k].classList.add('out');
    if (i === 0) setCustomer('', false);
    later(function () {
      for (var j = 0; j < gone.length; j++) if (gone[j].parentNode) gone[j].parentNode.removeChild(gone[j]);
      if (!state.answers.length) {
        var teaser = el.pending.querySelector('.r-teaser');
        if (teaser) teaser.hidden = false;
        var pt = $('pending-t');
        if (pt) pt.textContent = '把今年放上收银台';
      }
    }, 220);
    renderQuestion(-1);
    later(function () { state.busy = false; }, 200);
  }

  // ---------- 结账 ----------
  function resultHTML(m) {
    var maxPct = Math.max.apply(null, m.bars.map(function (b) { return b.pct; })) || 1;
    var bars = m.bars.map(function (b) {
      return '<div class="r-bar"><span class="k">' + esc(b.name) + '</span><span class="track"><i class="fill" style="width:' +
        Math.max(2, Math.round(b.pct / maxPct * 100)) + '%"></i></span><span class="v">' + b.pct + '%</span></div>' +
        (b.src && b.src.length ? '<div class="r-bar-src">' + b.src.map(esc).join('、') + '</div>' : '');
    }).join('');
    var len = m.rating.key.length;
    var bc = R.barcodeBars(m.barcode);
    var barsHTML = '';
    for (var i = 0; i < bc.length; i++) {
      barsHTML += '<i style="width:' + (bc[i] * 1.2) + 'px;' + (i % 2 ? 'background:transparent' : '') + '"></i>';
    }
    var n = 0;
    function rv(html) { n += 1; return html.replace(/^<(\w+) class="/, '<$1 style="--d:' + n + '" class="rv '); }
    return '' +
      rv('<div class="r-hl-tip" id="hl-tip">红圈是本单主打 · 点上面任意一行，换成你的</div>') +
      rv('<div class="r-sep"></div>') +
      rv('<div class="r-row total"><span>合计</span><span>' + m.count + ' 件</span></div>') +
      rv('<div class="r-row"><span>支付方式</span><span>' + esc(m.pay) + '</span></div>') +
      (m.change ? rv('<div class="r-row"><span>找零</span><span>' + esc(m.change) + '</span></div>') : '') +
      rv('<div class="r-row"><span class="muted">本年积分</span><span>+' + m.points + '</span></div>') +
      rv('<div class="r-sep double"></div>') +
      rv('<section class="r-id">' +
        '<div class="r-id-label">本年度你结出的身份是</div>' +
        '<div class="r-id-name">' + esc(m.identity.name) + '</div>' +
        (m.identity.hidden ? '<div class="r-id-tag">隐藏款</div>' : '') +
        (m.traits.length ? '<div class="r-traits">' + m.traits.map(esc).join('<i>·</i>') + '</div>' : '') +
        (m.rarity ? '<div class="r-rare">本店仅 <b>' + m.rarity + '%</b> 顾客结出此单</div>' : '') +
        (m.label ? '<div class="r-label"><span>专属标签</span><b>' + esc(m.label) + '</b></div>' : '') +
        '<p class="r-id-line">' + esc(m.identity.line) + '</p>' +
        (m.reasons.length ? '<p class="r-why"><span>判定依据</span>你说' + esc(m.reasons.join('，')) + '。</p>' : '') +
      '</section>') +
      rv('<div class="r-score"><div class="r-bars"><div class="r-bars-t">年度支出构成 · 按你选的</div>' + bars + '</div>' +
        '<div class="stamp" id="stamp"><small>年度自评</small><b class="len' + len + '">' + esc(m.rating.key) + '</b></div></div>') +
      rv('<div class="r-rating">' + esc(m.rating.text) + '</div>') +
      (m.pride ? rv('<div class="r-pride"><small>店长手写备注</small><p>' + esc(m.pride) + '</p></div>') : '') +
      ((m.best || m.rival) ? rv('<div class="r-match">' +
        (m.best ? '<div><span>和你最搭</span><b>「' + esc(m.best.name) + '」</b>' + (m.best.why ? '<small>' + esc(m.best.why) + '</small>' : '') + '</div>' : '') +
        (m.rival ? '<div><span>最容易互怼</span><b>「' + esc(m.rival.name) + '」</b>' + (m.rival.why ? '<small>' + esc(m.rival.why) + '</small>' : '') + '</div>' : '') +
        '</div>') : '') +
      rv('<div class="r-coupon"><div class="ct">2027 兑换券</div><div class="cv">' + esc(m.coupon) + '</div></div>') +
      rv('<div class="r-barcode" aria-hidden="true">' + barsHTML + '</div>') +
      rv('<div class="r-code">' + esc(m.barcode.replace(/(\d{4})/g, '$1 ').trim()) + '</div>') +
      rv('<div class="r-foot">谢谢惠顾 · 2027 见<small>本小票仅供娱乐</small></div>') +
      (m.issuer ? rv('<div class="r-issuer">' + esc(m.issuer) + '</div>') : '');
  }

  function peerNote(m) {
    if (!state.peer) return;
    var p = state.peer;
    var same = p.key === m.key;
    el.peer.innerHTML = same
      ? '你和 TA 都结出了<b>「' + esc(m.identity.name) + '」</b>，同款顾客认证 ✓'
      : (m.identity.best === p.key
        ? 'TA 是<b>「' + esc(p.name) + '」</b>——正好是和你最搭的顾客！去评论区告诉 TA'
        : 'TA 是<b>「' + esc(p.name) + '」</b>，你是<b>「' + esc(m.identity.name) + '」</b>。去评论区告诉 TA！');
    el.peer.hidden = false;
  }

  function paintHighlight() {
    var lis = el.items.children;
    for (var k = 0; k < lis.length; k++) lis[k].classList.toggle('hl', k === state.hl);
  }

  function setHighlight(k, user) {
    if (!state.model || k === state.hl || k < 0 || k >= state.model.items.length) return;
    state.hl = k;
    state.image = null;
    paintHighlight();
    if (user) {
      X.vibrate('light');
      var tip = $('hl-tip');
      if (tip) { tip.textContent = '已圈出「' + state.model.items[k].name + '」· 保存的图里也会圈上'; tip.classList.add('done'); }
      persist(state.model);
    }
  }

  function showResult(m, animate, hl) {
    state.model = m;
    state.image = null;
    state.hl = (typeof hl === 'number' && hl >= 0 && hl < m.items.length) ? hl : m.featured;
    el.items.classList.add('pickable');
    if (animate && !REDUCED) setTimeout(paintHighlight, 1500); else paintHighlight();
    el.pending.hidden = true;
    $('app').classList.add('done');
    el.result.innerHTML = resultHTML(m);
    el.result.className = animate && !REDUCED ? 'reveal' : '';
    el.result.hidden = false;
    var st = $('stamp');
    if (st && animate && !REDUCED) {
      st.style.visibility = 'hidden';
      setTimeout(function () {
        st.style.visibility = '';
        st.classList.add('thump');
        X.vibrate('heavy');
      }, 1150);
    }
    el.quiz.hidden = true;
    el.checkout.hidden = true;
    el.acts.hidden = false;
    peerNote(m);
    X.shareCard && X.clientVersion().then(function (v) { el.share.hidden = !(v !== null && v >= X.MIN.share); });
  }

  function checkout() {
    el.quiz.hidden = true;
    el.checkout.hidden = false;
    el.checkout.innerHTML = '正在结账<span class="dots"><i></i><i></i><i></i></span>';
    var m = M.build(D, L, state.answers, state.seed);
    later(function () {
      showResult(m, true);
      X.vibrate('medium');
      later(scrollToIdentity, 700);
      persist(m);
    }, 700);
  }

  function persist(m) {
    var rec = { a: L.encode(state.answers), s: state.seed, k: m.key, h: state.hl, t: Date.now() };
    X.storageSet(STORE_KEY, rec).then(function (ok) { if (ok) state.lastSaved = rec; });
  }

  var againTimer = 0;
  function onAgain() {
    if (el.again.getAttribute('data-armed') !== '1') {
      el.again.setAttribute('data-armed', '1');
      el.again.textContent = '再点一次：清空这张，重新结';
      el.again.classList.add('armed');
      X.vibrate('light');
      clearTimeout(againTimer);
      againTimer = setTimeout(disarmAgain, 6000);
      return;
    }
    disarmAgain();
    restart();
  }
  function disarmAgain() {
    clearTimeout(againTimer);
    el.again.removeAttribute('data-armed');
    el.again.textContent = '再结一单';
    el.again.classList.remove('armed');
  }

  function restart() {
    state.answers = [];
    state.draft = [];
    state.prev = null;
    state.seed = newSeed();
    state.model = null;
    state.image = null;
    state.hl = -1;
    disarmAgain();
    el.items.classList.remove('pickable');
    el.items.innerHTML = '';
    el.result.innerHTML = '';
    el.result.hidden = true;
    $('app').classList.remove('done');
    el.pending.hidden = false;
    var teaser = el.pending.querySelector('.r-teaser');
    if (teaser) teaser.hidden = false;
    var pt = $('pending-t');
    if (pt) pt.textContent = '把今年放上收银台';
    el.no.textContent = fmtNo(state.seed);
    setCustomer('', false);
    el.acts.hidden = true;
    el.quiz.hidden = false;
    paintQuestion();
    showLastChip();
    el.stage.scrollTop = 0;
  }

  // 从答案恢复整张小票（上次记录 / 评论区快照）
  function restore(rec) {
    var answers = L.decode(D, rec.a);
    if (!answers) return false;
    state.answers = answers;
    state.seed = Number(rec.s) || newSeed();
    el.no.textContent = fmtNo(state.seed);
    var sc = scene();
    setCustomer(sc ? sc.customer || sc.t : '', false);
    var html = '';
    for (var qi = 0; qi < N; qi++) {
      html += M.linesFor(D, L, answers, state.seed, qi).map(function (ln) { return itemHTML(ln, false); }).join('');
    }
    el.items.innerHTML = html;
    showResult(M.build(D, L, answers, state.seed), false, Number(rec.h));
    setTimeout(scrollToIdentity, 30);
    return true;
  }

  function showLastChip() {
    var rec = state.lastSaved;
    if (!rec || state.answers.length) { el.last.hidden = true; return; }
    var id = L.identity(D, rec.k);
    if (!id || !L.decode(D, rec.a)) { el.last.hidden = true; return; }
    el.last.innerHTML = '上次结出 <b>「' + esc(id.name) + '」</b> · 查看那张小票';
    el.last.hidden = false;
  }

  // ---------- 出图 / 保存 / 评论 ----------
  function getImage() {
    if (!state.image) state.image = R.renderCard(state.model, state.hl);
    return state.image;
  }
  function getLongImage() {
    return R.renderReceipt(state.model, state.hl);
  }

  function previewSheet(dataUrl, msg, long) {
    var s = document.createElement('div');
    s.className = long ? 'sheet long' : 'sheet';
    s.innerHTML = (long ? '<div class="sheet-scroll"><img alt="我的 2026 人生小票"></div>' : '<img alt="我的 2026 人生小票">') +
      '<p></p><button type="button">关闭</button>';
    s.querySelector('img').src = dataUrl;
    s.querySelector('p').textContent = msg;
    s.querySelector('button').addEventListener('click', function () { document.body.removeChild(s); });
    document.body.appendChild(s);
  }

  function pressing(btn, on, label) {
    btn.disabled = on;
    if (on) { btn.setAttribute('data-label', btn.textContent); btn.textContent = label; }
    else if (btn.getAttribute('data-label')) btn.textContent = btn.getAttribute('data-label');
  }

  var acting = false;
  // 存相册：写入相册那一下必须直接写在 click 回调里（服务端安全检测 JS-MEDIA-001），所以没有包成函数
  function bindSave(btn, long) {
    btn.addEventListener('click', async function () {
      if (acting || !state.model) return;
      acting = true;
      pressing(btn, true, '正在出图…');
      var img = null;
      try {
        await new Promise(function (r) { setTimeout(r, 30); }); // 让按钮状态先绘制
        img = long ? getLongImage() : getImage();
        var t = await X.albumTarget(img);
        if (!t) {
          previewSheet(img, long ? '当前环境不支持直接保存 · 长票可上下滑动查看' : '当前环境不支持直接保存，可以截图保存这张小票', long);
        } else {
          await t.api.saveImageToPhotosAlbum({ filePath: t.filePath });
          toast('已保存到相册');
          X.vibrate('medium');
        }
      } catch (e) {
        toast(img ? '保存没成功，请检查相册权限后再试' : '出图失败，请重试');
      } finally {
        pressing(btn, false);
        acting = false;
      }
    });
  }

  async function onComment() {
    if (acting || !state.model) return;
    acting = true;
    pressing(el.comment, true, '正在出图…');
    try {
      await new Promise(function (r) { setTimeout(r, 30); });
      var m = state.model;
      var content = '我的 2026 结出了「' + m.identity.name + '」，年度自评「' + m.rating.key + '」。你结出了什么？';
      var r = await X.postComment({
        content: content,
        dataUrl: getImage(),
        snapshot: { v: SNAP_V, a: L.encode(state.answers), s: state.seed, k: m.key, n: m.identity.name, h: state.hl },
        saveToAlbum: true
      });
      if (!r.ok) {
        if (r.reason === 'unavailable') toast('请升级小红书到最新版后再晒到评论区', 2400);
        else toast('没能打开评论区，可以先保存小票再去评论区晒', 2400);
      }
    } catch (e) {
      toast('没能打开评论区，请重试');
    } finally {
      pressing(el.comment, false);
      acting = false;
    }
  }

  async function onShare() {
    var r = await X.shareCard();
    if (!r.ok && r.reason !== 'unavailable') toast(r.errCode === 15503 ? '今天分享次数用完啦' : '分享没成功，请稍后再试');
  }

  // ---------- 启动 ----------
  function bind() {
    el.opts.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.opt') : null;
      if (!b) return;
      onOpt(Number(b.getAttribute('data-i')), b);
    });
    el.go.addEventListener('click', onGo);
    el.items.addEventListener('click', function (e) {
      if (!state.model) return;
      var li = e.target.closest ? e.target.closest('.r-item') : null;
      if (!li) return;
      setHighlight(Array.prototype.indexOf.call(el.items.children, li), true);
    });
    el.back.addEventListener('click', undo);
    el.again.addEventListener('click', onAgain);
    bindSave(el.save, false);
    bindSave(el.long, true);
    el.comment.addEventListener('click', onComment);
    el.share.addEventListener('click', onShare);
    el.last.addEventListener('click', function () {
      if (state.lastSaved) restore(state.lastSaved);
    });
  }

  function fixHeight() {
    var h = window.innerHeight;
    if (h) document.documentElement.style.setProperty('--app-height', h + 'px');
  }

  async function boot() {
    fixHeight();
    window.addEventListener('resize', fixHeight);
    el.no.textContent = fmtNo(state.seed);
    paintQuestion();
    bind();
    document.documentElement.classList.add('js');

    X.applySafeTop(10);

    var snap = await X.readSnapshot();
    if (snap && snap.v === SNAP_V && snap.k) {
      var pid = L.identity(D, snap.k);
      if (pid) {
        state.peer = { key: snap.k, name: pid.name };
        el.peer.innerHTML = '你点开了 TA 的小票：<b>「' + esc(pid.name) + '」</b>。结一张你自己的，看看是不是同款顾客？';
        el.peer.hidden = false;
      }
    }

    var last = await X.storageGet(STORE_KEY);
    if (last.ok && last.value && last.value.a) {
      state.lastSaved = last.value;
      showLastChip();
    }
  }

  boot();
}());
