#!/usr/bin/env node
/* 全球资源速递 · 应用服务
 * 零依赖 Node HTTP 服务：静态托管 + 功能 API。
 *
 *   npm start                 默认 3000（读取 .env 里的 PORT / HOST）
 *   node server.js --port 8080 临时换端口
 *   PORT=8080 node server.js   环境变量优先
 *
 * 部署到支持单端口 HTTP 的平台时监听 process.env.PORT 与 0.0.0.0。
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const config = require('./lib/config');
const rules = require('./lib/rules');
const store = require('./lib/store');
const collectors = require('./lib/collectors');

const CFG = config.get();
const ROOT = __dirname;

/* 端口优先级：命令行 --port > 环境变量 / .env > 默认 3000 */
function cliPort() {
  const i = process.argv.indexOf('--port');
  if (i > -1 && process.argv[i + 1]) return Number(process.argv[i + 1]);
  const inline = process.argv.find(a => a.startsWith('--port='));
  if (inline) return Number(inline.split('=')[1]);
  return 0;
}
const PORT = cliPort() || Number(process.env.PORT) || CFG.port || 3000;
const HOST = process.env.HOST || CFG.host || '0.0.0.0';

/* 站点口径统一用北京时间日期（与 tools/collect-radar.js 的 todayBeijing 一致）。
 * 直接用 toISOString() 取的是 UTC 日期，北京时间 00:00–08:00 会整体差一天。 */
function todayStr(at) {
  return new Date((at || Date.now()) + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8'
};

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS'
  });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', d => { s += d; if (s.length > 2e6) req.destroy(); });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const full = path.join(ROOT, rel);
  if (!full.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 Not Found'); }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(full).pipe(res);
  });
}

/* ================= 功能 API ================= */
const api = {};

/* 站点状态：规则 + 设置 + 期次列表 + 当前轮换 + 运行能力 */
api['GET /api/state'] = async () => {
  const settings = store.getSettings();
  const today = todayStr();
  // 有效环境 = 配置文件解析结果 + 用户手动覆盖（settings.env 默认空）
  const envEff = Object.assign({}, config.publicEnv(), settings.env || {});

  return {
    ok: true,
    site: { name: '全球资源速递', en: 'GLOBAL RESOURCE EXPRESS', tagline: '每日领域动态雷达 · 9 类可核验资源清单', repo: 'https://github.com/will1989/global-resource-express' },
    today,
    rotation: rules.rotationFor(today),
    settings,
    issues: store.listIssues(),
    capabilities: {
      mode: 'online',
      canWrite: true,
      canCollect: true,
      node: process.version,
      dataDir: CFG.dataDir,
      storeFile: CFG.storeFile,
      configSources: CFG.sources,
      envFile: CFG.envFileExists,
      engineReady: CFG.engine.ready,
      engine: {
        script: CFG.engine.script || '',
        python: CFG.engine.python,
        pythonVersion: CFG.engine.pythonVersion,
        ready: CFG.engine.ready
      },
      engineIssues: CFG.issues,
      engineHints: CFG.hints
    },
    rules: {
      taxonomy: rules.TAXONOMY, rotationTable: rules.ROTATION, weekdays: rules.WEEKDAYS,
      newsRules: rules.NEWS_RULES, categories: rules.CATEGORIES, params: rules.PARAMS,
      boundaries: rules.BOUNDARIES, verify: rules.VERIFY, notices: rules.NOTICES, env: envEff
    }
  };
};

/* 轮换计算器：任意日期 → 当天类型 + 命令骨架 + 词典 */
api['GET /api/rotation'] = async (q) => ({ ok: true, ...rules.rotationFor(q.date) });

/* 命令构造器 */
api['POST /api/command'] = async (_q, body) => ({ ok: true, ...rules.buildCommand(body || {}) });

/* 合规闸门 */
api['POST /api/compliance'] = async (_q, body) => ({ ok: true, ...rules.complianceCheck((body || {}).text) });

/* 7 天去重检查 */
api['POST /api/dedup'] = async (_q, body) => {
  const b = body || {};
  return { ok: true, ...rules.dedupCheck(b, store.dedupHistory(), b.date) };
};

/* 配额 / 核验缺口审计 */
api['GET /api/audit'] = async (q) => {
  const issue = q.date ? store.getIssue(q.date) : store.latestIssue();
  if (!issue) return { ok: false, error: '无期次数据' };
  const flat = {
    date: issue.date,
    news: issue.news,
    resources: issue.resources.map(r => ({ ...r, status: r.status }))
  };
  return { ok: true, ...rules.auditIssue(flat, Number(q.min) || rules.PARAMS.items_per_category.min) };
};

