/* 2026 人生小票 · 小票数据模型 v2
 * 同一份 answers + seed 永远生成同一张小票（DOM、出图、快照共用）。
 * 小票上每个字段都来自答案；seed 只决定同一档位内的具体数字。
 */
(function (root) {
  'use strict';

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function between(r, range) {
    if (typeof range === 'number') return range;
    if (!range) return 0;
    var lo = range[0];
    var hi = range[1];
    return lo + Math.floor(r() * (hi - lo + 1));
  }

  function money(n) {
    var neg = n < 0;
    var s = Math.abs(n).toFixed(2);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-¥' : '¥') + parts.join('.');
  }

  function num(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function fill(text, scene) {
    if (!text) return text;
    return String(text)
      .replace(/\{main\}/g, scene ? scene.main : '主线')
      .replace(/\{mainItem\}/g, scene ? scene.mainItem : '主线任务');
  }

  function sceneOf(data, answers) {
    var i = answers && answers.length ? answers[0] : null;
    return (i !== null && i !== undefined) ? data.scenes[i] || null : null;
  }

  // 一行商品：左边商品名 + 数量（只有按档位估算的时长类才有数量），右边是备注
  function itemLine(opt, r, scene, qi, oi) {
    var qtyText = '';
    if (opt.qty && opt.unit !== undefined && opt.unit !== '') {
      var qty = between(r, opt.qty);
      qtyText = opt.unit === '%' ? qty + '%' : '×' + num(qty) + ' ' + opt.unit;
    }
    return { qi: qi, oi: oi, name: fill(opt.item, scene), qtyText: qtyText, note: opt.note || '' };
  }

  // 第 qi 题打印出的商品行（多选题可能多行）；与 build() 结果一致
  function linesFor(data, L, answers, seed, qi) {
    var scene = sceneOf(data, answers);
    // 第 1 题（身份登记）也打一行，兑现「每个答案都会打印在小票上」
    if (qi === 0) {
      if (!scene) return [];
      var oi0 = L.picks(answers[0])[0];
      return [{ qi: 0, oi: oi0, name: '顾客登记 · ' + (scene.customer || scene.t), qtyText: '', note: '已登记' }];
    }
    var opts = L.options(data, qi);
    return L.picks(answers[qi]).map(function (oi) {
      var r = rng(seed + qi * 7919 + oi * 104729);
      return itemLine(opts[oi], r, scene, qi, oi);
    }).filter(function (ln) { return ln.name; });
  }

  // 收集所有已选选项的 tag（含场景）
  function tagsOf(data, L, answers) {
    var tags = {};
    for (var qi = 0; qi < answers.length; qi++) {
      var opts = L.options(data, qi);
      L.picks(answers[qi]).forEach(function (oi) {
        var o = opts[oi];
        if (!o) return;
        (o.tags || []).forEach(function (t) { tags[t] = true; });
        if (o.flag) tags[o.flag] = true;
      });
    }
    return tags;
  }

  // 店长手写备注：命中条件、优先级最高的一组里，用 seed 选一句
  function prideNote(data, tags, key, seed) {
    var best = -1;
    var hits = [];
    (data.pride || []).forEach(function (rule) {
      var all = rule.all || [];
      var any = rule.any || [];
      var not = rule.not || [];
      if (rule.key && rule.key.indexOf(key) < 0) return;
      for (var i = 0; i < all.length; i++) if (!tags[all[i]]) return;
      if (any.length && !any.some(function (t) { return tags[t]; })) return;
      if (not.some(function (t) { return tags[t]; })) return;
      var p = rule.p || 0;
      if (p > best) { best = p; hits = [rule]; }
      else if (p === best) hits.push(rule);
    });
    if (!hits.length) return '';
    var r = rng(seed ^ 0x51ED);
    return hits[Math.floor(r() * hits.length)].text;
  }

  function weightSum(d) {
    var t = 0;
    for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) t += d[k];
    return t;
  }

  function build(data, L, answers, seed) {
    var scene = sceneOf(data, answers);
    var items = [];
    for (var qi = 0; qi < answers.length; qi++) {
      linesFor(data, L, answers, seed, qi).forEach(function (ln) { items.push(ln); });
    }
    var s = L.score(data, answers);
    var key = L.identityKey(data, s);
    var id = L.identity(data, key);
    var cfg = data.config;
    var payOpt = L.options(data, cfg.payQ)[answers[cfg.payQ]];
    var couponOpt = L.options(data, cfg.couponQ)[answers[cfg.couponQ]];
    var gains = L.picks(answers[cfg.gainQ]).map(function (oi) { return L.options(data, cfg.gainQ)[oi]; });
    var change = gains.length ? (gains[0].change || gains[0].item) : '';
    var tags = tagsOf(data, L, answers);
    var bestId = id && id.best ? L.identity(data, id.best) : null;
    var rivalId = id && id.rival ? L.identity(data, id.rival) : null;
    // 专属标签 + 默认「本单主打」：按对身份的贡献排序，取第一个带 label 的答案
    var picksR = L.reasonPicks(data, s, key, 6);
    var cands = picksR.ranked.concat(s.contrib.slice().sort(function (a, b) {
      return weightSum(b.d) - weightSum(a.d);
    }));
    var label = '';
    var featured = -1;
    for (var ci = 0; ci < cands.length; ci++) {
      var co = L.options(data, cands[ci].qi)[cands[ci].oi];
      if (co && co.label) {
        label = co.label;
        for (var ii = 0; ii < items.length; ii++) {
          if (items[ii].qi === cands[ci].qi && items[ii].oi === cands[ci].oi) { featured = ii; break; }
        }
        break;
      }
    }
    // 没有带 label 的相关答案时，主打圈在贡献最大的那一行
    if (featured < 0 && picksR.ranked.length) {
      var top = picksR.ranked[0];
      for (var jj = 0; jj < items.length; jj++) if (items[jj].qi === top.qi && items[jj].oi === top.oi) { featured = jj; break; }
    }
    if (featured < 0 && items.length) featured = 0;
    var picks2 = [];
    picksR.ranked.forEach(function (c) {
      for (var t = 0; t < items.length; t++) {
        if (items[t].qi === c.qi && items[t].oi === c.oi && picks2.indexOf(t) < 0) picks2.push(t);
      }
    });
    for (var u = 0; u < items.length; u++) if (picks2.indexOf(u) < 0) picks2.push(u);
    // 支出构成：每个答案只记到一个维度（相对权重最大的那个）；只列有来源的维度，并写出来源条目
    var src = {};
    var nrm = data.norm || {};
    s.contrib.forEach(function (c) {
      var best = null;
      var bv = 0;
      data.dims.forEach(function (dk) {
        var v = (c.d[dk] || 0) / (nrm[dk] || 1);
        if (v > bv) { bv = v; best = dk; }
      });
      if (!best) return;
      var it = null;
      for (var q = 0; q < items.length; q++) if (items[q].qi === c.qi && items[q].oi === c.oi) { it = items[q]; break; }
      if (!it) return;
      var nm = it.name;
      var cut = nm.indexOf(' · ');
      if (cut > 0) {
        var head = nm.slice(0, cut);
        var isDim = false;
        for (var dn in data.dimNames) if (data.dimNames[dn] === head) isDim = true;
        if (head === data.dimNames[best]) nm = nm.slice(cut + 3);
        else if (isDim && it.note) nm = it.note;
        else nm = head + nm.slice(cut + 3);
      }
      (src[best] = src[best] || []).push({ name: nm, w: c.d[best] });
    });
    var bars = L.shares(data, s, src).map(function (b) {
      b.src = (src[b.k] || []).slice().sort(function (x, y) { return y.w - x.w; })
        .map(function (x) { return x.name; })
        .filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 2);
      return b;
    });
    var no = String(seed % 100000000);
    while (no.length < 8) no = '0' + no;
    return {
      no: '2026-' + no.slice(0, 4) + '-' + no.slice(4),
      barcode: '20261231' + no,
      issuer: data.config.issuer ? '开票方 · ' + data.config.issuer : '',
      scene: scene ? scene.t : '',
      customer: scene ? scene.customer || scene.t : '',
      items: items,
      count: items.length,
      pay: payOpt ? payOpt.pay : '',
      change: change,
      points: s.gain,
      key: key,
      identity: id,
      best: bestId ? { name: bestId.name, why: id.bestWhy || '' } : null,
      rival: rivalId ? { name: rivalId.name, why: id.rivalWhy || '' } : null,
      traits: (id && id.traits) || [],
      label: label,
      featured: featured,
      order: picks2, // 分享卡挑条目的顺序
      reasons: L.reasons(data, s, key, 3),
      pride: prideNote(data, tags, key, seed),
      coupon: couponOpt ? couponOpt.coupon : '',
      rating: L.rating(data, s),
      bars: bars,
      rarity: data.rarity[key] || null
    };
  }

  root.ReceiptModel = { build: build, linesFor: linesFor, money: money, rng: rng, fill: fill, sceneOf: sceneOf, tagsOf: tagsOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ReceiptModel;
}(typeof window !== 'undefined' ? window : globalThis));
