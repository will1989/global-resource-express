#!/usr/bin/env node
/**
 * 全球资源速递 · SEO 后处理器
 *
 * 职责（幂等，可反复运行）：
 *   1. 扫描 digests/全球资源速递-YYYY-MM-DD.html
 *   2. 给每期日报 <head> 注入 OG / canonical / JSON-LD（Article + BreadcrumbList）
 *      以及 body 顶部的「返回索引 / 上一期 / 下一期」导航
 *   3. 生成 digests/index.html —— 可被搜索引擎索引的归档索引页
 *   4. 生成 sitemap.xml 与 robots.txt
 *
 * 设计取舍：
 *   - 用 <!-- GRE:SEO:BEGIN/END --> 标记包裹注入内容，重复运行先剥离再注入，绝不叠加
 *   - 只动 <head> 与 body 起始处，不改日报正文，build_data.py 的解析不受影响
 *   - 零依赖，Node 18+ 直接跑；日报组织在 digests/ 下，一期一个独立 URL
 *   - SITE_BASE 可通过环境变量覆盖（本地预览/自定义域名）
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIGESTS = path.join(ROOT, 'digests');
const SITE_BASE = (process.env.SITE_BASE || 'https://will1989.github.io/global-resource-express/').replace(/\/+$/, '') + '/';
const SITE_NAME = '全球资源速递 · Global Resource Express';
const BEGIN = '<!-- GRE:SEO:BEGIN -->';
const END = '<!-- GRE:SEO:END -->';
const FILE_RE = /^全球资源速递-(\d{4}-\d{2}-\d{2})\.html$/;

function stripMarked(html) {
  const re = new RegExp(BEGIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s\\S]*?' + END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\n?', 'g');
  return html.replace(re, '');
}

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function listDigests() {
  if (!fs.existsSync(DIGESTS)) return [];
  return fs.readdirSync(DIGESTS)
    .map(function (name) {
      const m = name.match(FILE_RE);
      return m ? { name: name, date: m[1] } : null;
    })
    .filter(Boolean)
    .sort(function (a, b) { return b.date.localeCompare(a.date); })
    .map(function (d, i, arr) {
      const fileName = encodeURIComponent(d.name);
      return {
        date: d.date,
        name: d.name,
        file: d.name,
        url: SITE_BASE + 'digests/' + fileName,
        older: arr[i + 1] || null,
        newer: arr[i - 1] || null
      };
    });
}

function digestDescription(html, date) {
  const m = html.match(/<p class="sub">([\s\S]*?)<\/p>/);
  let text = m ? m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
  if (!text) text = '每日领域动态雷达与 9 类可核验资源清单 · ' + date;
  return text.length > 190 ? text.slice(0, 188) + '…' : text;
}

function injectDigest(item) {
  const file = path.join(DIGESTS, item.file);
  const original = fs.readFileSync(file, 'utf8');
  let html = stripMarked(original);

  const title = '全球资源速递 · ' + item.date;
  const desc = digestDescription(html, item.date);
  const articleUrl = item.url;
  const author = { '@type': 'Person', name: 'Will', url: 'https://github.com/will1989' };
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: title,
        description: desc,
        datePublished: item.date,
        dateModified: item.date,
        author: author,
        publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_BASE },
        mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
        url: articleUrl,
        inLanguage: 'zh-CN'
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: SITE_BASE },
          { '@type': 'ListItem', position: 2, name: '日报归档', item: SITE_BASE + 'digests/' },
          { '@type': 'ListItem', position: 3, name: item.date, item: articleUrl }
        ]
      }
    ]
  };

  const links = [];
  links.push('<link rel="canonical" href="' + articleUrl + '">');
  links.push('<meta name="description" content="' + esc(desc) + '">');
  links.push('<meta property="og:type" content="article">');
  links.push('<meta property="og:site_name" content="' + esc(SITE_NAME) + '">');
  links.push('<meta property="og:title" content="' + esc(title) + '">');
  links.push('<meta property="og:description" content="' + esc(desc) + '">');
  links.push('<meta property="og:url" content="' + articleUrl + '">');
  links.push('<meta property="article:published_time" content="' + item.date + '">');
  links.push('<meta name="twitter:card" content="summary">');
  links.push('<meta name="twitter:title" content="' + esc(title) + '">');
  links.push('<meta name="twitter:description" content="' + esc(desc) + '">');
  if (item.older) {
    links.push('<link rel="prev" href="' + SITE_BASE + 'digests/' + encodeURIComponent(item.older.name) + '">');
  }
  if (item.newer) {
    links.push('<link rel="next" href="' + SITE_BASE + 'digests/' + encodeURIComponent(item.newer.name) + '">');
  }
  links.push('<script type="application/ld+json">' + JSON.stringify(jsonLd).replace(/</g, '\\u003c') + '</script>');

  // 正文顶部的归档导航（放在 <div class="wrap"> 之后，不影响 build_data.py 的 h2/table 解析）
  const navItems = ['<a href="' + SITE_BASE + 'digests/">全部期次</a>'];
  if (item.older) navItems.push('<a href="' + SITE_BASE + 'digests/' + encodeURIComponent(item.older.name) + '">← ' + item.older.date + '</a>');
  if (item.newer) navItems.push('<a href="' + SITE_BASE + 'digests/' + encodeURIComponent(item.newer.name) + '">' + item.newer.date + ' →</a>');
  navItems.push('<a href="' + SITE_BASE + '">站点首页</a>');
  const nav = '<div class="gre-archive-nav" style="font-size:12px;color:#6b7785;border-bottom:1px solid #e3e8ee;padding-bottom:10px;margin-bottom:18px;">' + navItems.join(' · ') + '</div>';

  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, BEGIN + '\n' + links.join('\n') + '\n' + END + '\n</head>');
  } else {
    html = BEGIN + '\n' + links.join('\n') + '\n' + END + '\n' + html;
  }
  if (/<div class="wrap">/.test(html)) {
    html = html.replace(/<div class="wrap">/, '<div class="wrap">\n' + BEGIN + '\n' + nav + '\n' + END);
  }

  if (html !== original) fs.writeFileSync(file, html, 'utf8');
  return html !== original;
}

function writeArchive(list) {
  const rows = list.map(function (d) {
    return '<li><a href="' + encodeURIComponent(d.name) + '">' + esc(d.date) + '</a> <span class="sub">· 全球资源速递 · 每日领域动态雷达 + 9 类可核验资源清单</span></li>';
  }).join('\n');
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: '全球资源速递 · 日报归档',
    description: '每日领域动态雷达与 9 类可核验资源清单的历史日报，一期一个独立页面。',
    url: SITE_BASE + 'digests/',
    numberOfItems: list.length,
    inLanguage: 'zh-CN'
  };
  const html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n'
    + '<title>日报归档 · ' + esc(SITE_NAME) + '</title>\n'
    + '<meta name="description" content="全球资源速递历史日报归档，共 ' + list.length + ' 期。每日领域动态雷达 + 9 类可核验资源清单，一期一个独立页面。">\n'
    + '<link rel="canonical" href="' + SITE_BASE + 'digests/">\n'
    + '<meta property="og:type" content="website"><meta property="og:title" content="日报归档 · ' + esc(SITE_NAME) + '">\n'
    + '<meta property="og:description" content="每日领域动态雷达 + 9 类可核验资源清单的历史日报归档">\n'
    + '<meta property="og:url" content="' + SITE_BASE + 'digests/">\n'
    + '<script type="application/ld+json">' + JSON.stringify(jsonLd).replace(/</g, '\\u003c') + '</script>\n'
    + '<style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif;color:#1f2933;background:#f7f9fb;line-height:1.7;margin:0;padding:28px 20px;}'
    + '.wrap{max-width:780px;margin:0 auto;background:#fff;border:1px solid #e3e8ee;border-radius:12px;padding:30px 34px;}'
    + 'h1{font-size:25px;color:#12263a;margin:0 0 8px;}li{margin:9px 0;font-size:15px;}a{color:#1d6fe0;text-decoration:none;}a:hover{text-decoration:underline;}'
    + '.sub{color:#6b7785;font-size:12px;}.foot{margin-top:26px;border-top:1px solid #e3e8ee;padding-top:12px;font-size:12px;color:#8a94a0;}</style></head><body><div class="wrap">\n'
    + '<h1>日报归档</h1><p class="sub">共 ' + list.length + ' 期 · 每日领域动态雷达 + 9 类可核验资源清单</p>\n'
    + '<ul>' + rows + '</ul>\n'
    + '<div class="foot"><a href="' + SITE_BASE + '">← 返回站点首页</a></div></div></body></html>\n';
  fs.writeFileSync(path.join(DIGESTS, 'index.html'), html, 'utf8');
}

function writeSitemap(list) {
  const urls = [];
  urls.push({ loc: SITE_BASE, priority: '1.0', freq: 'daily' });
  urls.push({ loc: SITE_BASE + 'digests/', priority: '0.9', freq: 'daily' });
  list.forEach(function (d) {
    urls.push({ loc: d.url, lastmod: d.date, priority: '0.8', freq: 'weekly' });
  });
  const body = urls.map(function (u) {
    return '  <url>\n    <loc>' + esc(u.loc) + '</loc>\n'
      + (u.lastmod ? '    <lastmod>' + u.lastmod + '</lastmod>\n' : '')
      + '    <changefreq>' + u.freq + '</changefreq>\n    <priority>' + u.priority + '</priority>\n  </url>';
  }).join('\n');
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + body + '\n</urlset>\n', 'utf8');
  fs.writeFileSync(path.join(ROOT, 'robots.txt'),
    '# 全球资源速递 · 允许全部抓取，方便搜索引擎收录每日归档\nUser-agent: *\nAllow: /\n\nSitemap: ' + SITE_BASE + 'sitemap.xml\n', 'utf8');
}

function main() {
  const list = listDigests();
  let changed = 0;
  list.forEach(function (d) { if (injectDigest(d)) changed++; });
  writeArchive(list);
  writeSitemap(list);
  console.log('[seo] digests: ' + list.length + ' | rewritten: ' + changed + ' (0 = 已是最新)');
  console.log('[seo] generated: digests/index.html, sitemap.xml, robots.txt');
  if (list.length) console.log('[seo] latest: ' + list[0].date + ' | ' + list[0].url);
}

main();
