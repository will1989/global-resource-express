/* 全球资源速递 · 交互式数据应用
 * 双通道：
 *   online  → 命中 /api/*，启用真实采集（引擎 / 三榜 / 案例库 / 核验 / 持久化）
 *   static  → GitHub Pages 无后端，用 data/digests.js 快照 + lib/rules.js 本地规则引擎
 * 规则引擎在两种模式下均可完整运行（同构）。
 */
(function () {
  'use strict';
  var R = window.GRE_RULES, SNAP = window.GRE_DATA;
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };

  var state = {
    online: false, stateData: null, issue: null, rules: null,
    caps: null,          // 在线模式：后端下发的运行能力（引擎是否就绪等）
    live: null,          // 静态模式：定时采集产物 data/live.json
    liveState: 'none',   // none | loaded | missing
    radar: null,         // 静态模式：云端 last30days 引擎产物 data/radar.json
    radarState: 'none',  // none | loaded | missing
    board: 'resources', page: 1, perPage: 50,
    cat: 'all', status: 'all', layer: 'all', taxonomy: 'all', q: '',
    sort: 'default', trendPeriod: 'daily', trendData: null, casesData: null,
    consoleTab: 'rotation', dictTab: 'taxonomy11',
    logs: []
  };

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function safeInline(s) {
    return String(s == null ? '' : s).replace(/<(?!\/?(?:code|a|b|strong|em)\b)[^>]*>/gi, '')
      .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '').replace(/javascript:/gi, '');
  }
  function toast(msg, kind) {
    var el = $('#toast'); el.textContent = msg; el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(el._t); el._t = setTimeout(function () { el.className = 'toast'; }, 2600);
  }
  function copy(text, btn) {
    var ok = function () { toast('已复制到剪贴板'); if (btn) { var old = btn.textContent; btn.textContent = '已复制'; setTimeout(function () { btn.textContent = old; }, 1500); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fb); else fb();
    function fb() {
      var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = 0;
      document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('复制失败，请手动选择', 'err'); }
      document.body.removeChild(t);
    }
  }
  function download(filename, content, type) {
    var blob = new Blob(['\ufeff' + content], { type: type || 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast('已导出 ' + filename);
  }
  function toCSV(rows, cols) {
    var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    return [cols.map(q).join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return q(r[c]); }).join(','); })).join('\n');
  }
  function api(path, opts) {
    var o = opts || {};
    return fetch(path, {
      method: o.method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: o.body ? JSON.stringify(o.body) : undefined
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function fmtDate(iso) { return iso ? String(iso).replace('T', ' ').slice(0, 19) : '—'; }
  /* 与后端 /api/state、tools/collect-radar.js 保持一致：统一按北京时间取「今天」，
   * 避免凌晨 0–8 点 UTC 日期比北京晚一天。 */
  function shortDate() { return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10); }

  /* ---------- 启动：探测后端 ---------- */
  function boot() {
    bindGlobal();
    api('/api/state').then(function (d) {
      state.online = true; state.stateData = d; state.rules = d.rules;
      state.caps = d.capabilities || null;
      state.issue = null;
      return api('/api/issue');
    }).then(function (d) {
      state.issue = d.issue; setServerStatus(true);
      return api('/api/logs');
    }).then(function (d) { state.logs = d.logs || []; renderAll(); })
      .catch(function () {
        state.online = false;
        state.rules = localRules(); state.issue = localIssue();
        // 静态模式：Actions 定时采集的 live.json + 云端引擎跑出的 radar.json
        return Promise.all([loadLive(), loadRadar()]).then(function () {
          applyCloudIssue();
          setServerStatus(false);
          renderAll();
        });
      });
  }

  /* 云端引擎产物：data/radar.json（由 tools/collect-radar.js 或 Actions 生成） */
  function loadRadar() {
    return fetch('data/radar.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.news || !d.news.length) throw new Error('内容为空');
        state.radar = d; state.radarState = 'loaded';
        return d;
      })
      .catch(function () { state.radar = null; state.radarState = 'missing'; return null; });
  }

  /* 静态模式：把云端引擎真实跑出来的动态作为当期领域动态，
   * 保留快照里的资源清单 / 强制提示 / 检索式等其余内容。 */
  function applyCloudIssue() {
    var r = state.radar;
    if (!r || !state.issue) return;
    var merged = {};
    for (var k in state.issue) { if (Object.prototype.hasOwnProperty.call(state.issue, k)) merged[k] = state.issue[k]; }
    merged.date = r.date || merged.date;
    merged.rotation = (r.rotation && r.rotation.label) || merged.rotation;
    merged.news = r.news;
    merged.syncedAt = r.generatedAt;
    merged.status = (r.summary && r.summary.degraded) ? 'degraded' : 'cloud';
    merged.cloudEngine = r.engine;
    state.issue = merged;
  }

  /* 定时采集产物：data/live.json（由 tools/collect-static.js 或 Actions 生成） */
  function loadLive() {
    return fetch('data/live.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || (!d.trending && !d.agentCases)) throw new Error('内容为空');
        state.live = d; state.liveState = 'loaded';
        return d;
      })
      .catch(function () { state.live = null; state.liveState = 'missing'; return null; });
  }

  /* 距今多久（用于标注数据新鲜度） */
  function agoText(iso) {
    if (!iso) return '未知时间';
    var diff = Date.now() - new Date(iso).getTime();
    if (isNaN(diff)) return '未知时间';
    var min = Math.floor(diff / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return min + ' 分钟前';
    var h = Math.floor(min / 60);
    if (h < 24) return h + ' 小时前';
    return Math.floor(h / 24) + ' 天前';
  }
  function localRules() {
    if (R) return {
      taxonomy: R.TAXONOMY, rotationTable: R.ROTATION, weekdays: R.WEEKDAYS,
      newsRules: R.NEWS_RULES, categories: R.CATEGORIES, params: R.PARAMS,
      boundaries: R.BOUNDARIES, verify: R.VERIFY, notices: R.NOTICES, env: R.ENV
    };
    return { taxonomy: [], rotationTable: [], categories: [], verify: { statuses: ['PASS', 'GATED', 'FAIL'] }, notices: [], env: {} };
  }
  function localIssue() {
    if (!SNAP || !SNAP.issues || !SNAP.issues.length) return null;
    var s = SNAP.issues[0], news = [], res = [];
    (s.radar || []).forEach(function (r, i) { news.push({
      id: 'radar-' + i, layer: 'radar', taxonomy: 'trending', title: r.topic, desc: r.desc,
      platform: (r.evidence.raw || '').split('·')[0].trim(), source: r.evidence.raw,
      points: r.evidence.points, comments: r.evidence.comments, velocity: r.evidence.velocity,
      momentum: r.evidence.momentum, followup: r.followup, verifiedAt: r.verifiedAt, evidence: r.evidence.raw
    }); });
    (s.deep || []).forEach(function (d, i) { news.push({
      id: 'rotation-' + i, layer: 'rotation', taxonomy: d.type || s.rotation, title: d.topic, desc: d.desc,
      platform: (d.evidence.raw || '').split('·')[0].trim(), source: d.evidence.raw,
      points: d.evidence.points, comments: d.evidence.comments, velocity: d.evidence.velocity,
      downgrade: d.downgrade, verifiedAt: d.verifiedAt, evidence: d.evidence.raw
    }); });
    (s.categories || []).forEach(function (c) { (c.items || []).forEach(function (it, i) { res.push({
      id: 'res-' + c.key + '-' + i, category: c.key, categoryName: c.label || c.name,
      name: it.name, desc: it.desc, url: it.url, platform: it.note || '',
      status: it.status, note: it.note, verifiedAt: s.date, evidence: it.note || ''
    }); }); });
    return {
      date: s.date, rotation: s.rotation, status: 'snapshot', syncedAt: s.date,
      subtitle: s.subtitle, highlights: s.highlights || [], overview: s.overview || [],
      prompts: s.prompts || [], queries: s.queries || [], verification: s.verification || [],
      notices: s.notices || [], approach: (s.categories || []).map(function (c) { return { key: c.key, text: c.approach }; }),
      news: news, resources: res, engineFooter: s.engineFooter || '', logs: [], gaps: []
    };
  }
  function setServerStatus(on) {
    var el = $('#serverStatus');
    el.className = 'server-status ' + (on ? 'on' : 'off');
    var txt, title;
    if (on) {
      txt = '已同步 · 在线';
      title = '后端已连接：可刷新同步、真实采集、写入期次、运行本机引擎';
    } else if (state.radar && state.radar.news && state.radar.news.length) {
      txt = '静态 · 云端引擎';
      title = '领域动态由 GitHub Actions 在云端跑 last30days ' + ((state.radar.engine && state.radar.engine.version) || '') +
        ' 产出（' + fmtDate(state.radar.generatedAt) + '）；即时运行引擎需 node server.js 或容器部署';
    } else if (state.live && state.live.generatedAt) {
      txt = '静态 · 定时采集';
      title = '数据来自 GitHub Actions 定时采集（' + fmtDate(state.live.generatedAt) + '）；采集与写入需启动 node server.js';
    } else {
      txt = '静态快照';
      title = '未连接后端，也无定时采集数据：浏览与规则引擎可用；要真实采集请启动 node server.js';
    }
    el.querySelector('span').textContent = txt;
    el.title = title;
  }

  /* ---------- 每日操作指引 ----------
   * 站点以「期次（一天一档）」为单位；刷新同步只作用于当前打开的期次，
   * 不会自动切日期。把操作步骤与「切到今天」入口放在最醒目的位置。 */
  function renderGuide() {
    var el = $('#dailyGuide');
    if (!el) return;
    var today = shortDate();
    var cur = state.issue ? state.issue.date : today;
    var onToday = cur === today;
    var rot = R ? R.rotationFor(today) : (state.stateData ? state.stateData.rotation : null);
    var label = rot ? rot.rotation.label : '—';
    var weekday = rot ? rot.weekday : '';

    var flag = onToday
      ? '<span class="guide-flag ok">✓ 当前就是今天</span>'
      : '<span class="guide-flag warn">! 正在查看历史归档</span>';
    var sub = onToday
      ? '当前期次 <b>' + esc(today) + '</b>（' + esc(weekday) + ' · ' + esc(label) + '）。点「刷新同步」即可把当天的引擎与榜单数据写进这一期。'
      : '你正在看 <b>' + esc(cur) + '</b> 的归档，不是今天 <b>' + esc(today) + '</b>（' + esc(weekday) + ' · ' + esc(label) + '）。点右侧按钮切到今天，或在下方「归档」里新建 / 载入期次。';

    var cta = '';
    if (state.online) {
      cta = '<button class="btn ' + (onToday ? '' : 'primary') + ' guide-cta" id="goToday" type="button">' +
        (onToday ? '载入今天 ' + esc(today) : '切到今天 ' + esc(today) + ' →') + '</button>';
    } else {
      cta = '<span class="guide-static">静态预览：数据由 GitHub Actions 每天 08:00 / 20:00 自动刷新；即时采集请本地运行 npm start</span>';
    }

    var steps = [
      ['1', '新建 / 切换当天期次', '点「切到今天」，或在归档区选日期后点「新建期次」'],
      ['2', '点「刷新同步」', '跑 last30days 引擎 + GitHub 三榜 + 案例库，写入这一期'],
      ['3', '在下方查看结果', '资源清单 / 领域动态 / 趋势榜 / 案例库可筛选、排序、导出']
    ];

    el.innerHTML =
      '<div class="guide-top">' + flag +
      '<span class="guide-title">每天三步，看当天的</span>' +
      '<span class="guide-hint">「刷新同步」只刷新当前期次，不会自动改日期</span>' +
      cta + '</div>' +
      '<div class="guide-sub">' + sub + '</div>' +
      '<ol class="guide-steps">' + steps.map(function (s) {
        return '<li><span class="n">' + s[0] + '</span><div><div class="t">' + esc(s[1]) +
          '</div><div class="d">' + esc(s[2]) + '</div></div></li>';
      }).join('') + '</ol>';

    var go = $('#goToday');
    if (go) go.addEventListener('click', function () {
      if (!state.online) return;
      go.disabled = true; go.textContent = '切换中…';
      rolloverToToday().catch(function (e) { toast('切换失败：' + e.message, 'err'); });
    });
  }

  /* 一键切到今天：后端确保当天期次存在（继承上一期资源清单 + 云端引擎动态） */
  function rolloverToToday() {
    var today = shortDate();
    return api('/api/issue/rollover', { method: 'POST', body: { date: today } }).then(function (d) {
      state.issue = d.issue;
      return api('/api/state').then(function (s) { state.stateData = s; return d; });
    }).then(function (d) {
      renderAll();
      toast(d.created
        ? '已切到 ' + today + '：继承 ' + (d.clonedFrom || '无') + ' 资源 + 云端动态 ' + d.cloudNewsCount + ' 条'
        : '已载入 ' + today + ' 期次');
      return d;
    });
  }

  /* ---------- 全局渲染 ---------- */
  function renderAll() {
    renderGuide(); renderHero(); renderStatusBar(); renderFilterbar(); renderResults();
    renderConsole(); renderDict(); renderAudit(); renderNotices(); renderArchive();
    $('#footerDate').textContent = '核验时点 ' + (state.issue ? state.issue.date : shortDate());
  }

  function renderHero() {
    var ru = state.rules || {}, date = shortDate();
    var rot = R ? R.rotationFor(date) : (state.stateData ? state.stateData.rotation : null);
    var tags = [
      '<span class="chip accent">今日轮换 <b>' + esc(rot ? rot.rotation.label : '—') + '</b></span>',
      '<span class="chip">' + esc(rot ? rot.weekday : '') + ' · ' + esc(date) + '</span>',
      '<span class="chip">last30days v4.3.2</span>',
      '<span class="chip">global-resource-discovery-wd v1.4.0</span>',
      '<span class="chip">引擎 <b>' + esc(ru.env && ru.env.python ? 'Python 3.12+' : '本机') + '</b></span>'
    ];
    $('#heroTags').innerHTML = tags.join('');
    var res = state.issue ? state.issue.resources || [] : [], news = state.issue ? state.issue.news || [] : [];
    var pass = res.filter(function (r) { return r.status === 'PASS'; }).length;
    var cats = (ru.categories || []).length || 9;
    $('#statRow').innerHTML = [
      ['领域动态', news.length, '雷达层 + 轮换层'],
      ['可核验资源', res.length, '9 类清单'],
      ['PASS 直开', pass, res.length - pass + ' GATED'],
      ['规则条目', (ru.taxonomy || []).length + '+' + (ru.categories || []).length, '11 类词典 + 9 类口径']
    ].map(function (x) { return '<div class="stat"><div class="num">' + x[1] + '</div><div class="lbl">' + esc(x[0]) + ' · ' + esc(x[2]) + '</div></div>'; }).join('');
  }

  function renderStatusBar() {
    var i = state.issue || {}, ru = state.rules || {}, today = shortDate();
    var rot = R ? R.rotationFor(today) : null;

    var cloud = !state.online && state.radar && state.radar.news && state.radar.news.length;

    /* 数据时效：区分「实时」「云端引擎」「定时采集」「历史快照」四种可信度 */
    var freshness, modeText;
    if (state.online) {
      freshness = '实时采集';
      modeText = '在线 · 可采集';
    } else if (cloud) {
      freshness = agoText(state.radar.generatedAt) + ' · 云端引擎';
      modeText = '静态 · 云端引擎';
    } else if (state.live && state.live.generatedAt) {
      freshness = agoText(state.live.generatedAt) + ' · 定时';
      modeText = '静态 · 定时数据';
    } else {
      freshness = '历史快照';
      modeText = '静态 · 只读';
    }

    var statusText = i.status === 'degraded' ? '部分降级'
      : i.status === 'cloud' ? '云端引擎产出'
      : i.status === 'snapshot' || i.status === 'seeded' ? '最新快照' : '已同步';

    var items = [
      ['当前期次', esc(i.date || today) + (i.date && i.date !== today ? '<span class="cell-tag">历史归档</span>' : '')],
      ['数据状态', esc(statusText)],
      ['结果数量', String((i.resources || []).length + (i.news || []).length) + ' 项'],
      ['当天轮换', esc(cloud && state.radar.rotation ? state.radar.rotation.label : (rot ? rot.rotation.label : i.rotation || '—'))],
      ['数据时效', esc(freshness)],
      ['运行模式', esc(modeText)]
    ];
    $('#statusBar').innerHTML = items.map(function (x) {
      return '<div class="status-cell"><span class="k">' + x[0] + '</span><span class="v">' + x[1] + '</span></div>';
    }).join('');
  }

  /* ---------- 筛选条 ---------- */
  function renderFilterbar() {
    var el = $('#filterbar'), ru = state.rules || {}, b = state.board;
    var html = '';
    var search = '<div class="search-box"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>' +
      '<input id="qInput" type="search" placeholder="搜索名称 / 说明 / 链接…" value="' + esc(state.q) + '" aria-label="搜索"></div>';
    var perPage = '<label class="mini-sel">每页 <select id="perPage">' + [25, 50, 100].map(function (n) {
      return '<option value="' + n + '"' + (state.perPage === n ? ' selected' : '') + '>' + n + '</option>';
    }).join('') + '</select> 项</label>';
    var sortSel = '<label class="mini-sel">排序 <select id="sortSel">' +
      [['default', '默认顺序'], ['name', '按名称'], ['status', '按核验状态'], ['category', '按分类'],
       ['velocity', '按 velocity'], ['points', '按 points'], ['delta', '按新增 star']].map(function (o) {
        return '<option value="' + o[0] + '"' + (state.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></label>';

    if (b === 'resources') {
      html += '<div class="chips" id="catChips"><button class="chip-btn' + (state.cat === 'all' ? ' active' : '') + '" data-cat="all">全部 9 类</button>' +
        (ru.categories || []).map(function (c) { return '<button class="chip-btn' + (state.cat === c.key ? ' active' : '') + '" data-cat="' + esc(c.key) + '">' + esc(c.icon || '') + ' ' + esc(c.name) + '</button>'; }).join('') + '</div>';
      html += '<div class="seg small" id="statusSeg">' + ['all', 'PASS', 'GATED', 'FAIL'].map(function (s) {
        return '<button class="seg-btn' + (state.status === s ? ' active' : '') + '" data-status="' + s + '">' + (s === 'all' ? '全部状态' : s) + '</button>';
      }).join('') + '</div>';
    } else if (b === 'news') {
      html += '<div class="seg small" id="layerSeg">' + [['all', '全部'], ['radar', '雷达层'], ['rotation', '轮换层']].map(function (o) {
        return '<button class="seg-btn' + (state.layer === o[0] ? ' active' : '') + '" data-layer="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div>';
      html += '<label class="mini-sel">信息类型 <select id="taxonomySel"><option value="all">全部 11 类</option>' +
        (ru.taxonomy || []).map(function (t) { return '<option value="' + esc(t.slug) + '"' + (state.taxonomy === t.slug ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select></label>';
    } else if (b === 'trending') {
      html += '<div class="seg small" id="periodSeg">' + [['daily', '日榜'], ['weekly', '周榜'], ['monthly', '月榜']].map(function (o) {
        return '<button class="seg-btn' + (state.trendPeriod === o[0] ? ' active' : '') + '" data-period="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div>';
      html += '<span class="hint-txt">数据源 github.com/trending · 按新增 star 排序 · 以页面当前显示为准</span>';
    } else if (b === 'cases') {
      html += '<span class="hint-txt">数据源 agentusecases.ai/new · 优先 7 天内新增 · 自述收益不背书为可复现结论</span>';
    }
    html += '<div class="toolbar-spacer"></div>' + search + sortSel + perPage;
    el.innerHTML = html;
    bindFilterbar();
  }

  function bindFilterbar() {
    var q = $('#qInput'); if (q) q.addEventListener('input', function (e) { state.q = e.target.value; state.page = 1; renderResults(); });
    var pp = $('#perPage'); if (pp) pp.addEventListener('change', function (e) { state.perPage = +e.target.value; state.page = 1; renderResults(); });
    var ss = $('#sortSel'); if (ss) ss.addEventListener('change', function (e) { state.sort = e.target.value; renderResults(); });
    $$('#catChips [data-cat]').forEach(function (b) { b.addEventListener('click', function () { state.cat = b.dataset.cat; state.page = 1; renderFilterbar(); renderResults(); }); });
    $$('#statusSeg [data-status]').forEach(function (b) { b.addEventListener('click', function () { state.status = b.dataset.status; state.page = 1; renderFilterbar(); renderResults(); }); });
    $$('#layerSeg [data-layer]').forEach(function (b) { b.addEventListener('click', function () { state.layer = b.dataset.layer; state.page = 1; renderFilterbar(); renderResults(); }); });
    $$('#periodSeg [data-period]').forEach(function (b) { b.addEventListener('click', function () { state.trendPeriod = b.dataset.period; state.page = 1; renderFilterbar(); renderResults(); }); });
    var ts = $('#taxonomySel'); if (ts) ts.addEventListener('change', function (e) { state.taxonomy = e.target.value; state.page = 1; renderResults(); });
  }

  /* ---------- 数据行 ---------- */
  function currentRows() {
    var i = state.issue || {}, b = state.board;
    if (b === 'trending') {
      var td = state.trendData && state.trendData.periods ? state.trendData.periods[state.trendPeriod] : null;
      if (td && td.ok) return td.items.map(function (x, idx) { return { _kind: 'trending', rank: idx + 1, ...x }; });
      return localTrending(state.trendPeriod);
    }
    if (b === 'cases') {
      var cd = state.casesData;
      if (cd && cd.ok && cd.items.length) return cd.items.map(function (x, idx) { return { _kind: 'case', rank: idx + 1, ...x }; });
      return localCases();
    }
    var rows = b === 'news' ? (i.news || []).slice() : (i.resources || []).slice();
    return rows.map(function (r, idx) { return Object.assign({ _kind: b === 'news' ? 'news' : 'resource', rank: idx + 1 }, r); });
  }
  function localTrending(period) {
    // 静态模式：用快照中的 github_trending 类目，按该榜新增 star 排序
    var cat = (SNAP && SNAP.issues[0] ? SNAP.issues[0].categories : []).find(function (c) { return c.key === 'github_trending'; });
    if (!cat) return [];
    var label = { daily: '今日', weekly: '本周', monthly: '本月' }[period];
    return cat.items.map(function (it, idx) {
      var m = (it.note || '').match(/([\d,]+)\s*stars?\s*this\s*(month|week|day)/i) || (it.note || '').match(/新增\s*star\s*([\d,]+)/i);
      return {
        _kind: 'trending', rank: idx + 1, name: it.name, desc: it.desc, url: it.url,
        language: '—', stars: 0, forks: 0, delta: m ? Number(m[1].replace(/,/g, '')) : 0,
        deltaLabel: label + '新增 star', period: period, snapshot: true
      };
    }).sort(function (a, b) { return b.delta - a.delta; });
  }
  function localCases() {
    var cat = (SNAP && SNAP.issues[0] ? SNAP.issues[0].categories : []).find(function (c) { return c.key === 'agent_cases'; });
    return cat ? cat.items.map(function (it, idx) { return { _kind: 'case', rank: idx + 1, name: it.name, desc: it.desc, url: it.url, snapshot: true }; }) : [];
  }
  function filteredRows() {
    var q = state.q.trim().toLowerCase(), b = state.board;
    var rows = currentRows().filter(function (r) {
      if (b === 'resources') {
        if (state.cat !== 'all' && r.category !== state.cat) return false;
        if (state.status !== 'all' && r.status !== state.status) return false;
      }
      if (b === 'news') {
        if (state.layer !== 'all' && r.layer !== state.layer) return false;
        if (state.taxonomy !== 'all' && r.taxonomy !== state.taxonomy) return false;
      }
      if (!q) return true;
      return [r.name, r.title, r.desc, r.url, r.platform, r.categoryName, r.language].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    var s = state.sort;
    var numv = function (v) { return Number(String(v || 0).replace(/,/g, '')) || 0; };
    if (s !== 'default') rows.sort(function (a, c) {
      if (s === 'name') return String(a.name || a.title || '').localeCompare(String(c.name || c.title || ''));
      if (s === 'status') return String(a.status || '').localeCompare(String(c.status || ''));
      if (s === 'category') return String(a.categoryName || a.category || '').localeCompare(String(c.categoryName || c.category || ''));
      if (s === 'velocity') return numv(c.velocity) - numv(a.velocity);
      if (s === 'points') return numv(c.points) - numv(a.points);
      if (s === 'delta') return numv(c.delta) - numv(a.delta);
      return 0;
    });
    return rows;
  }

  /* ---------- 结果表 ---------- */
  function renderResults() {
    var b = state.board, rows = filteredRows();
    var total = rows.length, pages = Math.max(1, Math.ceil(total / state.perPage));
    if (state.page > pages) state.page = pages;
    var start = (state.page - 1) * state.perPage, shown = rows.slice(start, start + state.perPage);

    var boardLabel = { resources: '9 类可核验资源清单', news: '今日领域动态（雷达 + 轮换）', trending: 'GitHub 趋势仓库 · 按窗口增速排名', cases: 'AI 智能体真实案例库' }[b];
    if (b === 'news' && !state.online && state.radar && state.radar.news && state.radar.news.length) {
      var rr = state.radar;
      boardLabel = '今日领域动态 · 云端 last30days v' + esc((rr.engine && rr.engine.version) || '4.3.2') +
        '（' + esc((rr.rotation && rr.rotation.weekday) || '') + ' ' + esc((rr.rotation && rr.rotation.label) || '') + '）';
    }
    $('#resultHead').innerHTML = '<div class="result-title"><h3>' + boardLabel + '</h3><span class="cnt">' + total + ' 项 · 第 ' + state.page + '/' + pages + ' 页</span></div>' +
      '<div class="export-bar">' +
        '<button class="btn xs" data-export="csv">CSV</button>' +
        '<button class="btn xs" data-export="json">JSON</button>' +
        '<button class="btn xs" data-copy="results">复制结果</button>' +
        '<button class="btn xs" data-copy="link">复制链接</button>' +
        (b === 'trending' ? '<button class="btn xs" id="refreshTrending">刷新榜单</button>' : '') +
        (b === 'cases' ? '<button class="btn xs" id="refreshCases">刷新案例</button>' : '') +
      '</div>';
    bindExport(rows, total);

    if (!shown.length) { $('#resultWrap').innerHTML = '<div class="empty-state">没有匹配的数据。可清空搜索词 / 切换筛选，或点击「刷新同步」采集。</div>'; $('#pager').innerHTML = ''; return; }

    var cols, thead, body;
    if (b === 'resources') {
      cols = ['rank', 'category', 'name', 'desc', 'status', 'platform', 'op'];
      thead = '<th>#</th><th>分类</th><th>资源</th><th>一句话说明</th><th>核验</th><th>来源 / 条件</th><th>操作</th>';
      body = shown.map(function (r) { return '<tr data-id="' + esc(r.id) + '">' +
        '<td class="c-no">' + r.rank + '</td>' +
        '<td><span class="cat-pill">' + esc(r.categoryName || r.category) + '</span></td>' +
        '<td class="c-name"><strong>' + esc(r.name) + '</strong></td>' +
        '<td class="c-desc">' + esc(r.desc) + '</td>' +
        '<td><span class="badge ' + String(r.status || '').toLowerCase() + '">' + esc(r.status) + '</span></td>' +
        '<td class="c-note">' + esc(r.note || r.platform || '') + '</td>' +
        '<td class="c-op"><button class="go-link" data-detail="' + esc(r.id) + '">详细分析</button>' +
          (r.url ? '<a class="go-link" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">打开 ↗</a>' : '') + '</td></tr>';
      }).join('');
    } else if (b === 'news') {
      thead = '<th>#</th><th>层级 / 类型</th><th>话题</th><th>一句话说明</th><th>互动数据</th><th>趋势</th><th>操作</th>';
      body = shown.map(function (r) { return '<tr data-id="' + esc(r.id) + '">' +
        '<td class="c-no">' + r.rank + '</td>' +
        '<td><span class="cat-pill">' + (r.layer === 'radar' ? '雷达层' : '轮换层') + '</span><span class="cat-pill soft">' + esc(r.taxonomy || '') + '</span></td>' +
        '<td class="c-name"><strong>' + esc(r.title) + '</strong></td>' +
        '<td class="c-desc">' + esc(r.desc) + '</td>' +
        '<td class="metric-cell">' + (r.points ? 'points ' + esc(r.points) + '<br>' : '') + (r.comments ? 'comments ' + esc(r.comments) : '') + '</td>' +
        '<td><span class="momentum ' + (/new/i.test(r.momentum || '') ? 'new' : 'building') + '">' + esc((r.momentum || '—').toUpperCase()) + '</span>' + (r.velocity ? '<br><span class="vel">v ' + esc(r.velocity) + '</span>' : '') + '</td>' +
        '<td class="c-op"><button class="go-link" data-detail="' + esc(r.id) + '">详细分析</button>' +
          (r.followup ? '<button class="go-link" data-copyone="' + esc(r.followup) + '">复制命令</button>' : '') + '</td></tr>';
      }).join('');
      cols = ['rank', 'layer', 'title', 'desc', 'points', 'velocity', 'followup', 'verifiedAt'];
    } else if (b === 'trending') {
      thead = '<th>#</th><th>仓库</th><th>描述</th><th>STAR</th><th>增速</th><th>FORK</th><th>语言</th><th>操作</th>';
      body = shown.map(function (r) { return '<tr data-url="' + esc(r.url) + '">' +
        '<td class="c-no">' + r.rank + '</td>' +
        '<td class="c-name"><strong>' + esc(r.name) + '</strong></td>' +
        '<td class="c-desc">' + esc(r.desc) + '</td>' +
        '<td class="mono">★ ' + esc(r.stars ? Number(r.stars).toLocaleString() : '—') + '</td>' +
        '<td class="delta">+' + esc(r.delta ? Number(r.delta).toLocaleString() : '—') + '★<br><span class="vel">' + esc(r.deltaLabel || '') + '</span></td>' +
        '<td class="mono">' + esc(r.forks ? Number(r.forks).toLocaleString() : '—') + '</td>' +
        '<td><span class="cat-pill soft">' + esc(r.language || '—') + '</span></td>' +
        '<td class="c-op"><button class="go-link" data-detail-trend="' + esc(r.url) + '">详细分析</button>' +
          '<a class="go-link" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">打开 ↗</a></td></tr>';
      }).join('');
      cols = ['rank', 'name', 'desc', 'stars', 'delta', 'forks', 'language', 'url'];
    } else {
      thead = '<th>#</th><th>案例</th><th>场景 / 说明</th><th>来源</th><th>操作</th>';
      body = shown.map(function (r) { return '<tr data-url="' + esc(r.url) + '">' +
        '<td class="c-no">' + r.rank + '</td><td class="c-name"><strong>' + esc(r.name) + '</strong></td>' +
        '<td class="c-desc">' + esc(r.desc || '逐条打开核验场景 / 效果 / 原始来源 / View prompt') + '</td>' +
        '<td><span class="cat-pill soft">agentusecases.ai</span></td>' +
        '<td class="c-op"><a class="go-link" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">打开 ↗</a></td></tr>';
      }).join('');
      cols = ['rank', 'name', 'desc', 'url'];
    }
    $('#resultWrap').innerHTML = '<div class="table-scroll"><table class="data-table"><thead><tr>' + thead + '</tr></thead><tbody>' + body + '</tbody></table></div>';
    $('#pager').innerHTML = pages > 1 ? '<button class="btn xs" id="prevPage"' + (state.page === 1 ? ' disabled' : '') + '>上一页</button>' +
      '<span class="pager-info">' + state.page + ' / ' + pages + ' · 共 ' + total + ' 项</span>' +
      '<button class="btn xs" id="nextPage"' + (state.page === pages ? ' disabled' : '') + '>下一页</button>' : '<span class="pager-info">共 ' + total + ' 项</span>';
    var pv = $('#prevPage'), nx = $('#nextPage');
    if (pv) pv.addEventListener('click', function () { if (state.page > 1) { state.page--; renderResults(); scrollToResult(); } });
    if (nx) nx.addEventListener('click', function () { state.page++; renderResults(); scrollToResult(); });
    bindRowActions(rows, cols);
  }
  function scrollToResult() { var el = $('#resultHead'); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' }); }

  function bindExport(rows, total) {
    $$('[data-export]').forEach(function (b) { b.addEventListener('click', function () {
      var cols = exportCols(rows);
      var data = rows.map(function (r) { var o = {}; cols.forEach(function (c) { o[c] = r[c] == null ? '' : r[c]; }); return o; });
      var name = '全球资源速递-' + state.board + '-' + (state.issue ? state.issue.date : shortDate());
      if (b.dataset.export === 'csv') download(name + '.csv', toCSV(data, cols), 'text/csv;charset=utf-8');
      else download(name + '.json', JSON.stringify({ date: state.issue && state.issue.date, board: state.board, count: total, columns: cols, rows: data }, null, 2), 'application/json;charset=utf-8');
    }); });
    $$('[data-copy]').forEach(function (b) { b.addEventListener('click', function () {
      if (b.dataset.copy === 'link') {
        var u = location.origin + location.pathname + '#explore&board=' + state.board + '&cat=' + state.cat + '&status=' + state.status + '&q=' + encodeURIComponent(state.q);
        copy(u, b);
      } else {
        var cols = exportCols(rows);
        copy(toCSV(rows.map(function (r) { var o = {}; cols.forEach(function (c) { o[c] = r[c] == null ? '' : r[c]; }); return o; }), cols), b);
      }
    }); });
    var rt = $('#refreshTrending'); if (rt) rt.addEventListener('click', function () { loadTrending(true); });
    var rc = $('#refreshCases'); if (rc) rc.addEventListener('click', function () { loadCases(true); });
  }
  function exportCols(rows) {
    var b = state.board;
    if (b === 'news') return ['rank', 'layer', 'taxonomy', 'title', 'desc', 'platform', 'points', 'comments', 'velocity', 'momentum', 'followup', 'verifiedAt'];
    if (b === 'trending') return ['rank', 'name', 'desc', 'stars', 'delta', 'deltaLabel', 'forks', 'language', 'url', 'period'];
    if (b === 'cases') return ['rank', 'name', 'desc', 'url'];
    return ['rank', 'category', 'categoryName', 'name', 'desc', 'url', 'platform', 'status', 'note', 'verifiedAt'];
  }

  function bindRowActions(rows, cols) {
    $$('[data-detail]').forEach(function (b) { b.addEventListener('click', function () {
      var r = rows.find(function (x) { return x.id === b.dataset.detail; });
      if (r) openDrawer(r, state.board);
    }); });
    $$('[data-detail-trend]').forEach(function (b) { b.addEventListener('click', function () {
      var r = rows.find(function (x) { return x.url === b.dataset.detailTrend; });
      if (r) openDrawer(r, 'trending');
    }); });
    $$('[data-copyone]').forEach(function (b) { b.addEventListener('click', function () { copy(b.dataset.copyone, b); }); });
  }

  /* ---------- 详情抽屉 ---------- */
  function openDrawer(r, kind) {
    var d = $('#drawer'), mask = $('#drawerMask');
    var rows = [];
    function kv(k, v) { if (v != null && v !== '') rows.push('<div class="kv-row"><span class="k">' + esc(k) + '</span><span class="v">' + v + '</span></div>'); }
    var title = r.name || r.title;
    kv('板块', esc({ resources: '9 类资源清单', news: '今日领域动态', trending: 'GitHub 趋势榜', cases: 'Agent 案例库' }[kind]));
    if (r.categoryName) kv('分类', esc(r.categoryName));
    if (r.layer) kv('层级', esc(r.layer === 'radar' ? '雷达层（每日必跑）' : '轮换层（按星期深挖）'));
    if (r.taxonomy) kv('信息类型', esc(r.taxonomy));
    if (r.status) kv('核验状态', '<span class="badge ' + r.status.toLowerCase() + '">' + esc(r.status) + '</span>');
    if (r.note || r.platform) kv('来源 / 访问条件', esc(r.note || r.platform));
    if (r.verifiedAt) kv('核验时点', esc(r.verifiedAt) + ' · 以页面当前显示为准');
    if (r.points) kv('points', esc(r.points));
    if (r.comments) kv('comments', esc(r.comments));
    if (r.interactions) kv('native interactions', esc(r.interactions));
    if (r.velocity) kv('velocity', esc(r.velocity));
    if (r.momentum) kv('momentum', esc(r.momentum));
    if (r.stars) kv('总 star', Number(r.stars).toLocaleString() + ' · 以页面当前显示为准');
    if (r.delta) kv(r.deltaLabel || '新增 star', '+' + Number(r.delta).toLocaleString() + '★');
    if (r.forks) kv('forks', Number(r.forks).toLocaleString());
    if (r.language) kv('语言', esc(r.language));
    if (r.followup) kv('follow-up 命令', '<code>' + esc(r.followup) + '</code>');
    if (r.downgrade) kv('降级说明', esc(r.downgrade));

    var desc = r.desc ? '<div class="drawer-block"><h4>说明</h4><p>' + esc(r.desc) + '</p></div>' : '';
    var evidence = '';
    if (r.evidence || r.source) evidence = '<div class="drawer-block"><h4>引擎原始证据 / 来源</h4><div class="evidence">' + esc(r.evidence || r.source) + '</div></div>';
    var compliance = R ? R.complianceCheck([r.name, r.title, r.desc, r.url].join(' ')) : { allowed: true, advice: '' };
    var comp = '<div class="drawer-block"><h4>合规闸门</h4><p class="' + (compliance.allowed ? 'ok-txt' : 'err-txt') + '">' +
      (compliance.allowed ? '✓ 未命中违禁模式，属公开合法来源' : '✗ ' + esc(compliance.reason)) +
      (compliance.advice ? '<br><span class="muted">' + esc(compliance.advice) + '</span>' : '') + '</p></div>';
    var link = r.url ? '<a class="btn primary" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">打开原始来源 ↗</a>' : '';
    var copyBtn = '<button class="btn" id="drawerCopy">复制条目</button>';

    d.innerHTML = '<div class="drawer-head"><span class="eyebrow">DETAIL ANALYSIS</span><button class="icon-btn" id="drawerClose" aria-label="关闭">✕</button></div>' +
      '<h3 class="drawer-title">' + esc(title) + '</h3>' + desc +
      '<div class="drawer-block"><h4>字段与证据</h4><div class="kv-list">' + rows.join('') + '</div></div>' +
      evidence + comp +
      '<div class="drawer-actions">' + link + copyBtn + '</div>';
    mask.classList.add('show'); d.classList.add('show'); d.setAttribute('aria-hidden', 'false');
    $('#drawerClose').addEventListener('click', closeDrawer);
    $('#drawerCopy').addEventListener('click', function () { copy(JSON.stringify(r, null, 2)); });
  }
  function closeDrawer() {
    $('#drawer').classList.remove('show'); $('#drawerMask').classList.remove('show');
    $('#drawer').setAttribute('aria-hidden', 'true');
  }

  /* ---------- 在线采集：三榜 / 案例库 ---------- */
  function loadTrending(force) {
    if (!state.online) {
      /* 静态模式：优先使用定时采集产物，其次退回快照 */
      if (state.trendData && !force) return;
      if (state.live && state.live.trending) {
        var t = state.live.trending;
        var okCount = ['daily', 'weekly', 'monthly'].filter(function (p) { return t[p] && t[p].ok; }).length;
        state.trendData = { ok: true, periods: t, okCount: okCount, fromLive: true };
        renderResults(); renderStatusBar();
        var carried = ['daily', 'weekly', 'monthly'].filter(function (p) { return t[p] && t[p].carriedOver; }).length;
        toast('已载入定时采集数据（' + agoText(state.live.generatedAt) + '）' +
          (carried ? ' · ' + carried + ' 个榜单沿用上次结果' : ''), carried ? 'warn' : '');
      } else {
        toast('无定时采集数据，显示历史快照；启动 node server.js 可实时抓取三榜', 'warn');
      }
      return;
    }
    if (state.trendData && !force) return;
    toast('正在抓取 GitHub Trending 三榜…');
    api('/api/trending').then(function (d) { state.trendData = d; renderResults(); renderStatusBar(); toast(d.okCount === 3 ? '三榜同步完成' : '部分榜单降级，已如实标注', d.okCount === 3 ? '' : 'warn'); })
      .catch(function (e) { toast('抓取失败：' + e.message, 'err'); });
  }
  function loadCases(force) {
    if (!state.online) {
      if (state.casesData && !force) return;
      var lc = state.live && state.live.agentCases;
      if (lc && (lc.items || []).length) {
        state.casesData = lc;
        renderResults();
        toast('已载入定时采集的案例库（' + agoText(lc.fetchedAt || state.live.generatedAt) + '）' +
          (lc.carriedOver ? ' · 沿用上次结果' : ''), lc.carriedOver ? 'warn' : '');
      } else {
        toast('无定时采集数据，显示历史快照；启动 node server.js 可实时抓取 /new', 'warn');
      }
      return;
    }
    if (state.casesData && !force) return;
    toast('正在抓取 agentusecases.ai/new…');
    api('/api/agent-cases').then(function (d) { state.casesData = d; renderResults(); toast(d.ok ? '案例库同步完成' : '案例库抓取降级：' + (d.error || ''), d.ok ? '' : 'warn'); })
      .catch(function (e) { toast('抓取失败：' + e.message, 'err'); });
  }

  /* ---------- 规则控制台 ---------- */
  var CONSOLE_TABS = [
    ['rotation', '轮换计算器'], ['command', '命令构造器'], ['dedup', '7 天去重'],
    ['verify', '链接核验'], ['compliance', '合规闸门'], ['engine', '引擎运行'], ['logs', '运行日志']
  ];
  function renderConsole() {
    $('#consoleTabs').innerHTML = CONSOLE_TABS.map(function (t) {
      return '<button class="ctab' + (state.consoleTab === t[0] ? ' active' : '') + '" data-ctab="' + t[0] + '">' + t[1] + '</button>';
    }).join('');
    $$('[data-ctab]').forEach(function (b) { b.addEventListener('click', function () { state.consoleTab = b.dataset.ctab; renderConsole(); }); });
    var p = $('#consolePanel');
    p.innerHTML = ({
      rotation: consoleRotation, command: consoleCommand, dedup: consoleDedup,
      verify: consoleVerify, compliance: consoleCompliance, engine: consoleEngine, logs: consoleLogs
    }[state.consoleTab] || function () { return ''; })();
    bindConsole();
  }
  function consoleRotation() {
    var date = state.issue ? state.issue.date : shortDate();
    return '<div class="console-form"><label>选择日期 <input type="date" id="rotDate" value="' + esc(date) + '"></label>' +
      '<button class="btn primary" id="rotRun">计算当天轮换</button></div><div id="rotOut"></div>';
  }
  function consoleCommand() {
    var modes = [['radar', '雷达层 · 全局浅发现'], ['learning', '周四 learning'], ['company', '周一 company'], ['hiring', '周一 hiring'],
      ['person', '周二 person'], ['comparison', '周三 comparison'], ['general', '通用 / 地缘 / 地点'], ['trending-deep', '周日趋势三步协议']];
    return '<div class="console-form"><label>模式 <select id="cmdMode">' + modes.map(function (m) { return '<option value="' + m[0] + '">' + m[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>主题 / 实体 <input id="cmdSubject" placeholder="从当天雷达结果里挑真实话题"></label>' +
      '<button class="btn primary" id="cmdRun">生成命令</button></div><div id="cmdOut"></div>';
  }
  function consoleDedup() {
    return '<div class="console-form"><label>名称 <input id="dupName" placeholder="资源名称"></label>' +
      '<label>URL <input id="dupUrl" placeholder="https://…"></label>' +
      '<label>分类 <select id="dupCat"><option value="">不限</option>' + (state.rules.categories || []).map(function (c) { return '<option value="' + esc(c.key) + '">' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn primary" id="dupRun">检查 7 天重复</button></div><div id="dupOut"></div>';
  }
  function consoleVerify() {
    return '<div class="console-form"><label style="flex:1 1 100%">候选 URL（每行一个，最多 12 条）<textarea id="verifyUrls" rows="4" placeholder="https://github.com/...&#10;https://..."></textarea></label>' +
      '<button class="btn primary" id="verifyRun">逐条打开核验</button></div><div id="verifyOut"></div>' +
      '<p class="console-note">判定遵循 verification-checklist.md：PASS 直开收录 / GATED 标注访问条件 / FAIL 丢弃并回补。静态模式下仅做合规检查，在线模式真实发起请求。</p>';
  }
  function consoleCompliance() {
    return '<div class="console-form"><label style="flex:1 1 100%">待检查文本（名称 / 说明 / URL）<textarea id="compText" rows="3" placeholder="粘贴候选条目文本"></textarea></label>' +
      '<button class="btn primary" id="compRun">运行合规闸门</button></div><div id="compOut"></div>' +
      '<p class="console-note">违禁模式：' + esc((R ? R.BANNED : []).join(' / ')) + '</p>';
  }
  function consoleEngine() {
    var rot = R ? R.rotationFor(state.issue ? state.issue.date : shortDate()) : null;
    var caps = state.caps || {};
    var ready = !!caps.engineReady;
    var card = '';

    if (!state.online) {
      var cr = state.radar;
      if (cr && cr.news && cr.news.length) {
        var s = cr.summary || {}, eng = cr.engine || {}, rotn = cr.rotation || {};
        card = '<div class="engine-status ok cloud">' +
          '<b>云端引擎已产出 · last30days v' + esc(eng.version || '4.3.2') + '</b>' +
          '<p>' + esc(rotn.weekday || '') + ' · ' + esc(rotn.label || '') + ' · ' + esc(agoText(cr.generatedAt)) +
          ' 由 GitHub Actions 在云端真实运行（' + esc(eng.bundled ? '仓库内置副本' : '外部配置') +
          ' · Python ' + esc(eng.python || '?') + ' · MIT）</p>' +
          '<ul class="out-list">' +
          '<li>雷达层：' + esc((cr.radar && cr.radar.count) || 0) + ' 条话题 · 数据源 ' + esc((cr.radar && cr.radar.feeds) || '—') + '（已排除 X）</li>' +
          '<li>轮换层：' + esc(s.rotationOk || 0) + '/' + esc(s.rotationCount || 0) + ' 条成功' +
            ((cr.rotationRuns || []).length
              ? '：' + cr.rotationRuns.map(function (x) { return esc((x.subject || '').slice(0, 30)) + (x.ok ? ' ✓' : ' ⚠'); }).join('、')
              : '') + '</li>' +
          '<li>领域动态：' + esc(s.newsCount || 0) + ' 条，已展示在「数据浏览 → 今日领域动态」</li>' +
          (s.degraded ? '<li>降级：' + esc(cr.degradation || '部分降级') + '</li>' : '') +
          '</ul>' +
          ((cr.notes || []).length ? '<p class="console-note">' + cr.notes.map(function (n) { return esc(n); }).join('<br>') + '</p>' : '') +
          '<p>本页为静态托管，不能即时触发引擎；每天 08:00 / 20:00 会在云端自动重跑。' +
          '想点「运行引擎」即时执行，请本地 <code>npm start</code> 或部署 <code>Dockerfile</code> 到容器平台。</p>' +
          '</div>';
      } else {
        card = '<div class="engine-status">' +
          '<b>静态模式：引擎不可用</b>' +
          '<p>引擎需要 Python 3.12+；静态托管没有后端。仓库已内置 last30days v4.3.2，在本仓库根目录执行：</p>' +
          '<pre class="cmd-pre">npm start</pre>' +
          '<p>无需配置 .env 即可运行（自动使用内置副本）。命令骨架也可在「命令构造器」生成并复制。</p>' +
          '</div>';
      }
    } else if (!ready) {
      card = '<div class="engine-status warn">' +
        '<b>引擎未配置 · 不影响其他功能</b>' +
        ((caps.engineIssues || []).length
          ? '<ul class="out-list">' + caps.engineIssues.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'
          : '') +
        '<p>启用步骤：</p>' +
        '<ol class="out-list">' +
        '<li>把 <code>.env.example</code> 复制为 <code>.env</code></li>' +
        '<li>填 <code>LAST30DAYS_ROOT</code>（包含 <code>skills/last30days</code> 的目录）</li>' +
        '<li>Python 不在 PATH 时填 <code>PYTHON_BIN</code></li>' +
        '<li>重启 <code>npm start</code> 并刷新本页</li>' +
        '</ol>' +
        '<p class="console-note">可以先跑 <code>npm run doctor</code> 体检。浏览、采集、核验、去重、合规检查都不依赖引擎。</p>' +
        '</div>';
    } else {
      card = '<div class="engine-status ok"><b>引擎就绪</b> · Python ' + esc((caps.engine && caps.engine.pythonVersion) || '?') +
        ' · <span class="mono">' + esc((caps.engine && caps.engine.script) || '') + '</span></div>';
    }

    return card +
      '<div class="console-form"><label>运行模式 <select id="engMode"' + (ready ? '' : ' disabled') + '><option value="radar">雷达层（每日必跑，约 13s）</option>' +
      '<option value="rotation"' + (ready ? '' : ' disabled') + '>轮换层（' + esc(rot ? rot.rotation.label : '按当天类型') + '）</option></select></label>' +
      '<label>深挖主题 <input id="engSubject" placeholder="取自当天雷达真实话题"' + (ready ? '' : ' disabled') + '></label>' +
      '<button class="btn primary" id="engRun"' + (ready ? '' : ' disabled') + '>运行引擎</button></div>' +
      '<p class="console-note">真实 spawn 本机 Python 3.12+ 与 last30days v4.3.2；带领域词自动加 EXCLUDE_SOURCES=x 绕开不稳定的 X 源。失败按降级逻辑如实记录，不虚构条目。</p><div id="engOut"></div>';
  }
  function consoleLogs() {
    var logs = state.logs || [];
    if (!logs.length) return '<div class="empty-state">' + (state.online ? '暂无运行日志，点击「刷新同步」产生记录。' : '静态模式无运行日志；启动 node server.js 后可查看采集与降级记录。') + '</div>';
    return '<div class="log-list">' + logs.map(function (l) {
      return '<div class="log-item ' + esc(l.level) + '"><span class="mono">' + esc(fmtDate(l.ts)) + '</span><span>' + esc(l.msg) + '</span></div>';
    }).join('') + '</div>';
  }

  function bindConsole() {
    var t = state.consoleTab;
    if (t === 'rotation') {
      var run = function () {
        var date = $('#rotDate').value; var out = R ? R.rotationFor(date) : null;
        if (!out) return;
        $('#rotOut').innerHTML = '<div class="out-card">' +
          '<div class="out-title">' + esc(out.date) + ' · ' + esc(out.weekday) + ' → <span class="grad-text">' + esc(out.rotation.label) + '</span></div>' +
          '<p class="out-desc">' + esc(out.rotation.summary) + '</p>' +
          '<div class="out-grid">' + out.taxonomy.map(function (x) {
            return '<div class="out-tile"><b>' + esc(x.name) + '</b><span>' + esc(x.question) + '</span><small>' + esc(x.mode) + ' · ' + esc(x.value) + '时效</small></div>';
          }).join('') + '</div>' +
          '<h4>命令骨架</h4>' + out.commands.map(function (c) { return '<div class="cmd-block"><div class="cmd-step">' + esc(c.step) + '</div><pre>' + esc(c.command) + '</pre><div class="cmd-note">' + esc(c.note) + '</div><button class="btn xs" data-cmdcopy="' + esc(c.command) + '">复制</button></div>'; }).join('') +
          '<h4>编排约束</h4><ul class="out-list">' +
            '<li>深挖对象：' + esc(out.rules.pick) + '</li>' +
            '<li>轮换层 ' + esc(out.rules.count) + '，板块合计 ' + esc(out.rules.total) + '</li>' +
            '<li>关注点优先：' + esc(out.rules.focus.join(' / ')) + '</li>' +
            '<li>无料处理：' + esc(out.rules.empty) + '</li>' +
            '<li>降级：' + esc(out.rules.degradation) + '</li>' +
          '</ul></div>';
        $$('[data-cmdcopy]').forEach(function (b) { b.addEventListener('click', function () { copy(b.dataset.cmdcopy, b); }); });
      };
      $('#rotRun').addEventListener('click', run); $('#rotDate').addEventListener('change', run); run();
    }
    if (t === 'command') {
      $('#cmdRun').addEventListener('click', function () {
        var built = R ? R.buildCommand({ mode: $('#cmdMode').value, subject: $('#cmdSubject').value || undefined }) : null;
        if (!built) return;
        $('#cmdOut').innerHTML = '<div class="out-card"><div class="out-title">已生成 ' + built.commands.length + ' 条命令 · ' +
          (built.excludeSourcesApplied ? '<span class="badge gated">EXCLUDE_SOURCES=x 已应用</span>' : '<span class="badge pass">全局浅发现不查 X</span>') + '</div>' +
          built.commands.map(function (c) { return '<div class="cmd-block"><div class="cmd-step">' + esc(c.step) + '</div><pre>' + esc(c.command) + '</pre><div class="cmd-note">' + esc(c.note) + '</div><button class="btn xs" data-cmdcopy="' + esc(c.command) + '">复制</button></div>'; }).join('') +
          '<h4>环境要点</h4><ul class="out-list">' + built.envNotes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>';
        $$('[data-cmdcopy]').forEach(function (b) { b.addEventListener('click', function () { copy(b.dataset.cmdcopy, b); }); });
      });
    }
    if (t === 'dedup') {
      $('#dupRun').addEventListener('click', function () {
        var cand = { name: $('#dupName').value, url: $('#dupUrl').value, category: $('#dupCat').value };
        if (state.online) {
          api('/api/dedup', { method: 'POST', body: Object.assign({ date: shortDate() }, cand) }).then(function (d) { showDedup(d); }).catch(function (e) { toast(e.message, 'err'); });
        } else {
          var hist = (SNAP && SNAP.issues ? SNAP.issues : []).map(function (i) { return { date: i.date, items: (i.categories || []).reduce(function (a, c) { return a.concat(c.items.map(function (x) { return { name: x.name, url: x.url, category: c.key }; })); }, []) }; });
          showDedup(R ? R.dedupCheck(cand, hist, shortDate()) : { duplicate: false, verdict: '规则引擎不可用' });
        }
      });
    }
    if (t === 'verify') {
      $('#verifyRun').addEventListener('click', function () {
        var urls = $('#verifyUrls').value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (!urls.length) return toast('请至少输入一个 URL', 'warn');
        if (!state.online) {
          $('#verifyOut').innerHTML = '<div class="out-card"><div class="out-title">静态模式 · 本地预检</div><p class="out-desc">未连接后端，无法真实打开链接；以下仅做合规闸门判定。启动 <code>node server.js</code> 后可逐条真实请求并按 PASS / GATED / FAIL 判定。</p>' +
            urls.map(function (u) { var c = R.complianceCheck(u); return '<div class="kv-row"><span class="k">' + esc(u) + '</span><span class="v ' + (c.allowed ? 'ok-txt' : 'err-txt') + '">' + (c.allowed ? '✓ 未命中违禁模式' : '✗ ' + esc(c.reason)) + '</span></div>'; }).join('') + '</div>';
          return;
        }
        $('#verifyOut').innerHTML = '<div class="empty-state">正在逐条打开 ' + urls.length + ' 个链接…</div>';
        api('/api/verify', { method: 'POST', body: { urls: urls } }).then(function (d) {
          $('#verifyOut').innerHTML = '<div class="out-card"><div class="out-title">核验结果 · ' + esc(d.checkedAt) + '</div>' +
            d.results.map(function (r) { return '<div class="kv-row"><span class="k">' + esc(r.url) + '</span><span class="v"><span class="badge ' + r.status.toLowerCase() + '">' + r.status + '</span> ' + esc(r.reason) + (r.title ? '<br><small class="muted">' + esc(r.title) + '</small>' : '') + '</span></div>'; }).join('') +
            '<p class="console-note">记录格式：' + esc(d.format) + '</p></div>';
        }).catch(function (e) { toast(e.message, 'err'); });
      });
    }
    if (t === 'compliance') {
      $('#compRun').addEventListener('click', function () {
        var c = R ? R.complianceCheck($('#compText').value) : { allowed: true };
        $('#compOut').innerHTML = '<div class="out-card"><div class="out-title">' + (c.allowed ? '<span class="badge pass">PASS</span> 可进入核验' : '<span class="badge fail">REJECT</span> 按规格丢弃') + '</div>' +
          '<div class="kv-row"><span class="k">违禁命中</span><span class="v">' + esc(c.bannedHits.length ? c.bannedHits.join(' / ') : '无') + '</span></div>' +
          '<div class="kv-row"><span class="k">高风险领域</span><span class="v">' + esc(c.highRisk.length ? c.highRisk.join(' / ') : '无') + '</span></div>' +
          (c.advice ? '<p class="out-desc">' + esc(c.advice) + '</p>' : '') + '</div>';
      });
    }
    if (t === 'engine') {
      $('#engRun').addEventListener('click', function () {
        if (!state.online) { $('#engOut').innerHTML = '<div class="out-card"><div class="out-title">静态模式</div><p class="out-desc">引擎运行需后端服务。请在仓库根目录执行 <code>node server.js</code> 后刷新页面；命令骨架可在「命令构造器」生成并复制。</p></div>'; return; }
        var mode = $('#engMode').value === 'rotation'
          ? (R ? R.rotationFor(state.issue ? state.issue.date : shortDate()).rotation.commandType : 'learning')
          : 'radar';
        $('#engOut').innerHTML = '<div class="empty-state">引擎运行中（最长 120s，失败按降级逻辑如实记录）…</div>';
        api('/api/engine/run', { method: 'POST', body: { mode: mode, subject: $('#engSubject').value || undefined, timeout: 120000 } }).then(function (d) {
          var e = d.engine || {};
          $('#engOut').innerHTML = '<div class="out-card"><div class="out-title">' + (e.ok ? '<span class="badge pass">成功</span>' : '<span class="badge gated">降级</span>') + ' ' + esc(mode) + ' · 退出码 ' + esc(e.exitCode) + '</div>' +
            (e.commands || [e.command]).filter(Boolean).map(function (c) { return '<pre class="cmd-pre">' + esc(c) + '</pre>'; }).join('') +
            '<div class="kv-row"><span class="k">原始输出</span><span class="v">' + esc(e.rawLength || 0) + ' 字符 · 解析出 ' + esc(d.parsedCount) + ' 条信号</span></div>' +
            (e.error ? '<p class="err-txt">' + esc(e.error) + '</p>' : '') +
            (d.degradation ? '<p class="console-note">' + esc(d.degradation) + '</p>' : '') +
            (d.parsed.length ? '<h4>解析到的信号行</h4>' + d.parsed.slice(0, 10).map(function (p) { return '<div class="kv-row"><span class="k">' + esc(p.points || '—') + ' pts</span><span class="v">' + esc(p.raw.slice(0, 180)) + '</span></div>'; }).join('') : '') +
            '</div>';
          return api('/api/logs');
        }).then(function (l) { if (l && l.logs) state.logs = l.logs; }).catch(function (e2) { toast(e2.message, 'err'); });
      });
    }
  }
  function showDedup(d) {
    $('#dupOut').innerHTML = '<div class="out-card"><div class="out-title">' +
      (d.duplicate ? '<span class="badge fail">重复</span> 命中 ' + d.matches.length + ' 条' : '<span class="badge pass">通过</span> 7 天内无重复') + '</div>' +
      '<p class="out-desc">' + esc(d.verdict) + '（窗口 ' + esc(d.windowDays) + ' 天）</p>' +
      (d.matches || []).map(function (m) { return '<div class="kv-row"><span class="k">' + esc(m.date) + ' · ' + esc(m.daysAgo) + ' 天前 · ' + esc(m.by) + '</span><span class="v">' + esc(m.name) + ' <small class="muted">' + esc(m.url) + '</small></span></div>'; }).join('') + '</div>';
  }

  /* ---------- 分类词典 ---------- */
  var DICT_TABS = [['taxonomy11', '11 类领域动态词典'], ['categories9', '9 类资源口径'], ['rotation7', '7 天轮换表'], ['verifytable', '核验判定表'], ['params', '参数与边界']];
  function renderDict() {
    $('#dictTabs').innerHTML = DICT_TABS.map(function (t) { return '<button class="dtab' + (state.dictTab === t[0] ? ' active' : '') + '" data-dtab="' + t[0] + '">' + t[1] + '</button>'; }).join('');
    $$('[data-dtab]').forEach(function (b) { b.addEventListener('click', function () { state.dictTab = b.dataset.dtab; renderDict(); }); });
    var ru = state.rules || {}, p = $('#dictPanel');
    if (state.dictTab === 'taxonomy11') {
      p.innerHTML = '<div class="dict-grid">' + (ru.taxonomy || []).map(function (t) {
        return '<div class="dict-card"><div class="dict-no">' + esc(t.slug) + '</div><h4>' + esc(t.name) + '</h4>' +
          '<p class="dict-q">' + esc(t.question) + '</p>' +
          '<div class="dict-line"><span>引擎模式</span><b>' + esc(t.mode) + '</b></div>' +
          '<div class="dict-line"><span>轮换日</span><b>' + esc(t.day) + '</b></div>' +
          '<div class="dict-line"><span>数据源</span><b>' + esc((t.sources || []).join(' / ')) + '</b></div>' +
          '<div class="dict-line"><span>产出</span><b>' + esc(t.output) + '</b></div>' +
          '<div class="dict-line"><span>时效</span><b>' + esc(t.value) + '</b></div></div>';
      }).join('') + '</div>';
    } else if (state.dictTab === 'categories9') {
      p.innerHTML = '<div class="dict-grid">' + (ru.categories || []).map(function (c) {
        return '<div class="dict-card"><div class="dict-no">' + esc(c.key) + '</div><h4>' + esc(c.icon || '') + ' ' + esc(c.name) + '</h4>' +
          '<p class="dict-q">' + esc(c.solves) + '</p>' +
          '<div class="dict-line"><span>典型检索式</span><b class="mono">' + esc(c.query) + '</b></div>' +
          '<div class="dict-line"><span>平台入口</span><b>' + esc(c.entry) + '</b></div>' +
          '<div class="dict-line"><span>核验要点</span><b>' + esc((c.verify || []).join('；')) + '</b></div></div>';
      }).join('') + '</div>';
    } else if (state.dictTab === 'rotation7') {
      p.innerHTML = '<div class="table-scroll"><table class="data-table"><thead><tr><th>星期</th><th>轮换类型</th><th>说明</th><th>命令模式</th><th>附加参数</th></tr></thead><tbody>' +
        (ru.rotationTable || []).map(function (r) { return '<tr><td><b>' + esc(r.weekday) + '</b></td><td><span class="cat-pill">' + esc(r.label) + '</span></td><td>' + esc(r.summary) + '</td><td class="mono">' + esc(r.commandType) + '</td><td class="mono">' + esc((r.flags || []).concat(r.extraFlags || []).join(' ')) + '</td></tr>'; }).join('') +
        '</tbody></table></div><p class="console-note">约束：' + esc((ru.newsRules || {}).rotationPickRule || '') + '；板块合计 ' + esc((ru.newsRules || {}).totalMin) + '–' + esc((ru.newsRules || {}).totalMax) + ' 条。</p>';
    } else if (state.dictTab === 'verifytable') {
      var v = ru.verify || {};
      p.innerHTML = '<div class="table-scroll"><table class="data-table"><thead><tr><th>状态</th><th>判定条件</th><th>处理方式</th></tr></thead><tbody>' +
        (v.table || []).map(function (x) { return '<tr><td><span class="badge ' + x.status.toLowerCase() + '">' + x.status + '</span></td><td>' + esc(x.condition) + '</td><td>' + esc(x.action) + '</td></tr>'; }).join('') +
        '</tbody></table></div><h4 class="sub-h">核验步骤</h4><ol class="step-list">' + (v.steps || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
        '<p class="console-note">记录格式：<code>' + esc(v.recordFormat || '') + '</code></p>';
    } else {
      var pr = ru.params || {};
      p.innerHTML = '<div class="dict-grid"><div class="dict-card"><div class="dict-no">PARAMS</div><h4>输入参数</h4>' +
        Object.keys(pr).map(function (k) { return '<div class="dict-line"><span>' + esc(k) + '</span><b>' + esc(typeof pr[k] === 'object' ? JSON.stringify(pr[k]) : pr[k]) + '</b></div>'; }).join('') + '</div>' +
        '<div class="dict-card"><div class="dict-no">BOUNDARIES</div><h4>边界约束</h4><ol class="step-list">' + (ru.boundaries || []).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ol></div>' +
        '<div class="dict-card"><div class="dict-no">ENV</div><h4>本机环境要点</h4>' + Object.keys(ru.env || {}).map(function (k) { return '<div class="dict-line"><span>' + esc(k) + '</span><b>' + esc(typeof ru.env[k] === 'object' ? JSON.stringify(ru.env[k]) : ru.env[k]) + '</b></div>'; }).join('') + '</div></div>';
    }
  }

  /* ---------- 核验与配额 ---------- */
  function renderAudit() {
    var i = state.issue || {}, ru = state.rules || {}, cats = ru.categories || [];
    var min = (ru.params && ru.params.items_per_category && ru.params.items_per_category.min) || 5;
    var agg = cats.map(function (c) {
      var list = (i.resources || []).filter(function (r) { return r.category === c.key; });
      var by = {}; ['PASS', 'GATED', 'FAIL'].forEach(function (s) { by[s] = list.filter(function (r) { return r.status === s; }).length; });
      return { key: c.key, name: c.name, count: list.length, ok: list.length >= min, by: by };
    });
    var total = agg.reduce(function (n, a) { return n + a.count; }, 0);
    var pass = agg.reduce(function (n, a) { return n + a.by.PASS; }, 0);
    var gated = agg.reduce(function (n, a) { return n + a.by.GATED; }, 0);
    var fail = agg.reduce(function (n, a) { return n + a.by.FAIL; }, 0);
    var newsOk = (i.news || []).length >= 8 && (i.news || []).length <= 12;
    $('#auditPanel').innerHTML =
      '<div class="audit-summary">' +
        '<div class="stat"><div class="num">' + total + '</div><div class="lbl">资源总数</div></div>' +
        '<div class="stat"><div class="num">' + pass + '</div><div class="lbl">PASS 直开</div></div>' +
        '<div class="stat"><div class="num">' + gated + '</div><div class="lbl">GATED 条件访问</div></div>' +
        '<div class="stat"><div class="num">' + fail + '</div><div class="lbl">FAIL 待回补</div></div>' +
      '</div>' +
      '<div class="table-scroll"><table class="data-table"><thead><tr><th>类目</th><th>条数</th><th>配额 ≥' + min + '</th><th>PASS</th><th>GATED</th><th>FAIL</th><th>缺口</th></tr></thead><tbody>' +
        agg.map(function (a) { return '<tr><td><b>' + esc(a.name) + '</b><br><small class="muted mono">' + esc(a.key) + '</small></td>' +
          '<td class="mono">' + a.count + '</td><td>' + (a.ok ? '<span class="badge pass">达标</span>' : '<span class="badge fail">未达标</span>') + '</td>' +
          '<td class="mono">' + a.by.PASS + '</td><td class="mono">' + a.by.GATED + '</td><td class="mono">' + a.by.FAIL + '</td>' +
          '<td>' + (a.ok ? '—' : '<span class="err-txt">缺 ' + (min - a.count) + ' 条 → 必须如实补检到达标，不得虚构</span>') + '</td></tr>'; }).join('') +
      '</tbody></table></div>' +
      '<div class="audit-notes">' +
        '<div class="audit-note"><b>领域动态条数</b><span>' + (i.news || []).length + ' 条 · ' + (newsOk ? '<span class="ok-txt">符合 8–12 条</span>' : '<span class="err-txt">超出 8–12 条区间，需去重或补检</span>') + '</span></div>' +
        '<div class="audit-note"><b>7 天去重</b><span>对照历史期次，重复条目不收录并回补（控制台可逐条检查）</span></div>' +
        '<div class="audit-note"><b>降级逻辑</b><span>' + esc((ru.newsRules || {}).degradation || '') + '</span></div>' +
        (i.gaps && i.gaps.length ? '<div class="audit-note warn"><b>本期缺口</b><span>' + i.gaps.map(esc).join('<br>') + '</span></div>' : '') +
      '</div>';
  }
  function renderNotices() {
    var ns = (state.issue && state.issue.notices && state.issue.notices.length) ? state.issue.notices : (state.rules || {}).notices || [];
    $('#noticesPanel').innerHTML = ns.map(function (n) {
      return '<div class="notice-card"><h3>' + esc(n.title) + '</h3><ul>' + (n.lines || []).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></div>';
    }).join('') + '<div class="disclaimer">star 数、榜单排名、互动数据、成员数与案例效果均为核验时点快照，以页面当前显示为准；平台改版、下架或登录 / 付费 / 地区限制以页面当前状态为准。Agent 案例效果多为网友自述，不背书为可复现结论；涉财税 / 投资 / 医疗 / 法律等高风险领域只作灵感参考。</div>';
  }

  /* ---------- 归档 ---------- */
  function renderArchive() {
    var issues = state.online && state.stateData ? state.stateData.issues : (SNAP ? SNAP.issues.map(function (i) { return { date: i.date, rotation: i.rotation, status: 'snapshot', newsCount: i.stats.radar + i.stats.deep, resourceCount: i.stats.resources }; }) : []);
    var p = $('#archivePanel');
    p.innerHTML = '<div class="archive-lead hint-txt">期次 = 一天的归档，默认打开最新一期。想看今天：选日期 → 新建期次（或直接点顶部「切到今天」）→ 回顶部点「刷新同步」。想回看历史，点「载入」即可。</div>' +
      '<div class="archive-tools"><label>新建期次 <input type="date" id="newDate" value="' + esc(shortDate()) + '"></label>' +
      '<button class="btn primary" id="newIssue">新建期次</button><span class="hint-txt">新建后按当天轮换表自动带出信息类型</span></div>' +
      '<div class="archive-list">' + issues.map(function (x) {
        return '<div class="archive-item"><span class="date mono">' + esc(x.date) + '</span>' +
          '<span class="meta">' + esc(x.newsCount) + ' 条动态 · ' + esc(x.resourceCount) + ' 条资源 · 轮换 ' + esc(x.rotation) + '</span>' +
          '<span class="badge ' + (x.status === 'degraded' ? 'gated' : 'pass') + '">' + esc(x.status) + '</span>' +
          '<div class="actions"><button class="pill-link primary" data-load="' + esc(x.date) + '">载入</button>' +
          (state.online ? '<button class="pill-link" data-del="' + esc(x.date) + '">删除</button>' : '') +
          '<a class="pill-link" href="digests/%E5%85%A8%E7%90%83%E8%B5%84%E6%BA%90%E9%80%9F%E9%80%92-' + esc(x.date) + '.html" target="_blank" rel="noopener noreferrer">原始归档 ↗</a></div></div>';
      }).join('') + '</div>';
    $$('[data-load]').forEach(function (b) { b.addEventListener('click', function () {
      var date = b.dataset.load;
      if (state.online) api('/api/issue?date=' + encodeURIComponent(date)).then(function (d) { state.issue = d.issue; renderAll(); toast('已载入 ' + date); });
      else { toast('静态模式仅含最新一期快照；启动 node server.js 可管理多期次', 'warn'); }
    }); });
    $$('[data-del]').forEach(function (b) { b.addEventListener('click', function () {
      if (!confirm('确认删除期次 ' + b.dataset.del + '？此操作不可撤销。')) return;
      api('/api/issue?date=' + encodeURIComponent(b.dataset.del), { method: 'DELETE' }).then(function () { return api('/api/state'); }).then(function (d) { state.stateData = d; renderArchive(); toast('已删除'); });
    }); });
    $('#newIssue').addEventListener('click', function () {
      if (!state.online) { toast('静态模式不支持写入；启动 node server.js 后可新建期次', 'warn'); return; }
      api('/api/issue', { method: 'POST', body: { date: $('#newDate').value } }).then(function (d) {
        state.issue = d.issue;
        return api('/api/state').then(function (s) { return { state: s, issue: d.issue }; });
      }).then(function (r) {
        state.stateData = r.state; renderAll();
        toast('期次已创建，轮换类型：' + r.issue.rotation);
      }).catch(function (e) { toast(e.message, 'err'); });
    });
  }

  /* ---------- 全局事件 ---------- */
  function bindGlobal() {
    var html = document.documentElement, saved = null;
    try { saved = localStorage.getItem('gre-theme'); } catch (e) {}
    if (saved === 'light' || saved === 'dark') html.setAttribute('data-theme', saved);
    $('#themeToggle').addEventListener('click', function () {
      var next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next); try { localStorage.setItem('gre-theme', next); } catch (e) {}
    });
    $('#drawerMask').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

    $$('#boardSeg [data-board]').forEach(function (b) { b.addEventListener('click', function () {
      state.board = b.dataset.board; state.page = 1; state.q = ''; state.cat = 'all'; state.status = 'all';
      state.layer = 'all'; state.taxonomy = 'all'; state.sort = 'default';
      $$('#boardSeg [data-board]').forEach(function (x) { x.classList.toggle('active', x === b); });
      renderFilterbar(); renderResults();
      if (state.board === 'trending') loadTrending(false);
      if (state.board === 'cases') loadCases(false);
    }); });

    $('#syncBtn').addEventListener('click', function () {
      if (!state.online) { toast('刷新同步需后端服务：在仓库根目录执行 node server.js', 'warn'); return; }
      var btn = this; btn.disabled = true; btn.textContent = '同步中…';
      var today = shortDate();
      // 当前打开的若不是今天，先自动切到今天再采集，避免「刷完还是昨天」
      var needRoll = !state.issue || state.issue.date !== today;
      toast(needRoll ? '先切到今天 ' + today + '，再采集…' : '正在运行雷达层 + GitHub 三榜 + 案例库…');
      var prep = needRoll ? rolloverToToday() : Promise.resolve();
      prep.then(function () {
        return api('/api/sync', { method: 'POST', body: { date: today } });
      }).then(function (d) {
        state.issue = d.issue;
        return api('/api/logs').then(function (l) { return { logs: l.logs, degraded: !!d.degraded }; });
      }).then(function (r) {
        state.logs = r.logs || []; state.trendData = null; state.casesData = null;
        renderAll(); btn.disabled = false; btn.innerHTML = '刷新同步';
        toast(r.degraded ? '同步完成（部分降级，已如实记录）' : '同步完成 · ' + today, r.degraded ? 'warn' : '');
      }).catch(function (e) { btn.disabled = false; btn.innerHTML = '刷新同步'; toast('同步失败：' + e.message, 'err'); });
    });

    var toTop = $('#toTop'), progress = $('#scrollProgress');
    var navLinks = $$('.nav a');
    function onScroll() {
      var st = window.scrollY, h = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (h > 0 ? st / h * 100 : 0) + '%';
      toTop.classList.toggle('show', st > 500);
      var cur = '';
      ['explore', 'console', 'taxonomy', 'audit', 'archive'].forEach(function (id) {
        var el = document.getElementById(id); if (el && el.offsetTop <= st + 130) cur = id;
      });
      navLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + cur); });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    onScroll();
  }

  boot();
})();
