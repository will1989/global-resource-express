/* 全球资源速递 · 采集器
 * 真实数据采集：本机 last30days 引擎 + GitHub Trending 三榜 + Agent 案例库。
 * 全部零依赖（Node 内置 fetch / child_process）。
 * 契约：失败如实返回 error 与降级说明，绝不编造条目。
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const rules = require('./rules');
const config = require('./config');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';

function timeoutFetch(url, ms) {
  const ctrl = new AbortController();
  const to = ms || config.get().httpTimeoutMs || 20000;
  const t = setTimeout(() => ctrl.abort(), to);
  return fetch(url, {
    signal: ctrl.signal,
    headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' }
  }).then(async r => {
    clearTimeout(t);
    if (!r.ok) throw new Error(`HTTP ${r.status} ${r.statusText}`);
    return await r.text();
  }).catch(e => { clearTimeout(t); throw e; });
}
function strip(s) {
  return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#\d+;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function num(s) {
  const m = String(s || '').replace(/,/g, '').match(/[\d.]+/);
  return m ? Number(m[0]) : 0;
}

/* ---------------------------------------------------------------
 * GitHub Trending 日 / 周 / 月三榜
 * 需求：数据源 ?since=daily / weekly / monthly，按新增 star 排序，
 *       star 为核验时点快照，标注「以页面当前显示为准」。
 * ------------------------------------------------------------- */
async function fetchTrending(since, opts) {
  const period = ['daily', 'weekly', 'monthly'].includes(since) ? since : 'daily';
  const url = 'https://github.com/trending?since=' + period + (opts && opts.lang ? '&l=' + encodeURIComponent(opts.lang) : '');
  const label = { daily: '今日新增 star', weekly: '本周新增 star', monthly: '本月新增 star' }[period];
  try {
    const html = await timeoutFetch(url);
    const blocks = html.split(/<article\s+class="Box-row"/).slice(1);
    const items = [];
    // SVG 里含 viewBox="0 0 16 16" 等数字，必须先剥掉，否则会被当成 star 数
    const noSvg = s => String(s || '').replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<path[^>]*>/gi, ' ');
    for (const b of blocks) {
      const repoM = b.match(/<h2[^>]*>[\s\S]*?<a[^>]+href="\/([^"?#/]+\/[^"?#/]+)"[^>]*>/i);
      if (!repoM) continue;
      const repo = repoM[1].replace(/\s+/g, '');
      const descM = b.match(/<p[^>]*class="[^"]*col-9[^"]*"[^>]*>([\s\S]*?)<\/p>/i) ||
                    b.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
      const langM = b.match(/itemprop="programmingLanguage">\s*([^<]+)</i);
      const starM = b.match(/<a[^>]+href="\/[^"]*\/stargazers"[^>]*>([\s\S]*?)<\/a>/i);
      const forkM = b.match(/<a[^>]+href="\/[^"]*\/forks"[^>]*>([\s\S]*?)<\/a>/i);
      const deltaM = b.match(/([\d,]+)\s*stars?\s*(today|this week|this month)/i);
      items.push({
        name: repo,
        desc: descM ? strip(noSvg(descM[1])) : '',
        url: 'https://github.com/' + repo,
        language: langM ? strip(langM[1]) : '—',
        stars: starM ? num(strip(noSvg(starM[1]))) : 0,
        forks: forkM ? num(strip(noSvg(forkM[1]))) : 0,
        delta: deltaM ? num(deltaM[1]) : 0,
        deltaLabel: label,
        deltaRaw: deltaM ? strip(deltaM[0]) : '',
        period,
        sourceUrl: url
      });
    }
    if (!items.length) {
      return { ok: false, period, url, error: '页面结构未解析出仓库条目（可能改版或反爬）', items: [], snapshot: new Date().toISOString() };
    }
    items.sort((a, b) => b.delta - a.delta);
    return {
      ok: true, period, url, items, count: items.length,
      label, snapshot: new Date().toISOString(),
      note: `${label}为 ${new Date().toISOString().slice(0, 10)} 核验时点快照，以页面当前显示为准`
    };
  } catch (e) {
    return { ok: false, period, url, error: String(e.message || e), items: [], snapshot: new Date().toISOString() };
  }
}

/* ---------------------------------------------------------------
 * Agent 案例库新增页
 * ------------------------------------------------------------- */
