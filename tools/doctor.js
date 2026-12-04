#!/usr/bin/env node
/* 全球资源速递 · 环境自检
 *
 *   npm run doctor              检查本地是否具备运行条件
 *   npm run doctor -- --json    机器可读输出
 *   npm run doctor -- --print-env  生成一份贴合当前机器的 .env 草稿
 *
 * 设计原则：只诊断、不修改。除 --print-env 外不写任何文件。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const net = require('net');
const os = require('os');
const config = require('../lib/config');

const ROOT = config.ROOT;
const CFG = config.get();
const ARGS = process.argv.slice(2);
const AS_JSON = ARGS.includes('--json');
const PRINT_ENV = ARGS.includes('--print-env');

const rows = [];
const G = { add(group, level, label, detail) { rows.push({ group, level, label, detail: detail || '' }); } };

const OK = 'ok', WARN = 'warn', FAIL = 'fail', INFO = 'info';
const ICON = { ok: '✓', warn: '!', fail: '✗', info: '·' };

/* ---------- 1. 运行环境 ---------- */
function checkRuntime() {
  const nodeVer = process.versions.node;
  const need = '18.0.0';
  const cmp = config.compareVersion(nodeVer, need);
  G.add('运行环境', cmp >= 0 ? OK : FAIL,
    `Node ${nodeVer}`,
    cmp >= 0 ? `满足要求（≥ ${need}）` : `版本过低，需要 ≥ ${need}。全局 fetch 依赖 Node 18+`);
  G.add('运行环境', INFO, `${process.platform} ${process.arch}`, `主目录 ${os.homedir()}`);
  G.add('运行环境', OK, '零依赖', '无需 npm install，没有 node_modules');
}

/* ---------- 2. 数据文件 ---------- */
function checkData() {
  const seed = CFG.seedFile;
  if (fs.existsSync(seed)) {
    const kb = (fs.statSync(seed).size / 1024).toFixed(0);
    G.add('数据文件', OK, '种子快照 data/digests.js', `${kb} KB，首次启动用它播种，站点不会空白`);
  } else {
    G.add('数据文件', WARN, '缺少 data/digests.js', '仍可运行，但首次启动会是空站点');
  }

  if (fs.existsSync(CFG.storeFile)) {
    const kb = (fs.statSync(CFG.storeFile).size / 1024).toFixed(0);
    let summary = `${kb} KB`;
    try {
      const d = JSON.parse(fs.readFileSync(CFG.storeFile, 'utf8'));
      const issues = (d.issues || []).length;
      const res = (d.issues || []).reduce((n, i) => n + (i.resources || []).length, 0);
      summary += ` · ${issues} 期 / ${res} 条资源 · schema v${(d.meta && d.meta.version) || 1}`;
    } catch (e) {
      summary += ' · 解析失败，下次启动会备份并重新播种';
    }
    G.add('数据文件', OK, CFG.storeFile.replace(ROOT + path.sep, ''), summary);
  } else {
    G.add('数据文件', INFO, '暂无 store.json', '首次启动自动从种子快照播种');
  }

  // 写权限
  try {
    fs.mkdirSync(CFG.dataDir, { recursive: true });
    const probe = path.join(CFG.dataDir, '.write-probe-' + Date.now());
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    G.add('数据文件', OK, '数据目录可写', CFG.dataDir);
  } catch (e) {
    G.add('数据文件', FAIL, '数据目录不可写', `${CFG.dataDir} → ${e.message}`);
  }
}

/* ---------- 3. 配置 ---------- */
function checkConfig() {
  if (CFG.envFileExists) {
    const used = Object.keys(CFG.sources).filter(k => CFG.sources[k] === '.env');
    G.add('配置', OK, '.env 已加载', used.length ? '来自 .env：' + used.join(', ') : '.env 存在但未设置有效项');
  } else {
    G.add('配置', INFO, '未找到 .env', '零配置即可运行：引擎使用仓库内置副本，其余使用默认值');
  }
  const fromShell = Object.keys(CFG.sources).filter(k => CFG.sources[k] === 'shell');
  if (fromShell.length) G.add('配置', INFO, '环境变量覆盖', fromShell.join(', '));
  G.add('配置', INFO, '监听地址', `${CFG.host}:${CFG.port}`);
}

