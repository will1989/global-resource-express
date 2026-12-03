#!/usr/bin/env node
/* 全球资源速递 · 静态数据采集（方案 A）
 *
 * 用途：GitHub Actions 定时跑，把实时榜单落成 data/live.json 提交回仓库，
 *       Pages 因此也能展示「真榜」而不只是历史快照。
 *
 *   npm run collect                 采集三榜 + 案例库
 *   npm run collect:trending        只采三榜
 *   node tools/collect-static.js --only=agent-cases
 *   node tools/collect-static.js --dry-run   只打印不写文件
 *
 * 降级策略（关键）：某一项本次抓取失败时，**沿用上一次成功的数据**并标记
 * carriedOver，而不是用空数据覆盖。宁可数据旧一点，也不能让线上变空白。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const collectors = require('../lib/collectors');
const config = require('../lib/config');

const CFG = config.get();
const OUT_FILE = path.join(CFG.root, 'data', 'live.json');
const LOCK_FILE = OUT_FILE + '.lock';
const PERIODS = ['daily', 'weekly', 'monthly'];
const PERIOD_NAME = { daily: '日榜', weekly: '周榜', monthly: '月榜' };

const ARGS = process.argv.slice(2);
const DRY_RUN = ARGS.includes('--dry-run');
const FORCE = ARGS.includes('--force');
const ONLY = (ARGS.find(a => a.startsWith('--only=')) || '').split('=')[1] || 'all';

/* 这些字段每次采集必然不同（时间戳 / 耗时 / Node 版本），
 * 它们一变就写文件的话，每天 2 次定时任务会产生 2 个只差时间戳的提交，
 * 把提交历史刷成一堆噪音。所以比较「实质内容」时先把它们扒掉。
 * 注意 snapshot：采集器把 fetch 时刻写在这里（pick() 又拿它当 fetchedAt），
 * 它也是时间戳而非内容，一并排除。 */
const VOLATILE_KEYS = ['generatedAt', 'fetchedAt', 'lastAttemptAt', 'snapshot', 'tookMs', 'node'];

function prune(value) {
  if (Array.isArray(value)) return value.map(prune);
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value).sort()) {
      if (VOLATILE_KEYS.includes(k)) continue;
      out[k] = prune(value[k]);
    }
    return out;
  }
  return value;
}

/* 实质内容指纹：忽略易变字段后的稳定序列化 */
function fingerprint(data) {
  if (!data) return null;
  try {
    return JSON.stringify(prune(data));
  } catch (e) {
    return null;
  }
}

const ICON = { ok: '✓', warn: '!', fail: '✗', info: '·' };

function nowIso() { return new Date().toISOString(); }