/* 逐条链接核验（真实打开 URL） */
api['POST /api/verify'] = async (_q, body) => {
  const urls = (body || {}).urls || [];
  if (!Array.isArray(urls) || !urls.length) return { ok: false, error: 'urls 不能为空' };
  const limited = urls.slice(0, 12);
  const results = await Promise.all(limited.map(u => collectors.verifyUrl(u)));
  return { ok: true, checkedAt: new Date().toISOString().slice(0, 10), results, format: rules.VERIFY.recordFormat };
};

/* GitHub Trending 三榜（真实抓取，按新增 star 排序） */
api['GET /api/trending'] = async (q) => {
  const periods = q.period ? [q.period] : ['daily', 'weekly', 'monthly'];
  const out = {};
  for (const p of periods) out[p] = await collectors.fetchTrending(p, { lang: q.lang });
  const okCount = Object.values(out).filter(x => x.ok).length;
  return {
    ok: true, periods: out, okCount,
    label: rules.NEWS_RULES.snapshotLabel,
    degraded: okCount < periods.length,
    note: okCount < periods.length ? '部分榜单抓取失败（网络 / 反爬 / 页面改版），已如实标注，不编造条目' : '三榜均已读取，star 为核验时点快照，以页面当前显示为准'
  };
};

/* Agent 案例库新增页 */
api['GET /api/agent-cases'] = async () => ({ ok: true, ...await collectors.fetchAgentCases() });

/* 运行本机 last30days 引擎（雷达 / 轮换）
 * 引擎可选：未配置时返回结构化指引（hint / issues），而不是 500。 */
api['POST /api/engine/run'] = async (_q, body) => {
  const b = body || {};
  const mode = b.mode || 'radar';
  const settings = store.getSettings();
  const env = Object.assign({}, settings.env || {}, b.env || {});
  const result = await collectors.runEngine({ mode, subject: b.subject, label: b.label, env, python: b.python, companyName: b.companyName, withHiring: b.withHiring }, b.timeout || 120000);
  const configured = result.reason !== 'engine_not_configured';
  const parsed = result.ok ? collectors.parseRadarOutput(result.stdout) : [];
  return {
    ok: true, mode,
    configured,
    engineReady: configured,
    engine: result,
    parsedCount: parsed.length,
    parsed: parsed.slice(0, 12),
    hint: result.hint || (result.hints && result.hints.length ? result.hints.join('；') : null),
    degradation: result.ok ? null : `${rules.NEWS_RULES.degradation}｜本次失败原因：${result.error}`
  };
};

