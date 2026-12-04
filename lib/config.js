/* 全球资源速递 · 配置解析（零依赖）
 *
 * 目标：**代码里不出现任何本机绝对路径**。任何人 clone 下来，
 * 只需复制 .env.example 为 .env，填上自己的目录就能跑。
 *
 * 优先级（高 → 低）：
 *   1. 真实环境变量（PORT=8080 node server.js）
 *   2. 项目根目录的 .env（已被 .gitignore 忽略）
 *   3. 内置默认值（引擎相关默认「未配置」，核心功能不依赖引擎）
 *
 * 引擎是**可选增强**：没配 last30days 也能浏览、筛选、核验、去重、
 * 合规检查、抓 GitHub 趋势榜与 agentusecases 案例库。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

/* 内置引擎：仓库自带一份 MIT 许可的 last30days v4.3.2（vendor/last30days）。
 * 有它，clone 下来不配任何东西也能跑雷达层 / 轮换层；有 .env 仍可覆盖到自己的
 * OpenSkills 副本（便于升级到新版本）。 */
const BUNDLED_SKILL = path.join(ROOT, 'vendor', 'last30days');
const BUNDLED_SCRIPT = path.join(BUNDLED_SKILL, 'scripts', 'last30days.py');

const KNOWN_KEYS = [
  'PORT', 'HOST',
  'LAST30DAYS_ROOT', 'LAST30DAYS_ENGINE', 'PYTHON_BIN',
  'SAVE_DIR', 'DATA_DIR', 'HTTP_TIMEOUT_MS'
];