/* ---------- 4. 引擎（可选） ---------- */
function checkEngine() {
  const e = CFG.engine;
  if (e.ready) {
    G.add('引擎', OK, 'last30days 可用', (e.source === 'bundled' ? '内置打包 · ' : '外部配置 · ') + e.script);
    G.add('引擎', OK, 'Python', `${e.pythonVersion || '?'} · ${e.python}`);
  } else {
    for (const issue of CFG.issues) G.add('引擎', WARN, '未就绪', issue);
    G.add('引擎', INFO, '影响范围', '只影响「雷达层 / 轮换层深度研究」；浏览、采集、核验、去重、合规检查均不依赖它');
    for (const hint of CFG.hints) G.add('引擎', INFO, '怎么启用', hint);
  }
}

/* ---------- 5. 端口 ---------- */
function checkPort(port, host) {
  return new Promise(resolve => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', err => resolve({ ok: false, code: err.code }));
    srv.once('listening', () => srv.close(() => resolve({ ok: true })));
    try {
      srv.listen(port, host === '0.0.0.0' ? '0.0.0.0' : host);
    } catch (err) {
      resolve({ ok: false, code: err.code });
    }
  });
}

/* ---------- 6. 外网可达性 ---------- */
async function probe(url, ms) {
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GRE-doctor/1.0)', 'Accept': 'text/html,*/*' }
    });
    clearTimeout(timer);
    return { ok: r.ok, status: r.status, ms: Date.now() - t0 };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false, status: 0, ms: Date.now() - t0,
      error: err && err.name === 'AbortError' ? '超时' : String((err && err.message) || err).slice(0, 80)
    };
  }
}

async function checkNetwork() {
  const targets = [
    ['GitHub Trending 日榜', 'https://github.com/trending'],
    ['GitHub Trending 周榜', 'https://github.com/trending?since=weekly'],
    ['Agent 案例库 /new', 'https://agentusecases.ai/new']
  ];
  const outs = await Promise.all(targets.map(([, u]) => probe(u, 12000)));
  outs.forEach((o, i) => {
    const [name] = targets[i];
    if (o.ok) G.add('网络', OK, name, `HTTP ${o.status} · ${o.ms}ms`);
    else G.add('网络', WARN, name, `${o.error || 'HTTP ' + o.status} · ${o.ms}ms —— 采集会自动降级到本地快照，界面会标注`);
  });
}

/* ---------- 输出 ---------- */
function render() {
  if (AS_JSON) {
    console.log(JSON.stringify({ ok: !rows.some(r => r.level === FAIL), rows, config: {
      port: CFG.port, host: CFG.host, dataDir: CFG.dataDir, saveDir: CFG.saveDir,
      engineReady: CFG.engine.ready
    } }, null, 2));
    return;
  }

  console.log('');
  console.log('  全球资源速递 · 环境自检');
  console.log('  ' + '─'.repeat(58));

  let lastGroup = '';
  for (const r of rows) {
    if (r.group !== lastGroup) {
      console.log('');
      console.log(`  [${r.group}]`);
      lastGroup = r.group;
    }
    const icon = ICON[r.level];
    const label = r.label.length > 22 ? r.label.slice(0, 21) + '…' : r.label.padEnd(22, ' ');
    console.log(`   ${icon} ${label} ${r.detail}`);
  }

  const fails = rows.filter(r => r.level === FAIL);
  const warns = rows.filter(r => r.level === WARN);
  console.log('');
  console.log('  ' + '─'.repeat(58));
  if (fails.length) {
    console.log(`  结论：有 ${fails.length} 项必须解决才能运行`);
    fails.forEach(f => console.log(`     · ${f.label}：${f.detail}`));
  } else {
    console.log('  结论：可以运行 →  npm start');
    console.log(`    然后打开 http://localhost:${CFG.port}`);
    if (warns.length) console.log(`    另有 ${warns.length} 项提醒，不影响核心功能`);
  }
  console.log('');
}

/* ---------- 主流程 ---------- */
(async function main() {
  if (PRINT_ENV) {
    console.log(config.templateForCurrentMachine());
    return;
  }

  checkRuntime();
  checkData();
  checkConfig();
  checkEngine();

  const portFree = await checkPort(CFG.port, CFG.host);
  if (portFree.ok) {
    G.add('端口', OK, `端口 ${CFG.port} 可用`, '');
  } else if (portFree.code === 'EADDRINUSE') {
    G.add('端口', WARN, `端口 ${CFG.port} 已被占用`, `换个端口：node server.js --port ${CFG.port + 1}`);
  } else {
    G.add('端口', WARN, `端口 ${CFG.port} 检测未通过`, portFree.code || '');
  }

  G.add('网络', INFO, '开始探测三个数据源…', '');
  await checkNetwork();

  render();
  if (!AS_JSON && rows.some(r => r.level === FAIL)) process.exitCode = 1;
})().catch(e => {
  console.error('自检脚本自身出错：', e && e.stack || e);
  process.exitCode = 1;
});