/* 刷新同步：一次性跑「雷达 + 三榜 + 案例库」，写入日志，失败如实降级 */
api['POST /api/sync'] = async (_q, body) => {
  const b = body || {};
  const date = b.date || todayStr();
  const rot = rules.rotationFor(date);
  const settings = store.getSettings();
  const jobs = [];
  const logs = [];
  let radarParsed = [];

  if (b.radar !== false) {
    const r = await collectors.runEngine({ mode: 'radar', env: settings.env }, b.radarTimeout || 90000);
    if (r.reason === 'engine_not_configured') {
      // 未配置引擎属于「功能未启用」，不是故障：跳过并说清怎么启用
      jobs.push({ key: 'radar', ok: false, skipped: true, reason: r.reason, error: r.error });
      logs.push(`ℹ️ 雷达层跳过：${r.error}；核心采集不受影响，配置 .env 后可启用`);
    } else {
      radarParsed = r.ok ? collectors.parseRadarOutput(r.stdout) : [];
      jobs.push({ key: 'radar', ok: r.ok, error: r.error, rawLength: r.rawLength, parsed: radarParsed.length });
      logs.push(`${r.ok ? '✅' : '⚠️'} 雷达层 ${r.ok ? '成功' : '失败'}：${r.error || `原始输出 ${r.rawLength} 字符 · 解析 ${radarParsed.length} 条信号`}`);
    }
  }
  if (b.trending !== false) {
    const t = await api['GET /api/trending']({});
    jobs.push({ key: 'trending', ok: t.okCount > 0, okCount: t.okCount, detail: Object.fromEntries(Object.entries(t.periods).map(([k, v]) => [k, { ok: v.ok, count: v.count, error: v.error }])) });
    logs.push(`${t.okCount === 3 ? '✅' : '⚠️'} GitHub 三榜：${t.okCount}/3 可用${t.degraded ? '（部分降级）' : ''}`);
  }
  if (b.agentCases !== false) {
    const a = await collectors.fetchAgentCases();
    jobs.push({ key: 'agent_cases', ok: a.ok, count: a.count, error: a.error });
    logs.push(`${a.ok ? '✅' : '⚠️'} Agent 案例库 /new：${a.ok ? a.count + ' 条链接' : a.error}`);
  }

  let issue = store.getIssue(date);
  if (!issue) {
    issue = { date, rotation: rot.rotation.types.join('+'), status: 'synced', news: [], resources: [], queries: [], verification: [], notices: rules.NOTICES, highlights: [], overview: [], prompts: [], logs: [], gaps: [], approach: [] };
  }
  issue.status = jobs.every(j => j.ok) ? 'synced' : 'degraded';
  issue.syncedAt = new Date().toISOString();
  issue.rotation = rot.rotation.types.join('+');
  // 雷达层解析出的真实信号补位「领域动态」：
  //   - 纯人工编排的期次（无 auto 标记）不动，避免覆盖正式内容；
  //   - 空期次或上一轮自动生成的雷达条目 → 刷新替换，保留人工条目。
  const newsList = issue.news || [];
  const isManualIssue = newsList.length > 0 && !newsList.some(n => n.auto);
  if (radarParsed.length && !isManualIssue) {
    const at = new Date().toISOString().slice(0, 10);
    const auto = radarParsed.slice(0, 10).map((x, i) => ({
      id: 'radar-' + date + '-' + i,
      auto: true,
      layer: 'radar',
      taxonomy: 'trending',
      title: x.title || String(x.raw || '').slice(0, 100),
      desc: x.summary || 'last30days 雷达层信号（自动解析，未人工改写）',
      platform: 'last30days',
      source: x.evidence || x.raw,
      evidence: x.evidence || x.raw,
      points: x.points,
      comments: x.comments,
      velocity: x.velocity,
      momentum: x.momentum,
      followup: x.followup || '',
      verifiedAt: at
    }));
    issue.news = auto.concat(newsList.filter(n => !n.auto));
  }
  issue.logs = (issue.logs || []).concat(logs.map(m => ({ ts: new Date().toISOString(), level: m.startsWith('✅') ? 'info' : 'warn', msg: m }))).slice(-120);
  issue.gaps = jobs.filter(j => !j.ok).map(j => `${j.key}：${j.error || '采集失败'} — ${rules.NEWS_RULES.degradation}`);
  issue.syncJobs = jobs;
  store.upsertIssue(issue);

  return {
    ok: true, date, rotation: rot, jobs, logs, issue: store.getIssue(date),
    degraded: jobs.some(j => !j.ok),
    note: jobs.some(j => !j.ok) ? '部分采集失败，已按降级逻辑如实记录，未虚构任何动态条目' : '全部采集成功'
  };
};

/* 期次管理 */
api['GET /api/issues'] = async () => ({ ok: true, issues: store.listIssues() });
api['GET /api/issue'] = async (q) => {
  const issue = q.date ? store.getIssue(q.date) : store.latestIssue();
  return issue ? { ok: true, issue } : { ok: false, error: '期次不存在' };
};
api['POST /api/issue'] = async (_q, body) => {
  const b = body || {};
  if (!b.date) return { ok: false, error: 'date 必填' };
  const rot = rules.rotationFor(b.date);
  // 已存在的期次直接载入，不再用空对象覆盖（避免误清空人工编排的内容）
  const existing = store.getIssue(b.date);
  if (existing) return { ok: true, issue: existing, rotation: rot, existed: true, note: '期次已存在，已直接载入' };
  const issue = {
    date: b.date, rotation: rot.rotation.types.join('+'), status: 'draft',
    syncedAt: new Date().toISOString(), news: [], resources: [],
    queries: [], verification: [], notices: rules.NOTICES,
    highlights: [], overview: [], prompts: [], logs: [{ ts: new Date().toISOString(), level: 'info', msg: '期次已创建' }], gaps: [], approach: []
  };
  return { ok: true, issue: store.upsertIssue(issue), rotation: rot };
};

/* 一键「切到今天」：确保当天期次存在，继承上一期的 9 类资源清单，
 * 并把云端 last30days 产物（data/radar.json）的动态直接带进来，避免新期次空白。
 * 已存在的期次原样返回，绝不覆盖人工编辑。 */
