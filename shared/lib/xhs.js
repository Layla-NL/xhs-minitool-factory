/* shared/lib/xhs.js · 小红书小工具平台 API 安全封装（ES2017，经典脚本）
 * 规则来源：官方文档 platform-api-convention / version / storage / save-image /
 *          write-temp-file / interaction / vibrate / window-info / share（2026-12-19 快照）
 * 约定：判空 → 客户端版本 → 方法存在 → 调用并处理失败；版本未知 = 能力不可用；
 *      Storage 失败绝不回退 localStorage。
 * 暴露：window.XHS
 */
(function () {
  'use strict';

  var MIN = {
    saveImage: 9420,
    storage: 9460,
    comment: 9490,
    windowInfo: 9490,
    vibrate: 9500,
    share: 9530
  };

  function mt() {
    var x = window.xhs;
    return x && x.miniTool ? x.miniTool : null;
  }

  function readBuildVersion(launchOptions) {
    var env = launchOptions && launchOptions.miniToolEnv;
    var v = env && env.buildVersion;
    if (typeof v !== 'number' && typeof v !== 'string') return null;
    if (!/^[1-9]\d{6,}$/.test(String(v))) return null;
    var n = Number(v);
    return Number.isSafeInteger(n) ? n : null;
  }

  var launchPromise = null;
  function getLaunchOptions() {
    if (launchPromise) return launchPromise;
    launchPromise = (async function () {
      var x = window.xhs;
      if (x && x.launchOptions && readBuildVersion(x.launchOptions) !== null) return x.launchOptions;
      var m = mt();
      if (!m || typeof m.getLaunchOptions !== 'function') return (x && x.launchOptions) || null;
      try {
        return await m.getLaunchOptions();
      } catch (e) {
        return (x && x.launchOptions) || null;
      }
    }());
    return launchPromise;
  }

  async function clientVersion() {
    var lo = await getLaunchOptions();
    var b = readBuildVersion(lo);
    return b === null ? null : Math.floor(b / 1000);
  }

  // 满足最低版本且方法齐全时返回 miniTool，否则 null
  async function need(min, methods) {
    var v = await clientVersion();
    if (v === null || v < min) return null;
    var m = mt();
    if (!m) return null;
    for (var i = 0; i < methods.length; i++) {
      if (typeof m[methods[i]] !== 'function') return null;
    }
    return m;
  }

  function inApp() {
    return !!mt();
  }

  // ---------- Storage ----------
  async function storageGet(key) {
    var m = await need(MIN.storage, ['getStorage']);
    if (!m) return { ok: false, reason: 'unavailable' };
    try {
      var r = await m.getStorage({ key: key });
      var raw = r && r.data;
      if (raw === null || raw === undefined || raw === '') return { ok: true, value: null };
      try {
        return { ok: true, value: JSON.parse(raw) };
      } catch (e) {
        return { ok: false, reason: 'parse' };
      }
    } catch (e) {
      return { ok: false, reason: 'fail' };
    }
  }

  async function storageSet(key, value) {
    var m = await need(MIN.storage, ['setStorage']);
    if (!m) return false;
    var s;
    try { s = JSON.stringify(value); } catch (e) { return false; }
    if (typeof s !== 'string') return false;
    try {
      var r = await m.setStorage({ key: key, data: s });
      return !!r && r.errMsg === 'setStorage:ok';
    } catch (e) {
      return false;
    }
  }

  // ---------- 图片 ----------
  async function toTempFile(m, dataUrl) {
    if (typeof m.writeTempFile !== 'function') return null;
    try {
      var r = await m.writeTempFile({ data: dataUrl });
      return r && r.filePath ? r.filePath : null;
    } catch (e) {
      return null;
    }
  }

  // 返回 { ok, reason }；必须由用户点击触发
  async function saveImage(dataUrl) {
    var m = await need(MIN.saveImage, ['saveImageToPhotosAlbum']);
    if (!m) return { ok: false, reason: 'unavailable' };
    var path = (await toTempFile(m, dataUrl)) || dataUrl;
    try {
      await m.saveImageToPhotosAlbum({ filePath: path });
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: 'fail', errMsg: e && e.errMsg };
    }
  }

  // 带图片与文字草稿打开评论编辑器（容器会先关闭小工具）
  async function postComment(opts) {
    var m = await need(MIN.comment, ['interactionOpenApi', 'writeTempFile']);
    if (!m) return { ok: false, reason: 'unavailable' };
    var payload = { action: 'post_comment', content: opts.content || '' };
    if (opts.dataUrl) {
      var path = await toTempFile(m, opts.dataUrl);
      if (!path) return { ok: false, reason: 'tempfile' };
      payload.media_bean = [{ media_type: 'image', cover_image_url: path }];
    }
    if (opts.snapshot) {
      var snap = JSON.stringify(opts.snapshot);
      if (snap.length <= 2000) payload.miniToolSnapshotInfo = snap;
    }
    try {
      var r = await m.interactionOpenApi({ payload: payload, saveToAlbum: opts.saveToAlbum !== false });
      return { ok: !!(r && r.routed !== false), result: r };
    } catch (e) {
      return { ok: false, reason: 'fail', errMsg: e && e.errMsg };
    }
  }

  // 读取从评论区带回的快照（文档未写明读取位置，按可能字段尽力读取）
  async function readSnapshot() {
    var lo = await getLaunchOptions();
    if (!lo) return null;
    var cands = [lo.miniToolSnapshotInfo, lo.query && lo.query.miniToolSnapshotInfo,
      lo.miniToolEnv && lo.miniToolEnv.miniToolSnapshotInfo];
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (!c) continue;
      if (typeof c === 'object') return c;
      try { return JSON.parse(c); } catch (e) { /* ignore */ }
    }
    return null;
  }

  // ---------- 分享（仅全屏容器，每人每天 ≤10 次） ----------
  async function shareCard() {
    var m = await need(MIN.share, ['share']);
    if (!m) return { ok: false, reason: 'unavailable' };
    try {
      await m.share({ type: 'card' });
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: 'fail', errCode: e && e.errCode };
    }
  }

  // ---------- 振动（节流） ----------
  var vibM = null;
  var vibReady = false;
  var lastVib = 0;
  need(MIN.vibrate, ['vibrateShort', 'vibrateLong']).then(function (m) { vibM = m; vibReady = true; });
  function vibrate(type) {
    if (!vibReady || !vibM) return;
    var now = Date.now();
    if (now - lastVib < 60) return;
    lastVib = now;
    try {
      var p = type === 'long' ? vibM.vibrateLong() : vibM.vibrateShort({ type: type || 'light' });
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) { /* ignore */ }
  }

  // ---------- 顶部避让：写入 CSS 变量 --content-top ----------
  async function applySafeTop(extra) {
    var m = await need(MIN.windowInfo, ['getWindowInfo']);
    if (!m) return null;
    try {
      var info = await m.getWindowInfo();
      var mb = info.menuButtons || {};
      var vis = function (r) { return r && r.width > 0 && r.height > 0; };
      var rects = vis(mb.capsule) ? [mb.capsule] : [mb.back, mb.me, mb.share].filter(vis);
      var top = rects.reduce(function (t, r) { return Math.max(t, r.bottom); }, (info.safeArea && info.safeArea.top) || 0);
      document.documentElement.style.setProperty('--content-top', (top + (extra || 8)) + 'px');
      return info;
    } catch (e) {
      return null;
    }
  }

  window.XHS = {
    MIN: MIN,
    inApp: inApp,
    clientVersion: clientVersion,
    getLaunchOptions: getLaunchOptions,
    storageGet: storageGet,
    storageSet: storageSet,
    saveImage: saveImage,
    postComment: postComment,
    readSnapshot: readSnapshot,
    shareCard: shareCard,
    vibrate: vibrate,
    applySafeTop: applySafeTop
  };
}());
