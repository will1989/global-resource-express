#!/usr/bin/env node
/* 同步内置 last30days 副本
 *
 *   node tools/sync-vendor.js --from "D:/path/to/OpenSkills/skills/last30days"
 *   node tools/sync-vendor.js --check
 *
 * 用途：上游升级后把新版拷进 vendor/，同时保证 LICENSE 一定在、
 * 缓存与本机配置一定不带进来。零依赖，使用 Node 内置 fs.cpSync。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TARGET = path.join(ROOT, 'vendor', 'last30days');
const ARGS = process.argv.slice(2);
const CHECK_ONLY = ARGS.includes('--check');
const fromArg = (ARGS.find(a => a.startsWith('--from=')) || '').split('=').slice(1).join('=')
  || ARGS[ARGS.indexOf('--from') + 1];

const IGNORE = new Set([
  '__pycache__', '.pytest_cache', '.mypy_cache', '.ruff_cache',
  '.git', '.DS_Store'
]);
const SKIP_EXT = new Set(['.pyc', '.pyo', '.env', '.db', '.sqlite', '.sqlite3']);

function versionOf(dir) {
  const f = path.join(dir, 'skill.json');
  if (!fs.existsSync(f)) return null;
  try {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    return { version: j.version, updated: j.updated, license: j.license, upstream: j.upstream };
  } catch (e) {
    return null;
  }
}

function populate(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (IGNORE.has(entry.name)) continue;
    if (entry.isFile() && (SKIP_EXT.has(path.extname(entry.name).toLowerCase()) || entry.name.endsWith('.env'))) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) populate(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

function countFiles(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) n += countFiles(path.join(dir, e.name));
    else if (e.isFile()) n++;
  }
  return n;
}

function main() {
  const cur = versionOf(TARGET);
  console.log('');
  console.log('  last30days 内置副本同步');
  console.log('  ' + '─'.repeat(52));
  console.log(`  目标    ${TARGET}`);
  console.log(`  当前    v${cur ? cur.version : '?'} · ${cur ? cur.updated : '无'} · ${cur ? countFiles(TARGET) + ' 文件' : '未安装'}`);

  if (CHECK_ONLY) {
    if (!fromArg) { console.log('  --check 需要配 --from 或设置 LAST30DAYS_ROOT'); return 1; }
    const src = versionOf(fromArg);
    console.log(`  来源    v${src ? src.version : '?'} · ${src ? src.updated : '读取失败'}`);
    console.log(`  结论    ${src && cur && src.version === cur.version ? '版本一致，无需同步' : '版本不同，可执行同步'}`);
    console.log('');
    return 0;
  }

  if (!fromArg) {
    console.log('  ✗ 请指定来源，例如：');
    console.log('    node tools/sync-vendor.js --from "D:/OpenSkills/skills/last30days"');
    console.log('');
    return 1;
  }
  if (!fs.existsSync(path.join(fromArg, 'scripts', 'last30days.py'))) {
    console.log(`  ✗ 来源不是有效的 last30days 技能目录：${fromArg}`);
    return 1;
  }

  const src = versionOf(fromArg);
  console.log(`  来源    ${fromArg}`);
  console.log(`          v${src ? src.version : '?'} · ${src ? src.updated : '?'}`);

  // 打包说明属于仓库、不属于上游副本，先读进内存，删除副本后再写回去
  const notesPath = path.join(ROOT, 'vendor', 'README.md');
  const notes = fs.existsSync(notesPath) ? fs.readFileSync(notesPath, 'utf8') : '';

  // 先清空目标（vendor/last30days 是纯副本目录，不含用户数据），再整棵复制
  fs.rmSync(TARGET, { recursive: true, force: true });
  populate(fromArg, TARGET);

  // LICENSE 是 MIT 的硬性要求，缺失就中止而不是静默交付一个不合规的包
  if (!fs.existsSync(path.join(TARGET, 'LICENSE'))) {
    console.log('  ✗ 来源缺少 LICENSE，无法合规分发');
    return 1;
  }
  if (notes) fs.writeFileSync(path.join(TARGET, 'VENDOR-README.md'), notes, 'utf8');

  const after = versionOf(TARGET);
  console.log(`  ✓ 完成    v${after ? after.version : '?'} · ${countFiles(TARGET)} 文件 · LICENSE 已保留`);
  console.log('');
  return 0;
}

process.exitCode = main();
