/* 2026 人生小票 · 计分逻辑 v2（纯函数，浏览器与 Node 模拟共用）
 *
 * answers：长度 = 题数的数组。answers[0] 是场景题（下标），之后单选题是下标，多选题是下标数组。
 * 选项字段：d 维度权重、gain 收获点、flag 隐藏款触发标记、why 判定依据短语。
 */
(function (root) {
  'use strict';

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // 第 qi 题的题目对象（0 = 场景题）
  function question(data, qi) {
    return qi === 0 ? data.sceneQ : data.questions[qi - 1];
  }
  function options(data, qi) {
    return qi === 0 ? data.scenes : data.questions[qi - 1].opts;
  }
  function count(data) { return data.questions.length + 1; }

  function picks(a) {
    if (a === null || a === undefined) return [];
    return Array.isArray(a) ? a : [a];
  }

  function score(data, answers) {
    var dims = {};
    var lastTouch = {};
    data.dims.forEach(function (k) { dims[k] = 0; lastTouch[k] = -1; });
    var gain = 0;
    var gainPicks = 0;
    var flags = {};
    var contrib = [];
    var order = 0;
    for (var qi = 1; qi < answers.length; qi++) {
      var opts = options(data, qi);
      picks(answers[qi]).forEach(function (oi) {
        var opt = opts[oi];
        if (!opt) return;
        var d = opt.d || {};
        for (var k in d) {
          if (own(d, k) && own(dims, k)) {
            dims[k] += d[k];
            lastTouch[k] = order;
          }
        }
        order += 1;
        gain += opt.gain || 0;
        if (qi === data.config.gainQ && opt.gain > 0) gainPicks += 1;
        if (opt.flag) flags[opt.flag] = (flags[opt.flag] || 0) + 1;
        contrib.push({ qi: qi, oi: oi, d: d, why: opt.why });
      });
    }
    // 相对分：除以「随机作答」的期望得分，反映「比一般人更多花在了哪」
    var adj = {};
    var norm = data.norm || {};
    data.dims.forEach(function (k) { adj[k] = norm[k] ? dims[k] / norm[k] : dims[k]; });
    return { dims: dims, adj: adj, lastTouch: lastTouch, gain: gain, gainPicks: gainPicks, flags: flags, contrib: contrib, answers: answers };
  }

  function rankDims(data, s) {
    return data.dims.slice().sort(function (a, b) {
      if (Math.abs(s.adj[b] - s.adj[a]) > 1e-9) return s.adj[b] - s.adj[a];
      return s.lastTouch[b] - s.lastTouch[a]; // 同分：最近一次加分的维度优先
    });
  }

  function identityKey(data, s) {
    var c = data.config;
    var f = s.flags;
    // 大结果本人：收获够多且有硬核大结果，自评选了最高档
    if (f.best && f.bigwin && s.gainPicks >= c.bigGains) return 'big';
    // 硬扛冠军：最难的一年，靠自己扛过来，「没什么，但我还在」
    if (f.low && f.self && f.still) return 'tough';
    var vals = data.dims.map(function (k) { return s.adj[k]; });
    if (Math.max.apply(null, vals) / Math.max(0.01, Math.min.apply(null, vals)) <= c.soberRatio) return 'sober';
    var r = rankDims(data, s);
    return r[0] + '+' + r[1];
  }

  function identity(data, key) {
    return data.identities[key] || data.hidden[key] || null;
  }

  // 年度评级 = 年度自评：档位直接来自用户自己选的那一项，不替用户拔高或压低。
  // 唯一的细分：自评「超值」的人，收获够多盖「夯」，否则盖「顶级」（verdictLite 判词）
  function rating(data, s) {
    var c = data.config;
    var rs = data.ratings;
    var opt = options(data, c.ratingQ)[s.answers[c.ratingQ]];
    var tier = opt && typeof opt.tier === 'number' ? opt.tier : 3;
    var gq = 0;
    picks(s.answers[c.gainQ]).forEach(function (oi) {
      var o = options(data, c.gainQ)[oi];
      if (o) gq += o.gain || 0;
    });
    var lite = false;
    if (tier === 0 && gq < c.gainUp) { tier = 1; lite = true; }
    tier = Math.max(0, Math.min(rs.length - 1, tier));
    var text = (opt && (lite && opt.verdictLite ? opt.verdictLite : opt.verdict)) || '';
    return { key: rs[tier].key, tier: tier, text: text };
  }

  // 判定依据：取对结果贡献最大的 2–3 个答案的 why 短语
  function reasons(data, s, key, n) {
    return reasonPicks(data, s, key, n).map(function (c) { return c.why; });
  }

  // 对结果贡献最大的答案（按答题顺序）；first 为贡献最大的那一个
  function reasonPicks(data, s, key, n) {
    n = n || 3;
    var weight;
    if (key === 'big') {
      weight = function (c) {
        var o = options(data, c.qi)[c.oi] || {};
        return (/bigwin|best/.test(o.flag || '') ? 10 : 0) + (o.gain || 0) * 2;
      };
    } else if (key === 'tough') {
      weight = function (c) { return /low|self|still/.test(flagOf(data, c)) ? 10 : 0; };
    } else if (key === 'sober') {
      weight = function (c) { return total(c.d); };
    } else {
      var r = key.split('+');
      var n0 = (data.norm && data.norm[r[0]]) || 1;
      var n1 = (data.norm && data.norm[r[1]]) || 1;
      weight = function (c) { return (c.d[r[0]] || 0) / n0 * 2 + (c.d[r[1]] || 0) / n1; };
    }
    var list = s.contrib.map(function (c, i) {
      return { c: c, w: weight(c), i: i };
    }).filter(function (x) { return x.w > 0; });
    list.sort(function (a, b) { return b.w - a.w || a.i - b.i; });
    var seenQ = {};
    var out = [];
    for (var i = 0; i < list.length && out.length < n; i++) {
      var c = list[i].c;
      if (seenQ[c.qi]) continue;
      seenQ[c.qi] = true;
      out.push(c);
    }
    var first = out[0] || null;
    var ranked = list.map(function (x) { return x.c; });
    out = out.filter(function (c) { return c.why; });
    out.sort(function (a, b) { return a.qi - b.qi; }); // 按答题顺序读起来更顺
    out.first = first;
    out.ranked = ranked; // 全部有贡献的答案，按贡献降序
    return out;
  }

  function total(d) {
    var t = 0;
    for (var k in d) if (own(d, k)) t += d[k];
    return t;
  }
  function flagOf(data, c) {
    var o = options(data, c.qi)[c.oi];
    return (o && o.flag) || '';
  }

  // 「支出构成」：六个去向占比（%），按占比降序
  // keep：只统计这些维度（结果页只列用户真选过的维度）
  function shares(data, s, keep) {
    var ks = keep ? data.dims.filter(function (k) { return keep[k]; }) : data.dims;
    var sum = 0;
    ks.forEach(function (k) { sum += Math.max(0, s.adj[k]); });
    var raw = ks.map(function (k) {
      return { k: k, name: data.dimNames[k], v: s.dims[k], p: sum ? Math.max(0, s.adj[k]) / sum * 100 : 0 };
    });
    // 最大余数法取整，保证合计 100
    var floor = 0;
    raw.forEach(function (b) { b.pct = Math.floor(b.p); floor += b.pct; });
    var rest = sum ? 100 - floor : 0;
    raw.slice().sort(function (a, b) { return (b.p - b.pct) - (a.p - a.pct); }).forEach(function (b) {
      if (rest > 0) { b.pct += 1; rest -= 1; }
    });
    raw.sort(function (a, b) { return b.p - a.p; });
    return raw;
  }

  // ---------- 答案序列化（Storage / 评论快照） ----------
  // 每题一段，用 - 分隔；多选题把下标连写（选项不超过 10 个）
  function encode(answers) {
    return answers.map(function (a) { return picks(a).join(''); }).join('-');
  }

  function decode(data, str) {
    var parts = String(str || '').split('-');
    var n = count(data);
    if (parts.length !== n) return null;
    var out = [];
    for (var qi = 0; qi < n; qi++) {
      var q = question(data, qi);
      var len = options(data, qi).length;
      var p = parts[qi];
      if (!/^\d+$/.test(p)) return null;
      var idx = p.split('').map(Number);
      for (var j = 0; j < idx.length; j++) {
        if (idx[j] >= len || idx.indexOf(idx[j]) !== j) return null;
      }
      if (q.type === 'multi') {
        if (idx.length < 1 || idx.length > q.max) return null;
        out.push(idx.sort(function (a, b) { return a - b; }));
      } else {
        if (idx.length !== 1) return null;
        out.push(idx[0]);
      }
    }
    return out;
  }

  var api = {
    question: question, options: options, count: count, picks: picks,
    score: score, rankDims: rankDims, identityKey: identityKey, identity: identity,
    rating: rating, reasons: reasons, reasonPicks: reasonPicks, shares: shares, encode: encode, decode: decode
  };
  root.ReceiptLogic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