api['POST /api/issue/rollover'] = async (_q, body) => {
  const date = (body && body.date) || todayStr();
  const rot = rules.rotationFor(date);
  const existing = store.getIssue(date);
  if (existing) {
    // 自愈：曾先建了空期次再同步，导致资源清单为 0 → 从上一期补齐，不动已有动态
    if (!(existing.resources || []).length) {
      const prev = store.listIssues().find(x => x.date !== date);
      const p = prev ? store.getIssue(prev.date) : null;
      if (p && (p.resources || []).length) {
        existing.resources = JSON.parse(JSON.stringify(p.resources));
        ['highlights', 'overview', 'prompts', 'queries', 'verification',
         'approach', 'engineFooter', 'subtitle'].forEach(k => {
          if (existing[k] === undefined && p[k] !== undefined) existing[k] = JSON.parse(JSON.stringify(p[k]));
        });
        existing.clonedFrom = p.date;
        existing.logs = (existing.logs || []).concat([{ ts: new Date().toISOString(), level: 'info',
          msg: `已从 ${p.date} 补齐 9 类资源清单（${p.resources.length} 条）` }]);
        store.upsertIssue(existing);
        return { ok: true, date, created: false, repaired: true, rotation: rot,
                 issue: store.getIssue(date), repairedFrom: p.date, cloudNewsCount: 0,
                 note: `已为 ${date} 补齐 ${p.resources.length} 条资源` };
      }
    }
    return { ok: true, date, created: false, issue: existing, rotation: rot,
             note: '当天期次已存在，直接载入' };
  }
  const prev = store.latestIssue();
  const issue = {
    date, rotation: rot.rotation.types.join('+'), status: 'draft',
    syncedAt: new Date().toISOString(), news: [], resources: [],
    queries: [], verification: [], notices: rules.NOTICES,
    highlights: [], overview: [], prompts: [], approach: [], gaps: [], logs: []
  };
  if (prev) {
    ['resources', 'highlights', 'overview', 'prompts', 'queries', 'verification',
     'notices', 'approach', 'engineFooter', 'subtitle'].forEach(k => {
      if (prev[k] !== undefined) issue[k] = JSON.parse(JSON.stringify(prev[k]));
    });
    issue.clonedFrom = prev.date;
    issue.logs.push({ ts: new Date().toISOString(), level: 'info',
      msg: `已从 ${prev.date} 继承 9 类资源清单（${(prev.resources || []).length} 条）` });
  }
  // 云端引擎产物：GitHub Actions 每天 08:00 / 20:00 生成的 data/radar.json
  let cloudNews = [];
  try {
    const rj = JSON.parse(fs.readFileSync(path.join(CFG.dataDir, 'radar.json'), 'utf8'));
    if (rj.date === date && Array.isArray(rj.news) && rj.news.length) {
      cloudNews = rj.news.map(n => Object.assign({}, n, { cloud: true, auto: true }));
      issue.news = cloudNews;
      issue.status = 'cloud';
      issue.cloudEngine = rj.engine || null;
      issue.syncedAt = rj.generatedAt || issue.syncedAt;
      issue.logs.push({ ts: new Date().toISOString(), level: 'info',
        msg: `已载入云端引擎 ${cloudNews.length} 条领域动态（${rj.trigger || 'github-actions'}）` });
    }
  } catch (_) { /* 无云端产物时保持空，等「刷新同步」补采 */ }
  issue.logs.push({ ts: new Date().toISOString(), level: 'info',
    msg: `期次已创建：${rot.weekday} · ${rot.rotation.label}` });
  return {
    ok: true, date, created: true, rotation: rot,
    issue: store.upsertIssue(issue),
    clonedFrom: prev ? prev.date : null, cloudNewsCount: cloudNews.length,
    note: `已创建 ${date}（${rot.weekday} · ${rot.rotation.label}）`
  };
};
api['DELETE /api/issue'] = async (q) => ({ ok: true, ...store.deleteIssue(q.date) });
api['PATCH /api/settings'] = async (_q, body) => ({ ok: true, settings: store.updateSettings(body || {}) });

/* 资源条目 CRUD（写前自动做 7 天去重 + 合规闸门） */
api['POST /api/resource'] = async (_q, body) => {
  const b = body || {};
  if (!b.date || !b.category || !b.name || !b.url) return { ok: false, error: 'date / category / name / url 必填' };
  const comp = rules.complianceCheck([b.name, b.desc, b.url, b.note].join(' '));
  if (!comp.allowed) return { ok: false, rejected: true, compliance: comp, error: comp.reason };
  const dup = rules.dedupCheck(b, store.dedupHistory(), b.date);
  if (dup.duplicate && !b.force) return { ok: false, rejected: true, dedup: dup, error: dup.verdict };
  const rec = store.addResource(b.date, {
    category: b.category, categoryName: (rules.CATEGORIES.find(c => c.key === b.category) || {}).name || b.category,
    name: b.name, desc: b.desc || '', url: b.url, platform: b.platform || '',
    status: b.status || 'PASS', note: b.note || '', evidence: b.evidence || ''
  });
  return { ok: true, resource: rec, compliance: comp, dedup: dup };
};
api['PATCH /api/resource'] = async (_q, body) => {
  const b = body || {};
  if (!b.date || !b.id) return { ok: false, error: 'date / id 必填' };
  return { ok: true, resource: store.updateResource(b.date, b.id, b.patch || {}) };
};
api['DELETE /api/resource'] = async (q) => ({ ok: true, ...store.deleteResource(q.date, q.id) });