async function fetchAgentCases() {
  const url = 'https://agentusecases.ai/new';
  try {
    const html = await timeoutFetch(url);
    const links = [...html.matchAll(/href="(\/use-case\/[a-z0-9-]+)"/gi)].map(m => m[1]);
    const uniq = [...new Set(links)];
    const items = uniq.slice(0, 20).map(slug => ({
      name: slug.replace(/\/use-case\//, '').replace(/-/g, ' '),
      url: 'https://agentusecases.ai' + slug,
      slug
    }));
    const dateHeaders = [...html.matchAll(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+20\d{2}/gi)].map(m => m[0]);
    return {
      ok: items.length > 0, url, items, count: items.length,
      dateHeaders: [...new Set(dateHeaders)].slice(0, 6),
      snapshot: new Date().toISOString(),
      note: items.length ? '优先取 7 天内新增；逐条打开核验场景 / 效果 / 原始来源 / View prompt，网友自述收益不背书为可复现结论，以页面当前显示为准'
                         : '未解析出案例链接（站点可能为客户端渲染）',
      error: items.length ? null : '未解析出案例链接'
    };
  } catch (e) {
    return { ok: false, url, error: String(e.message || e), items: [], snapshot: new Date().toISOString() };
  }
}

/* ---------------------------------------------------------------
 * 链接可达性核验（PASS / GATED / FAIL 的机器判定，人工复核用）
 * 规格：逐条打开 URL，记录核验时间；打不开 / 无关 / 违规 → FAIL 丢弃回补。
 * ------------------------------------------------------------- */
async function verifyUrl(url, opts) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), (opts && opts.timeout) || 12000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': UA } });
    clearTimeout(t);
    const text = await r.text().catch(() => '');
    const body = text.slice(0, 20000).toLowerCase();
    const gatedHints = ['sign in', 'log in', 'login required', 'just a moment', 'verify you are human',
      'enable javascript', 'cookies', 'age verification', 'region', 'not available in your', 'library card'];
    const isGated = gatedHints.some(h => body.includes(h)) && body.length < 12000;
    let status = 'PASS', reason = '链接可直接打开';
    if (!r.ok) { status = 'FAIL'; reason = `HTTP ${r.status}`; }
    else if (isGated) { status = 'GATED'; reason = '页面可访问但检测到登录 / 验证 / 地区条件，需人工确认访问条件'; }
    return {
      url, status, reason, httpStatus: r.status,
      finalUrl: r.url, checkedAt: new Date().toISOString().slice(0, 10),
      title: (text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] ? strip((text.match(/<title[^>]*>([\s\S]*?)<\/title>/i))[1]) : '',
      compliance: rules.complianceCheck(url + ' ' + (text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || ['', ''])[1])
    };
  } catch (e) {
    clearTimeout(t);
    return {
      url, status: 'FAIL', reason: `打开失败：${String(e.message || e)}`,
      checkedAt: new Date().toISOString().slice(0, 10),
      compliance: rules.complianceCheck(url)
    };
  }
}

/* ---------------------------------------------------------------
 * 本机 last30days 引擎（真实 spawn Python）
 * 雷达层：不带领域词，不查 X，约 13s 稳定
 * 轮换层：带领域词，EXCLUDE_SOURCES=x 绕开 X，--auto-resolve
 *
 * 引擎是可选增强：未配置时返回结构化指引，而不是 spawn 一个不存在的
 * 路径（那只会得到 ENOENT，对使用者毫无信息量）。
 * ------------------------------------------------------------- */