function readPrev() {
  if (!fs.existsSync(OUT_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
  } catch (e) {
    console.warn(`  ${ICON.warn} 现有 live.json 解析失败，将重新生成：${e.message}`);
    return null;
  }
}

function humanAge(iso) {
  if (!iso) return '未知时间';
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return '未知时间';
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} 小时前`;
  return `${Math.floor(h / 24)} 天前`;
}

/* 择优：新数据 > 上次成功数据 > 空 */
function pick(fresh, prev, name) {
  const freshOk = !!(fresh && fresh.ok && Array.isArray(fresh.items) && fresh.items.length);

  if (freshOk) {
    return {
      ...fresh,
      fetchedAt: fresh.snapshot || nowIso(),
      carriedOver: false,
      error: null
    };
  }

  if (prev && Array.isArray(prev.items) && prev.items.length) {
    return {
      ...prev,
      ok: true,
      carriedOver: true,
      carriedReason: (fresh && fresh.error) || '本次采集失败',
      lastAttemptAt: nowIso()
    };
  }

  return {
    ok: false,
    items: [],
    count: 0,
    carriedOver: false,
    lastAttemptAt: nowIso(),
    error: (fresh && fresh.error) || '无可用数据'
  };
}

async function main() {
  const started = Date.now();
  const prev = readPrev();

  console.log('');
  console.log('  全球资源速递 · 静态数据采集');
  console.log('  ' + '─'.repeat(56));
  console.log(`  ${ICON.info} 模式 ${DRY_RUN ? '试运行（不写文件）' : '正常'} · 范围 ${ONLY}`);
  console.log(`  ${ICON.info} 输出 ${OUT_FILE}`);
  if (prev && prev.generatedAt) {
    console.log(`  ${ICON.info} 现有数据生成于 ${prev.generatedAt.slice(0, 16).replace('T', ' ')}（${humanAge(prev.generatedAt)}）`);
  }
  console.log('');

  const out = {
    schema: 1,
    generatedAt: nowIso(),
    generatedBy: 'tools/collect-static.js',
    trigger: process.env.GITHUB_ACTIONS ? 'github-actions' : 'local',
    node: process.version,
    trending: {},
    agentCases: null,
    summary: {}
  };

  let freshCalls = 0;
  let carried = 0;

  /* ---- GitHub 三榜 ---- */
  if (ONLY === 'all' || ONLY === 'trending') {
    for (const p of PERIODS) {
      const fresh = await collectors.fetchTrending(p);
      const merged = pick(fresh, (prev && prev.trending && prev.trending[p]) || null, PERIOD_NAME[p]);
      out.trending[p] = merged;

      const tag = !merged.items.length
        ? `${ICON.fail} 不可用`
        : merged.carriedOver
          ? `${ICON.warn} 沿用 ${humanAge(merged.fetchedAt)}的数据`
          : `${ICON.ok} 新采集`;
      console.log(`  ${PERIOD_NAME[p].padEnd(4)} ${String(merged.items.length).padStart(3)} 条   ${tag}` +
        (merged.error && !merged.carriedOver ? `   ${merged.error}` : '') +
        (merged.carriedOver && merged.carriedReason ? `   （本次失败：${merged.carriedReason}）` : ''));

      if (merged.carriedOver) carried++;
      else if (merged.items.length) freshCalls++;
    }
  } else if (prev && prev.trending) {
    out.trending = prev.trending;
  }

  /* ---- Agent 案例库 ---- */
  if (ONLY === 'all' || ONLY === 'agent-cases') {
    const fresh = await collectors.fetchAgentCases();
    const merged = pick(fresh, (prev && prev.agentCases) || null, '案例库');
    if (fresh && fresh.dateHeaders) merged.dateHeaders = fresh.dateHeaders;
    out.agentCases = merged;

    const tag = !merged.items.length
      ? `${ICON.fail} 不可用`
      : merged.carriedOver
        ? `${ICON.warn} 沿用 ${humanAge(merged.fetchedAt)}的数据`
        : `${ICON.ok} 新采集`;
    console.log(`  ${'案例库'.padEnd(4)} ${String(merged.items.length).padStart(3)} 条   ${tag}`);
    if (merged.carriedOver) carried++;
    else if (merged.items.length) freshCalls++;
  } else if (prev && prev.agentCases) {
    out.agentCases = prev.agentCases;
  }

  /* ---- 汇总 ---- */
  const periodsOk = PERIODS.filter(p => out.trending[p] && out.trending[p].ok).length;
  out.summary = {
    periodsOk,
    periodsTotal: PERIODS.length,
    agentCases: out.agentCases ? out.agentCases.count || (out.agentCases.items || []).length : 0,
    fresh: freshCalls,
    carriedOver: carried,
    degraded: carried > 0 || periodsOk < PERIODS.length,
    tookMs: Date.now() - started
  };

  console.log('');
  console.log('  ' + '─'.repeat(56));
  console.log(`  三榜 ${periodsOk}/${PERIODS.length} 可用 · 案例 ${out.summary.agentCases} 条 · 新采集 ${freshCalls} 项 · 沿用 ${carried} 项 · 耗时 ${out.summary.tookMs}ms`);

  const anythingUsable = periodsOk > 0 || out.summary.agentCases > 0;

  if (DRY_RUN) {
    console.log(`  ${ICON.info} 试运行结束，未写入文件`);
    console.log('');
    return anythingUsable ? 0 : 1;
  }

  if (!anythingUsable) {
    console.log(`  ${ICON.fail} 全部数据源不可用且无历史数据，保留原文件不动`);
    console.log('');
    return 1;
  }

  /* 去抖：实质内容（榜单条目、增星、案例、是否沿用）没变就不写文件。
   * 好处是定时任务只在真有新数据时产生提交，提交历史保持可读；
   * 代价是这种情况下列表时间戳不刷新——但那个时间本来就是「数据何时采集到」，
   * 数据没变时继续显示旧时间反而更准确。需要强制刷新用 --force。 */
  const prevFp = fingerprint(prev);
  const nextFp = fingerprint(out);
  const changed = prevFp !== nextFp;

  if (!changed && !FORCE) {
    console.log(`  ${ICON.info} 内容与上次一致，跳过写入（不产生提交）`);
    console.log(`  ${ICON.info} 上次生成于 ${(prev.generatedAt || '').slice(0, 16).replace('T', ' ')}（${humanAge(prev.generatedAt)}）`);
    console.log(`  ${ICON.info} 如需强制刷新时间戳：node tools/collect-static.js --force`);
    console.log('');
    return 0;
  }

  /* 原子写：先写 .tmp 再 rename，避免 Actions 中途被杀留下半个 JSON */
  const tmp = OUT_FILE + '.tmp';
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(out, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, OUT_FILE);

  const kb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  console.log(`  ${ICON.ok} 已写入 ${path.relative(CFG.root, OUT_FILE)}（${kb} KB）`);
  if (prevFp === null) {
    console.log(`  ${ICON.info} 首次生成，已建立内容基线`);
  }
  if (out.summary.degraded) {
    console.log(`  ${ICON.warn} 部分数据为沿用上次结果，界面会自动标注数据时间`);
  }
  console.log('');
  return 0;
}

main()
  .then(code => { process.exitCode = code; })
  .catch(e => {
    console.error(`\n  ${ICON.fail} 采集脚本异常：${(e && e.stack) || e}\n`);
    process.exitCode = 1;
  });
