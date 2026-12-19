/* 2026 人生小票 · Canvas 出图（保存相册 / 带图评论用） */
(function () {
  'use strict';

  var W = 375;          // 逻辑宽度
  var SCALE = 2;        // 输出 750px 宽
  var PAD = 22;         // 画布左右留白（深色背景）
  var RX = PAD;         // 小票左边
  var RW = W - PAD * 2; // 小票宽度
  var IN = 18;          // 小票内边距
  var PAPER = '#fffdf6';
  var INK = '#2b2a28';
  var MUTED = '#8a857c';
  var RED = '#d63a3a';
  var SANS = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  var MONO = '"SF Mono", Menlo, "Courier New", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", monospace';
  var HAND = '"Kaiti SC", STKaiti, KaiTi, -apple-system, "PingFang SC", sans-serif';

  function font(size, weight, family) {
    return (weight || 400) + ' ' + size + 'px ' + (family || MONO);
  }

  // 按字符折行（中英混排）
  function wrap(ctx, text, maxW) {
    var lines = [];
    var cur = '';
    var noStart = '，。、！？；：）」』》…,.!?;:)';
    for (var i = 0; i < text.length; i++) {
      var t = cur + text.charAt(i);
      // 行首避头标点：允许标点挤进上一行
      if (ctx.measureText(t).width > maxW && cur && noStart.indexOf(text.charAt(i)) < 0) {
        lines.push(cur);
        cur = text.charAt(i);
      } else {
        cur = t;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function fitText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    var s = text;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }

  function dashed(ctx, y, dash) {
    ctx.save();
    ctx.strokeStyle = '#b9b3a7';
    ctx.lineWidth = 1;
    ctx.setLineDash(dash || [4, 3]);
    ctx.beginPath();
    ctx.moveTo(RX + IN, y + 0.5);
    ctx.lineTo(RX + RW - IN, y + 0.5);
    ctx.stroke();
    ctx.restore();
  }

  function doubleLine(ctx, y) {
    ctx.save();
    ctx.fillStyle = '#3a3936';
    ctx.fillRect(RX + IN, y, RW - IN * 2, 1);
    ctx.fillRect(RX + IN, y + 3, RW - IN * 2, 1);
    ctx.restore();
  }

  function row(ctx, y, left, right, opt) {
    opt = opt || {};
    ctx.font = font(opt.size || 13, opt.weight || 400);
    ctx.fillStyle = opt.color || INK;
    ctx.textAlign = 'right';
    ctx.fillText(right, RX + RW - IN, y);
    var rw = ctx.measureText(right).width;
    ctx.textAlign = 'left';
    ctx.fillStyle = opt.leftColor || opt.color || INK;
    ctx.fillText(fitText(ctx, left, RW - IN * 2 - rw - 12), RX + IN, y);
  }

  function barcodeBars(code) {
    var bars = [];
    for (var i = 0; i < code.length; i++) {
      var d = code.charCodeAt(i) % 10;
      bars.push(1 + (d % 3), 1 + ((d >> 1) % 2), 2 + (d % 2), 1 + ((d + i) % 2));
    }
    return bars; // 交替：黑, 白, 黑, 白…
  }

  function tag(ctx, x, y, text, bg, fg, align) {
    ctx.font = font(11, 700, SANS);
    var tw = ctx.measureText(text).width + 12;
    var left = align === 'center' ? x - tw / 2 : x;
    ctx.fillStyle = bg;
    ctx.fillRect(left, y - 13, tw, 17);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.fillText(text, left + tw / 2, y);
    return tw;
  }

  // 手绘感红圈：胶囊形，首尾略微错开，像笔画了一圈
  function penCircle(ctx, x, y, w, h) {
    var r = h / 2;
    function pill(dx, dy, over) {
      ctx.beginPath();
      ctx.moveTo(x + r + dx + 8, y + dy - 1.5);
      ctx.lineTo(x + w - r + dx, y + dy);
      ctx.arc(x + w - r + dx, y + r + dy, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x + r + dx, y + h + dy);
      ctx.arc(x + r + dx, y + r + dy, r, Math.PI / 2, Math.PI * 1.5);
      ctx.lineTo(x + r + dx + 8 + over, y + dy + 1);
      ctx.stroke();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(214, 58, 58, 0.85)';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    pill(0, 0, 18);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    pill(1.2, -0.8, 0);
    ctx.restore();
  }

  // 两遍绘制：第一遍只量高度，第二遍真正绘制
  function layout(ctx, m, hl, draw) {
    var y = 34; // 小票顶部（留出锯齿）
    var top = y;
    var lines;
    var CW = RW - IN * 2;
    function T(fn) { if (draw) fn(); }

    y += 22;
    T(function () {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6d6860';
      ctx.font = font(12);
      ctx.fillText('★ 人生便利店 ★', W / 2, y);
    });
    y += 28;
    T(function () {
      ctx.fillStyle = '#1f1e1c';
      ctx.font = font(20, 800, SANS);
      ctx.fillText('2026 年度结算小票', W / 2, y);
    });
    y += 22;
    T(function () { row(ctx, y, '收银员：时间', 'No. ' + m.no, { size: 11, color: MUTED }); });
    y += 16;
    T(function () { row(ctx, y, '顾客：' + (m.customer || '—'), '2026-12-31 23:59', { size: 11, color: MUTED }); });
    y += 12;
    T(function () { doubleLine(ctx, y); });

    // —— 抬头：身份（评论区缩略图第一眼就要看到）——
    y += 26;
    T(function () {
      ctx.textAlign = 'center';
      ctx.fillStyle = MUTED;
      ctx.font = font(12);
      ctx.fillText('本年度你结出的身份是', W / 2, y);
    });
    y += 40;
    T(function () {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1b1a18';
      ctx.font = font(32, 900, SANS);
      ctx.fillText(m.identity.name, W / 2, y);
    });
    if (m.identity.hidden) {
      y += 24;
      T(function () { tag(ctx, W / 2, y, '隐藏款', RED, '#fff', 'center'); });
    }
    if (m.traits.length) {
      ctx.font = font(12.5, 400, SANS);
      lines = wrap(ctx, m.traits.join(' · '), CW);
      y += 6;
      lines.forEach(function (ln) {
        y += 19;
        T(function () {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#3b3a37';
          ctx.font = font(12.5, 400, SANS);
          ctx.fillText(ln, W / 2, y);
        });
      });
    }
    if (m.rarity || m.label) {
      y += 24;
      T(function () {
        ctx.textAlign = 'center';
        ctx.font = font(12);
        var parts = [];
        if (m.rarity) parts.push('本店仅 ' + m.rarity + '% 顾客结出此单');
        ctx.fillStyle = '#5c5850';
        if (parts.length) ctx.fillText(parts.join(''), W / 2, y);
      });
      if (m.label) {
        y += 24;
        T(function () {
          ctx.font = font(11, 700, SANS);
          var t1 = '专属标签';
          var t2 = m.label;
          var w1 = ctx.measureText(t1).width + 12;
          var w2 = ctx.measureText(t2).width + 14;
          var x0 = W / 2 - (w1 + w2) / 2;
          ctx.fillStyle = '#3a3936';
          ctx.fillRect(x0, y - 13, w1, 18);
          ctx.strokeStyle = '#3a3936';
          ctx.lineWidth = 1;
          ctx.strokeRect(x0 + w1 + 0.5, y - 12.5, w2 - 1, 17);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fffdf6';
          ctx.fillText(t1, x0 + w1 / 2, y);
          ctx.fillStyle = INK;
          ctx.fillText(t2, x0 + w1 + w2 / 2, y);
        });
      }
    }
    y += 16;
    T(function () { dashed(ctx, y); });
    y += 8;

    // —— 商品明细 ——
    m.items.forEach(function (it, idx) {
      y += 21 + (hl >= 0 && idx === hl ? 12 : 0) + (hl >= 0 && idx === hl + 1 ? 6 : 0);
      T(function () {
        var isHl = idx === hl;
        ctx.font = font(13, isHl ? 700 : 400);
        var aw = ctx.measureText(it.note).width;
        ctx.textAlign = 'right';
        ctx.fillStyle = isHl ? RED : INK;
        ctx.fillText(it.note, RX + RW - IN, y);
        ctx.textAlign = 'left';
        var maxW = CW - aw - 10;
        var name = fitText(ctx, it.name, maxW);
        ctx.fillText(name, RX + IN, y);
        var nw = ctx.measureText(name).width;
        if (it.qtyText) {
          ctx.font = font(11.5);
          ctx.fillStyle = isHl ? RED : MUTED;
          if (nw + 6 + ctx.measureText(it.qtyText).width <= maxW) ctx.fillText(it.qtyText, RX + IN + nw + 6, y);
        }
        if (isHl) {
          penCircle(ctx, RX + IN - 8, y - 17, CW + 16, 24);
          ctx.save();
          ctx.translate(RX + RW - IN - 2, y - 20);
          ctx.rotate(-4 * Math.PI / 180);
          ctx.font = font(10, 700, SANS);
          ctx.textAlign = 'right';
          ctx.fillStyle = RED;
          ctx.fillText('本单主打', 0, 0);
          ctx.restore();
        }
      });
    });

    y += 12;
    T(function () { dashed(ctx, y); });
    y += 6;
    y += 18;
    T(function () { row(ctx, y, '合计', m.count + ' 件', { size: 17, weight: 800 }); });
    y += 21;
    T(function () { row(ctx, y, '支付方式', m.pay); });
    if (m.change) {
      y += 19;
      T(function () { row(ctx, y, '找零', m.change); });
    }
    y += 19;
    T(function () { row(ctx, y, '本年积分', '+' + m.points, { leftColor: MUTED }); });
    y += 12;
    T(function () { doubleLine(ctx, y); });
    y += 6;

    // —— 身份说明 + 判定依据 ——
    ctx.font = font(13, 400, SANS);
    lines = wrap(ctx, m.identity.line, CW - 4);
    lines.forEach(function (ln) {
      y += 21;
      T(function () {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#3b3a37';
        ctx.font = font(13, 400, SANS);
        ctx.fillText(ln, RX + IN + 2, y);
      });
    });
    if (m.reasons.length) {
      ctx.font = font(12, 400, SANS);
      var why = '你说' + m.reasons.join('，') + '。';
      lines = wrap(ctx, why, CW - 16 - 52);
      var wTop = y + 10;
      var wH = lines.length * 18 + 12;
      T(function () {
        ctx.fillStyle = '#f6f1e6';
        ctx.fillRect(RX + IN, wTop, CW, wH);
        tag(ctx, RX + IN + 8, wTop + 20, '判定依据', '#8a857c', '#fff', 'left');
      });
      lines.forEach(function (ln, i) {
        T(function () {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#6d6860';
          ctx.font = font(12, 400, SANS);
          ctx.fillText(ln, RX + IN + 8 + 58, wTop + 20 + i * 18);
        });
      });
      y = wTop + wH;
    }

    // —— 支出构成 + 评级印章 ——
    y += 22;
    T(function () {
      ctx.textAlign = 'left';
      ctx.font = font(11);
      ctx.fillStyle = MUTED;
      ctx.fillText('年度支出构成 · 按你选的', RX + IN, y);
    });
    var barsTop = y;
    var maxPct = Math.max.apply(null, m.bars.map(function (b) { return b.pct; })) || 1;
    m.bars.forEach(function (b) {
      y += 17;
      T(function () {
        ctx.textAlign = 'left';
        ctx.font = font(12);
        ctx.fillStyle = '#5c5850';
        ctx.fillText(b.name, RX + IN, y);
        var tx = RX + IN + 38;
        var tw = CW - 38 - 34 - 92;
        ctx.fillStyle = '#ece7dc';
        ctx.fillRect(tx, y - 9, tw, 8);
        ctx.fillStyle = '#3a3936';
        ctx.fillRect(tx, y - 9, Math.max(2, tw * b.pct / maxPct), 8);
        ctx.textAlign = 'right';
        ctx.fillStyle = MUTED;
        ctx.fillText(b.pct + '%', RX + RW - IN - 92, y);
      });
      if (b.src && b.src.length) {
        y += 13;
        T(function () {
          ctx.textAlign = 'left';
          ctx.font = font(10, 400, SANS);
          ctx.fillStyle = '#a39d92';
          ctx.fillText(fitText(ctx, b.src.join('、'), CW - 38 - 92), RX + IN + 38, y);
        });
        y += 3;
      }
    });
    var barsMid = (barsTop + y) / 2 - 2;
    T(function () { stamp(ctx, RX + RW - IN - 40, barsMid, m.rating.key); });

    ctx.font = font(12.5);
    lines = wrap(ctx, m.rating.text || '', CW);
    y += 10;
    lines.forEach(function (ln) {
      y += 19;
      T(function () {
        ctx.textAlign = 'center';
        ctx.fillStyle = RED;
        ctx.font = font(12.5);
        ctx.fillText(ln, W / 2, y);
      });
    });

    // —— 店长手写备注 ——
    if (m.pride) {
      y += 26;
      T(function () {
        ctx.textAlign = 'left';
        ctx.font = font(10.5, 400, SANS);
        ctx.fillStyle = 'rgba(192, 57, 43, 0.75)';
        ctx.fillText('店 长 手 写 备 注', RX + IN + 4, y);
      });
      ctx.font = font(15, 600, HAND);
      lines = wrap(ctx, m.pride, CW - 16);
      var pTop = y;
      lines.forEach(function (ln) {
        y += 24;
        T(function () {
          ctx.save();
          ctx.translate(RX + IN + 6, y);
          ctx.rotate(-1.2 * Math.PI / 180);
          ctx.textAlign = 'left';
          ctx.fillStyle = '#c0392b';
          ctx.font = font(15, 600, HAND);
          ctx.fillText(ln, 0, 0);
          ctx.fillStyle = 'rgba(192, 57, 43, 0.3)';
          ctx.fillRect(0, 5, ctx.measureText(ln).width, 1.2);
          ctx.restore();
        });
      });
      void pTop;
    }

    // —— 相性 ——
    if (m.best || m.rival) {
      y += 14;
      [['和你最搭', m.best], ['最容易互怼', m.rival]].forEach(function (pr) {
        if (!pr[1]) return;
        y += 21;
        T(function () {
          ctx.textAlign = 'left';
          ctx.font = font(12.5, 400, SANS);
          ctx.fillStyle = MUTED;
          ctx.fillText(pr[0], RX + IN, y);
          ctx.fillStyle = INK;
          ctx.font = font(12.5, 700, SANS);
          ctx.fillText('「' + pr[1].name + '」', RX + IN + 70, y);
        });
        if (pr[1].why) {
          y += 17;
          T(function () {
            ctx.textAlign = 'left';
            ctx.font = font(11, 400, SANS);
            ctx.fillStyle = '#a39d92';
            ctx.fillText(fitText(ctx, pr[1].why, CW - 76), RX + IN + 76, y);
          });
        }
      });
    }

    y += 16;
    T(function () { dashed(ctx, y); });
    y += 10;

    // —— 2027 兑换券 ——
    var cTop = y;
    y += 20;
    T(function () {
      ctx.textAlign = 'center';
      ctx.font = font(11);
      ctx.fillStyle = MUTED;
      ctx.fillText('2 0 2 7  兑 换 券', W / 2, y);
    });
    ctx.font = font(14, 700);
    lines = wrap(ctx, m.coupon || '', CW - 24);
    lines.forEach(function (ln) {
      y += 21;
      T(function () {
        ctx.textAlign = 'center';
        ctx.font = font(14, 700);
        ctx.fillStyle = INK;
        ctx.fillText(ln, W / 2, y);
      });
    });
    y += 12;
    T(function () {
      ctx.save();
      ctx.strokeStyle = '#3a3936';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(RX + IN, cTop, CW, y - cTop);
      ctx.restore();
    });

    // 条形码
    y += 16;
    var bars = barcodeBars(m.barcode);
    var total = bars.reduce(function (a, b) { return a + b; }, 0);
    var unit = Math.min(1.6, (CW - 40) / total);
    T(function () {
      var x = W / 2 - (total * unit) / 2;
      ctx.fillStyle = '#222';
      for (var i = 0; i < bars.length; i++) {
        if (i % 2 === 0) ctx.fillRect(x, y, bars[i] * unit, 40);
        x += bars[i] * unit;
      }
    });
    y += 40 + 15;
    T(function () {
      ctx.textAlign = 'center';
      ctx.font = font(11);
      ctx.fillStyle = '#5c5850';
      ctx.fillText(m.barcode.replace(/(\d{4})/g, '$1 ').trim(), W / 2, y);
    });
    y += 24;
    T(function () {
      ctx.font = font(12);
      ctx.fillStyle = '#6d6860';
      ctx.fillText('谢谢惠顾 · 2027 见', W / 2, y);
    });
    y += 16;
    T(function () {
      ctx.font = font(10);
      ctx.fillStyle = '#a39d92';
      ctx.fillText('本小票仅供娱乐', W / 2, y);
    });
    y += 18;
    if (m.issuer) {
      y += 6;
      T(function () {
        ctx.textAlign = 'left';
        ctx.font = font(10.5);
        ctx.fillStyle = MUTED;
        ctx.fillText(m.issuer, RX + IN, y);
      });
      y += 12;
    }
    var bottom = y;

    return { top: top, bottom: bottom, height: bottom + 44 };
  }

  function stamp(ctx, cx, cy, text) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-14 * Math.PI / 180);
    ctx.strokeStyle = 'rgba(214, 58, 58, 0.88)';
    ctx.fillStyle = 'rgba(214, 58, 58, 0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = font(9, 400, SANS);
    ctx.fillText('年度自评', 0, -12);
    var size = text.length >= 3 ? 17 : (text.length === 2 ? 20 : 26);
    ctx.font = font(size, 900, SANS);
    ctx.fillText(text, 0, 14);
    ctx.restore();
  }

  function paper(ctx, top, bottom) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(RX, top, RW, bottom - top);
    // 锯齿上下边
    var z = 6;
    ctx.beginPath();
    for (var x = RX; x < RX + RW; x += z * 2) {
      ctx.moveTo(x, top);
      ctx.lineTo(x + z, top - 8);
      ctx.lineTo(Math.min(x + z * 2, RX + RW), top);
    }
    for (var x2 = RX; x2 < RX + RW; x2 += z * 2) {
      ctx.moveTo(x2, bottom);
      ctx.lineTo(x2 + z, bottom + 8);
      ctx.lineTo(Math.min(x2 + z * 2, RX + RW), bottom);
    }
    ctx.fill();
  }

  // 返回 PNG dataURL
  function renderReceipt(m, hl) {
    if (typeof hl !== 'number') hl = m.featured;
    var probe = document.createElement('canvas').getContext('2d');
    var box = layout(probe, m, hl, false);
    var canvas = document.createElement('canvas');
    canvas.width = W * SCALE;
    canvas.height = Math.ceil(box.height * SCALE);
    var ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    // 深色台面背景
    var g = ctx.createRadialGradient(W / 2, 0, 10, W / 2, 0, box.height * 0.8);
    g.addColorStop(0, '#4a423b');
    g.addColorStop(1, '#2e2925');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, box.height);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    paper(ctx, box.top, box.bottom);
    ctx.restore();

    ctx.textBaseline = 'alphabetic';
    layout(ctx, m, hl, true);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 253, 246, 0.55)';
    ctx.font = font(11, 400, SANS);
    ctx.fillText('2026 人生小票 · 小红书小工具', W / 2, box.height - 16);

    return canvas.toDataURL('image/png');
  }


  // ---------- 3:4 分享卡（保存 / 晒评论区默认用这张） ----------
  var CH = 500; // 逻辑高度，375×500 → 750×1000

  function itemRow(ctx, it, y, hl, CW) {
    ctx.font = font(13.5, hl ? 700 : 400);
    var aw = ctx.measureText(it.note).width;
    ctx.textAlign = 'right';
    ctx.fillStyle = hl ? RED : INK;
    ctx.fillText(it.note, RX + RW - IN, y);
    ctx.textAlign = 'left';
    var maxW = CW - aw - 10;
    var name = fitText(ctx, it.name, maxW);
    ctx.fillText(name, RX + IN, y);
    var nw = ctx.measureText(name).width;
    if (it.qtyText) {
      ctx.font = font(11.5);
      ctx.fillStyle = hl ? RED : MUTED;
      if (nw + 6 + ctx.measureText(it.qtyText).width <= maxW) ctx.fillText(it.qtyText, RX + IN + nw + 6, y);
    }
  }

  function cardLayout(ctx, m, hl, nItems, prideLines, draw) {
    var CW = RW - IN * 2;
    var y = 24;
    var top = y;
    var lines;
    function T(fn) { if (draw) fn(); }

    y += 24;
    T(function () {
      ctx.textAlign = 'center';
      ctx.font = font(11);
      ctx.fillStyle = '#6d6860';
      ctx.fillText('★ 人生便利店 · 2026 年度结算小票 ★', W / 2, y);
    });
    y += 19;
    T(function () { row(ctx, y, '顾客：' + (m.customer || '—'), 'No. ' + m.no, { size: 10.5, color: MUTED }); });
    y += 10;
    T(function () { doubleLine(ctx, y); });

    y += 26;
    T(function () {
      ctx.textAlign = 'center';
      ctx.fillStyle = MUTED;
      ctx.font = font(12);
      ctx.fillText('本年度你结出的身份是', W / 2, y);
    });
    y += 42;
    T(function () {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1b1a18';
      ctx.font = font(34, 900, SANS);
      ctx.fillText(m.identity.name, W / 2, y);
    });
    if (m.identity.hidden) {
      y += 24;
      T(function () { tag(ctx, W / 2, y, '隐藏款', RED, '#fff', 'center'); });
    }
    if (m.traits.length) {
      ctx.font = font(12.5, 400, SANS);
      lines = wrap(ctx, m.traits.join(' · '), CW);
      y += 4;
      lines.forEach(function (ln) {
        y += 19;
        T(function () {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#3b3a37';
          ctx.font = font(12.5, 400, SANS);
          ctx.fillText(ln, W / 2, y);
        });
      });
    }
    y += 22;
    T(function () {
      ctx.textAlign = 'center';
      ctx.font = font(11.5);
      ctx.fillStyle = '#5c5850';
      var t = [];
      if (m.rarity) t.push('本店仅 ' + m.rarity + '% 顾客结出此单');
      if (m.label) t.push('专属标签「' + m.label + '」');
      ctx.fillText(fitText(ctx, t.join(' · '), CW), W / 2, y);
    });
    y += 14;
    T(function () { dashed(ctx, y); });

    // 主打 + 精选条目
    var rows = [];
    if (hl >= 0 && m.items[hl]) rows.push(hl);
    for (var i = 0; i < m.order.length && rows.length < nItems; i++) {
      if (rows.indexOf(m.order[i]) < 0) rows.push(m.order[i]);
    }
    y += 6;
    rows.forEach(function (idx, k) {
      y += 26;
      var isHl = idx === hl;
      T(function () {
        itemRow(ctx, m.items[idx], y, isHl, CW);
        if (isHl) {
          penCircle(ctx, RX + IN - 8, y - 17, CW + 16, 24);
          ctx.save();
          ctx.translate(RX + RW - IN - 2, y - 20);
          ctx.rotate(-4 * Math.PI / 180);
          ctx.font = font(10, 700, SANS);
          ctx.textAlign = 'right';
          ctx.fillStyle = RED;
          ctx.fillText('本单主打', 0, 0);
          ctx.restore();
        }
      });
      void k;
    });
    y += 14;
    T(function () { dashed(ctx, y); });

    // 店长手写备注
    if (m.pride && prideLines > 0) {
      y += 20;
      T(function () {
        ctx.textAlign = 'left';
        ctx.font = font(10.5, 400, SANS);
        ctx.fillStyle = 'rgba(192, 57, 43, 0.75)';
        ctx.fillText('店 长 手 写 备 注', RX + IN + 2, y);
      });
      ctx.font = font(15, 600, HAND);
      lines = wrap(ctx, m.pride, CW - 8).slice(0, prideLines);
      lines.forEach(function (ln) {
        y += 24;
        T(function () {
          ctx.save();
          ctx.translate(RX + IN + 4, y);
          ctx.rotate(-1.2 * Math.PI / 180);
          ctx.textAlign = 'left';
          ctx.fillStyle = '#c0392b';
          ctx.font = font(15, 600, HAND);
          ctx.fillText(ln, 0, 0);
          ctx.restore();
        });
      });
    }

    // 底部：条形码 + 评级印章
    var footTop = Math.max(y + 12, 380);
    var footH = m.issuer ? 86 : 76;
    T(function () {
      var bars = barcodeBars(m.barcode).slice(0, 44);
      var total = bars.reduce(function (a, b) { return a + b; }, 0);
      var unit = 150 / total;
      var x = RX + IN;
      ctx.fillStyle = '#222';
      for (var b = 0; b < bars.length; b++) {
        if (b % 2 === 0) ctx.fillRect(x, footTop + 24, bars[b] * unit, 28);
        x += bars[b] * unit;
      }
      ctx.textAlign = 'left';
      ctx.font = font(9.5);
      ctx.fillStyle = '#5c5850';
      ctx.fillText(m.barcode.replace(/(\d{4})/g, '$1 ').trim(), RX + IN, footTop + 64);
      if (m.issuer) {
        ctx.font = font(10.5);
        ctx.fillStyle = MUTED;
        ctx.fillText(m.issuer, RX + IN, footTop + 79);
      }
      ctx.font = font(10.5, 400, SANS);
      ctx.fillStyle = '#6d6860';
      ctx.fillText('谢谢惠顾 · 2027 见', RX + IN, footTop + 14);
      stamp(ctx, RX + RW - IN - 40, footTop + 34, m.rating.key);
    });
    return { top: top, bottom: footTop + footH, need: y + 12 + footH };
  }

  function renderCard(m, hl) {
    if (typeof hl !== 'number') hl = m.featured;
    var probe = document.createElement('canvas').getContext('2d');
    var plan = [[3, 2], [2, 2], [3, 1], [2, 1], [1, 1], [1, 0]];
    var pick = plan[plan.length - 1];
    for (var i = 0; i < plan.length; i++) {
      var box = cardLayout(probe, m, hl, plan[i][0], plan[i][1], false);
      if (box.need <= CH - 34) { pick = plan[i]; break; }
    }
    var canvas = document.createElement('canvas');
    canvas.width = W * SCALE;
    canvas.height = CH * SCALE;
    var ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    var g = ctx.createRadialGradient(W / 2, 0, 10, W / 2, 0, CH * 0.9);
    g.addColorStop(0, '#4a423b');
    g.addColorStop(1, '#2e2925');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, CH);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    paper(ctx, 24, CH - 30);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    cardLayout(ctx, m, hl, pick[0], pick[1], true);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 253, 246, 0.55)';
    ctx.font = font(10.5, 400, SANS);
    ctx.fillText('2026 人生小票 · 小红书小工具', W / 2, CH - 10);
    return canvas.toDataURL('image/png');
  }

  window.ReceiptRender = { renderReceipt: renderReceipt, renderCard: renderCard, barcodeBars: barcodeBars };
}());