/* ---------- .env 解析（支持 # 注释、引号、export 前缀） ---------- */
function parseDotEnv(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  let raw = '';
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (e) {
    return {};
  }
  for (const line of raw.split(/\r?\n/)) {
    let s = line.trim();
    if (!s || s.startsWith('#')) continue;
    if (s.startsWith('export ')) s = s.slice(7).trim();
    const eq = s.indexOf('=');
    if (eq <= 0) continue;
    const key = s.slice(0, eq).trim();
    let val = s.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length > 1) ||
      (val.startsWith("'") && val.endsWith("'") && val.length > 1)
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

/* ---------- 收集配置值并标记来源 ---------- */
function readRaw() {
  const dot = parseDotEnv(path.join(ROOT, '.env'));
  const values = {};
  const sources = {};
  for (const key of KNOWN_KEYS) {
    const shellVal = process.env[key];
    if (shellVal !== undefined && String(shellVal).trim() !== '') {
      values[key] = String(shellVal).trim();
      sources[key] = 'shell';
    } else if (dot[key] !== undefined && String(dot[key]).trim() !== '') {
      values[key] = String(dot[key]).trim();
      sources[key] = '.env';
    }
  }
  return { values, sources, dotEnvExists: fs.existsSync(path.join(ROOT, '.env')) };
}

/* ---------- 路径归一：相对路径按项目根解析，支持 ~ ---------- */
function resolvePath(p, base) {
  if (!p) return '';
  let s = String(p).trim();
  if (!s) return '';
  if (s === '~' || s.startsWith('~/') || s.startsWith('~\\')) {
    s = path.join(require('os').homedir(), s.slice(1));
  }
  return path.isAbsolute(s) ? path.normalize(s) : path.resolve(base || ROOT, s);
}

/* ---------- Python 探测 ---------- */
function probePython(preferred) {
  const candidates = preferred
    ? [preferred]
    : (process.platform === 'win32'
      ? ['python', 'py', 'python3']
      : ['python3', 'python']);

  for (const bin of candidates) {
    let r;
    try {
      r = spawnSync(bin, ['--version'], {
        encoding: 'utf8', timeout: 8000, windowsHide: true
      });
    } catch (e) {
      continue;
    }
    if (r && r.status === 0) {
      const text = ((r.stdout || '') + (r.stderr || '')).trim();
      const m = text.match(/Python\s+(\d+\.\d+(?:\.\d+)?)/i);
      return { ok: true, bin, version: m ? m[1] : (text.split(/\s+/).pop() || '') };
    }
  }
  return { ok: false, bin: candidates[0], version: '' };
}

function compareVersion(a, b) {
  const pa = String(a || '').split('.').map(Number);
  const pb = String(b || '').split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

/* ---------- 主解析 ---------- */
function resolve() {
  const raw = readRaw();
  const v = raw.values;
  const s = raw.sources;

  const dataDir = resolvePath(v.DATA_DIR) || path.join(ROOT, 'data');
  const saveDir = resolvePath(v.SAVE_DIR) || path.join(dataDir, 'last30days-out');

  /* 引擎脚本定位（优先级从高到低）：
   *   1. LAST30DAYS_ENGINE 显式脚本路径
   *   2. LAST30DAYS_ROOT 推导（指向含 skills/last30days 的 OpenSkills 仓库根）
   *   3. 仓库内置 vendor/last30days —— 让「clone 下来就能跑引擎」成立
   *   4. 都没有 → 未配置（浏览 / 采集 / 核验等核心功能仍然可用） */
  const explicitRoot = resolvePath(v.LAST30DAYS_ROOT);
  let script = resolvePath(v.LAST30DAYS_ENGINE);
  let engineSource = 'explicit';
  let workRoot = explicitRoot;

  if (!script && explicitRoot) {
    script = path.join(explicitRoot, 'skills', 'last30days', 'scripts', 'last30days.py');
  }
  const bundledExists = fs.existsSync(BUNDLED_SCRIPT);
  if ((!script || !fs.existsSync(script)) && bundledExists) {
    script = BUNDLED_SCRIPT;
    workRoot = BUNDLED_SKILL;
    engineSource = 'bundled';
  }
  if (!script) engineSource = 'none';
  const scriptExists = !!script && fs.existsSync(script);

  /* 引擎工作目录：显式根 > 内置 skill 根 > 由脚本路径回溯 */
  if (!workRoot && script) {
    const guess = path.resolve(path.dirname(script), '..', '..', '..');
    if (fs.existsSync(guess)) workRoot = guess;
  }

  const py = probePython(v.PYTHON_BIN ? resolvePath(v.PYTHON_BIN) : '');
  const pyVersionOk = py.ok && compareVersion(py.version, '3.12') >= 0;

  const issues = [];
  const hints = [];

  if (engineSource === 'none') {
    issues.push('未配置 last30days 引擎（LAST30DAYS_ROOT / LAST30DAYS_ENGINE 为空，且仓库内无 vendor 副本）');
    hints.push('仓库已内置 vendor/last30days；如需指向自己的 OpenSkills，复制 .env.example 为 .env 并填 LAST30DAYS_ROOT');
  } else if (!scriptExists) {
    issues.push(`引擎脚本不存在：${script}`);
    hints.push('检查 LAST30DAYS_ROOT / LAST30DAYS_ENGINE；或删除 .env 里的这两项以回退到仓库内置副本');
  }
  if (!py.ok) {
    issues.push(`未找到可用的 Python（已尝试：${v.PYTHON_BIN || 'python / py / python3'}）`);
    hints.push('安装 Python 3.12+，或用 PYTHON_BIN 指定解释器完整路径');
  } else if (!pyVersionOk) {
    issues.push(`Python 版本偏低：${py.version}（引擎按 3.12+ 验证）`);
    hints.push('升级到 Python 3.12+，或继续使用核心功能（采集 / 核验 / 规则引擎不依赖它）');
  }

  const engineReady = scriptExists && py.ok;

  return {
    root: ROOT,
    envFileExists: raw.dotEnvExists,
    sources: s,

    port: Number(v.PORT) || 3000,
    host: v.HOST || '0.0.0.0',

    dataDir,
    storeFile: path.join(dataDir, 'store.json'),
    seedFile: path.join(ROOT, 'data', 'digests.js'),
    saveDir,

    httpTimeoutMs: Number(v.HTTP_TIMEOUT_MS) || 20000,

    engine: {
      ready: engineReady,
      root: workRoot || '',
      script: script || '',
      scriptExists,
      source: engineSource,           // explicit | bundled | none
      bundledAvailable: bundledExists,
      python: py.bin,
      pythonOk: py.ok,
      pythonVersion: py.version,
      pythonVersionOk: pyVersionOk,
      // 未配置时用于界面展示的占位值，让命令示例仍可读
      placeholder: !scriptExists
    },
    issues,
    hints
  };
}

/* ---------- 缓存（探测 python 有进程开销，一次进程只算一次） ---------- */
let cache = null;

function get() {
  if (!cache) cache = resolve();
  return cache;
}

function refresh() {
  cache = resolve();
  return cache;
}

/* ---------- 下发给前端的 ENV（对应 lib/rules.js 的 ENV 结构） ---------- */
function publicEnv() {
  const c = get();
  const e = c.engine;
  const configured = e.scriptExists;
  return {
    repoRoot: configured ? (e.root || path.dirname(e.script)) : '<你的 OpenSkills 根目录>',
    engine: configured
      ? e.script
      : 'skills/last30days/scripts/last30days.py',
    python: e.pythonOk ? e.python : '<python 或 python 完整路径>',
    saveDir: c.saveDir,
    emit: 'compact',
    excludeSources: 'x',
    configured,
    engineReady: e.ready,
    source: e.source,                       // explicit | bundled | none
    bundledAvailable: e.bundledAvailable,
    notes: configured
      ? (e.source === 'bundled'
        ? ['使用仓库内置的 last30days v4.3.2（MIT），无需额外配置；在 .env 里设 LAST30DAYS_ROOT 可覆盖']
        : [])
      : ['引擎未配置：命令为示意骨架，配置 .env 后自动替换为真实路径']
  };
}

/* ---------- 人类可读的一行摘要 ---------- */
function summaryLine() {
  const c = get();
  const e = c.engine;
  if (e.ready) {
    const origin = e.source === 'bundled' ? '内置打包' : '外部配置';
    return `引擎就绪 · ${origin} · Python ${e.pythonVersion || '?'} (${e.python}) · ${e.script}`;
  }
  const why = c.issues.length ? c.issues[0] : '引擎未就绪';
  return `引擎未配置（不影响浏览 / 采集 / 核验）· ${why}`;
}

/* ---------- 配置模板（doctor 输出用） ---------- */
function templateForCurrentMachine() {
  const c = get();
  return [
    '# 由 npm run doctor -- --print-env 生成，仅供参考，请按实际路径修改',
    'PORT=3000',
    'HOST=0.0.0.0',
    'LAST30DAYS_ROOT=' + (c.engine.root || ''),
    'PYTHON_BIN=' + (c.engine.pythonOk ? c.engine.python : ''),
    'SAVE_DIR=' + c.saveDir
  ].join('\n');
}

module.exports = {
  ROOT,
  get,
  refresh,
  resolve,
  publicEnv,
  summaryLine,
  templateForCurrentMachine,
  parseDotEnv,
  probePython,
  compareVersion,
  resolvePath,
  KNOWN_KEYS
};