/* 领域动态条目 */
api['POST /api/news'] = async (_q, body) => {
  const b = body || {};
  if (!b.date || !b.title) return { ok: false, error: 'date / title 必填' };
  return { ok: true, news: store.addNews(b.date, {
    layer: b.layer || 'radar', taxonomy: b.taxonomy || 'trending',
    title: b.title, desc: b.desc || '', platform: b.platform || '', source: b.source || '',
    points: b.points || '', comments: b.comments || '', velocity: b.velocity || '',
    momentum: b.momentum || '', followup: b.followup || '', evidence: b.evidence || ''
  }) };
};

/* 导出 CSV / JSON */
api['GET /api/export'] = async (q) => {
  const issue = q.date ? store.getIssue(q.date) : store.latestIssue();
  if (!issue) return { ok: false, error: '无数据' };
  const scope = q.scope || 'resources';
  const rows = scope === 'news' ? issue.news : scope === 'all'
    ? [...issue.resources.map(r => ({ ...r, board: '资源清单' })), ...issue.news.map(n => ({ ...n, name: n.title, board: '领域动态' }))]
    : issue.resources;
  const cols = scope === 'news'
    ? ['layer', 'taxonomy', 'title', 'desc', 'platform', 'points', 'comments', 'velocity', 'momentum', 'followup', 'verifiedAt']
    : ['board', 'category', 'categoryName', 'name', 'desc', 'url', 'platform', 'status', 'note', 'verifiedAt'];
  return { ok: true, format: q.format || 'json', scope, date: issue.date, count: rows.length, columns: cols, rows };
};

/* 运行日志 */
api['GET /api/logs'] = async (q) => {
  const issue = q.date ? store.getIssue(q.date) : store.latestIssue();
  return { ok: true, logs: issue ? (issue.logs || []).slice(-100).reverse() : [], gaps: issue ? issue.gaps || [] : [] };
};

/* ================= 路由 ================= */
const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const q = parsed.query || {};
  if (req.method === 'OPTIONS') return json(res, 204, {});

  if (!pathname.startsWith('/api/')) return serveStatic(req, res, pathname);

  const key = `${req.method} ${pathname}`;
  const handler = api[key];
  if (!handler) return json(res, 404, { ok: false, error: '未知接口', available: Object.keys(api) });
  try {
    const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req) : {};
    const out = await handler(q, body);
    json(res, out.ok === false ? 400 : 200, out);
  } catch (e) {
    json(res, 500, { ok: false, error: String(e && e.message || e), stack: String(e && e.stack || '').split('\n').slice(0, 3) });
  }
});

server.on('error', (e) => {
  if (e && e.code === 'EADDRINUSE') {
    console.error(`\n端口 ${PORT} 已被占用。`);
    console.error(`换一个端口再试：node server.js --port ${PORT + 1}`);
    console.error(`或在 .env 里改 PORT=xxxx\n`);
    process.exit(1);
  }
  console.error('服务启动失败：', e && e.message || e);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const shown = HOST === '0.0.0.0' ? 'localhost' : HOST;
  console.log('');
  console.log('  全球资源速递 · Global Resource Express');
  console.log('  ------------------------------------------------');
  console.log(`  访问地址   http://${shown}:${PORT}`);
  console.log(`  数据文件   ${CFG.storeFile}`);
  console.log(`  配置文件   ${CFG.envFileExists ? '.env 已加载' : '无 .env（使用默认值，引擎未启用）'}`);
  console.log(`  引擎状态   ${config.summaryLine()}`);
  console.log(`  功能接口   ${Object.keys(api).length} 个`);
  console.log('  ------------------------------------------------');
  if (!CFG.engine.ready) {
    console.log('  提示：核心功能（浏览 / 采集 / 核验 / 去重 / 合规）不需要引擎。');
    console.log('        要用 last30days 深度雷达，复制 .env.example 为 .env 并按注释填写。');
  }
  console.log('');
});

module.exports = server;
