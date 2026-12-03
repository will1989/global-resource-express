#!/usr/bin/env node
/* 全球资源速递 · 重置本地数据
 *
 *   npm run reset
 *
 * 把 data/store.json 备份成 store.backup-<时间戳>.json 后删除，
 * 下次启动会重新从 data/digests.js 的种子快照播种。
 * 不删除备份，误操作可以自己还原。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const config = require('../lib/config');

const CFG = config.get();

function stamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

if (!fs.existsSync(CFG.storeFile)) {
  console.log('');
  console.log('  没有找到 store.json，无需重置。');
  console.log('  下次启动会自动从 data/digests.js 播种。');
  console.log('');
  process.exit(0);
}

const size = (fs.statSync(CFG.storeFile).size / 1024).toFixed(0);
const backup = path.join(path.dirname(CFG.storeFile), `store.backup-${stamp()}.json`);

try {
  fs.copyFileSync(CFG.storeFile, backup);
  fs.unlinkSync(CFG.storeFile);
  console.log('');
  console.log('  已备份  ' + backup);
  console.log(`  已删除  ${CFG.storeFile}（${size} KB）`);
  console.log('  下次启动会重新播种：npm start');
  console.log('');
} catch (e) {
  console.error('重置失败：', e && e.message || e);
  process.exitCode = 1;
}