function runEngine(cmdOpts, timeoutMs) {
  const cfg = config.get();
  // 三层合并：规则默认（占位）→ 配置文件解析结果 → 调用方显式覆盖
  const env = Object.assign({}, rules.ENV, config.publicEnv(), cmdOpts.env || {});
  const built = rules.buildCommand(Object.assign({}, cmdOpts, { env }));
  const primary = built.commands[0];
  if (!primary) return Promise.resolve({ ok: false, error: '未生成命令' });

  // 前置探测：脚本是否真实存在（占位符 / 相对路径都按规则解析后判断）
  const rawScript = String(env.engine || '');
  const hasPlaceholder = /<[^>]+>/.test(rawScript);
  const scriptAbs = rawScript && !hasPlaceholder
    ? (path.isAbsolute(rawScript) ? rawScript : path.resolve(cfg.engine.root || cfg.root, rawScript))
    : '';
  const scriptOk = !!scriptAbs && fs.existsSync(scriptAbs);
  const pyRaw = String(cmdOpts.python || env.python || '');
  const pyOk = !!pyRaw && !/<[^>]+>/.test(pyRaw);

  if (!scriptOk || !pyOk) {
    const why = !scriptOk
      ? (hasPlaceholder || !rawScript
        ? '未配置 last30days 引擎（LAST30DAYS_ROOT / LAST30DAYS_ENGINE 为空）'
        : `找不到引擎脚本：${scriptAbs}`)
      : `未找到可用的 Python：${pyRaw}`;
    return Promise.resolve({
      ok: false,
      reason: 'engine_not_configured',
      configured: false,
      error: why,
      issues: cfg.issues,
      hints: cfg.hints,
      hint: '把 .env.example 复制为 .env，填好 LAST30DAYS_ROOT 与 PYTHON_BIN，然后重启服务。核心功能（浏览 / 采集 / 核验 / 去重 / 合规）不依赖引擎。',
      command: primary.command,
      commands: built.commands.map(c => c.command),
      stdout: '', stderr: '', rawLength: 0,
      finishedAt: new Date().toISOString()
    });
  }

  return new Promise(resolve => {
    // 直接用 Python + 脚本绝对路径，避免 shell 解析中文路径 / cd 链
    const args = [];
    const cmd = primary.command;
    // 从命令里抽出脚本参数
    const scriptIdx = cmd.indexOf(env.engine);
    const tail = scriptIdx >= 0 ? cmd.slice(scriptIdx + env.engine.length) : '';
    const tokens = tail.match(/"[^"]*"|'[^']*'|\S+/g) || [];
    // 必须剥掉 token 内的全部引号：`--save-dir="E:/..."` 这种整体被 \S+ 命中，
    // 只清理首尾引号是清不到中间那对的；带引号的值会让 Windows 收到非法路径（WinError 123）。
    tokens.forEach(tok => args.push(tok.replace(/["']/g, '')));

    const childEnv = Object.assign({}, process.env);
    if (built.excludeSourcesApplied) childEnv.EXCLUDE_SOURCES = cmdOpts.excludeSources || env.excludeSources;
    if (cmdOpts.env && cmdOpts.env.LAST30DAYS_PYTHON) childEnv.LAST30DAYS_PYTHON = cmdOpts.env.LAST30DAYS_PYTHON;

    // 输出目录必须先存在，否则引擎自己 mkdir 失败会污染错误信息
    try { fs.mkdirSync(env.saveDir, { recursive: true }); } catch (e) { /* 交给引擎报错 */ }

    const child = spawn(pyRaw, [scriptAbs].concat(args), {
      cwd: cfg.engine.root || cfg.root, env: childEnv, windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let out = '', err = '';
    child.stdout.on('data', d => { out += d.toString('utf8'); if (out.length > 400000) out = out.slice(0, 400000); });
    child.stderr.on('data', d => { err += d.toString('utf8'); if (err.length > 100000) err = err.slice(0, 100000); });
    const timer = setTimeout(() => { child.kill('SIGKILL'); }, timeoutMs || 120000);
    child.on('error', e => {
      clearTimeout(timer);
      resolve({ ok: false, error: `无法启动 Python：${e.message}`, command: primary.command, stdout: '', stderr: String(e) });
    });
    child.on('close', code => {
      clearTimeout(timer);
      resolve({
        ok: code === 0,
        exitCode: code,
        command: primary.command,
        commands: built.commands.map(c => c.command),
        stdout: out,
        stderr: err,
        rawLength: out.length,
        degraded: code !== 0,
        error: code !== 0 ? `引擎退出码 ${code}${err ? '：' + err.slice(0, 300) : ''}` : null,
        finishedAt: new Date().toISOString()
      });
    });
  });
}

/* 从引擎 compact 输出解析热点条目。
 * 真实结构（v4.3.2 --emit=compact）：
 *   ## 1. NSA advises
 *   **Momentum:** New this week · velocity 4,358.21
 *   2 listing items on hackernews generated 3,877 native interactions. <摘要>
 *   **Evidence:** Hacker News: comments 1,336, points 2,541
 *   **Research next:** `/last30days "NSA advises"`
 * 按 `## ` 分块解析，避免把 **Momentum:** 这类元数据行误当成话题标题。
 */
function parseRadarOutput(stdout) {
  const items = [];
  if (!stdout) return items;
  const text = String(stdout).replace(/\r\n/g, '\n');
  const blocks = text.split(/\n##\s+/).slice(1);
  for (const raw of blocks) {
    const b = String(raw || '').trim();
    if (!b) continue;
    const firstLine = b.split('\n')[0];
    const headM = firstLine.match(/^\d+\.\s*(.+)$/);
    if (!headM) continue;
    const title = headM[1].trim();
    if (!title) continue;
    const momentM = b.match(/\*\*Momentum:\*\*\s*([^\n·]+?)(?:\s*·\s*velocity\s*([\d,.]+))?(?:\n|$)/i);
    const evM = b.match(/\*\*Evidence:\*\*\s*([^\n]+)/i);
    const nextM = b.match(/\*\*Research next:\*\*\s*`?([^`\n]+)`?/i);
    const sumM = b.match(/^(\d+\s+listing items?[^\n]*)$/im) || b.match(/(\d+\s+listing items?[^\n]*)/i);
    const ev = evM ? evM[1].trim() : '';
    items.push({
      title,
      raw: b,
      momentum: momentM ? (/new/i.test(momentM[1]) ? 'New this week' : /building/i.test(momentM[1]) ? 'Building' : momentM[1].trim()) : '',
      momentumRaw: momentM ? momentM[1].trim() : '',
      velocity: momentM && momentM[2] ? momentM[2] : '',
      evidence: ev,
      points: ((ev.match(/points?\s*:?\s*([\d,]+)/i) || [])[1] || '').replace(/,+$/, ''),
      comments: ((ev.match(/comments?\s*:?\s*([\d,]+)/i) || [])[1] || '').replace(/,+$/, ''),
      summary: sumM ? String(sumM[1] || sumM[0] || '').trim() : '',
      followup: nextM ? nextM[1].trim() : ''
    });
  }
  return items.slice(0, 20);
}

module.exports = {
  fetchTrending, fetchAgentCases, verifyUrl, runEngine, parseRadarOutput, timeoutFetch, strip
};
