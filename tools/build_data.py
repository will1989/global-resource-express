#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
全球资源速递 · 数据构建脚本

把 digests/全球资源速递-YYYY-MM-DD.html（每日归档的 HTML 日报）解析为
站点可直接消费的静态数据 data/digests.js（window.GRE_DATA）。

设计取舍：
- 输出 .js 而非 .json，用 <script src> 同步加载，避免 file:// 下的 fetch CORS 问题，
  本地双击 index.html 也能完整渲染；站点本身零构建、零依赖、零后端。
- 解析基于本仓库自己生成的日报 HTML，结构规整，故用正则而非引入第三方解析器。

用法：
    python tools/build_data.py
新增一期：把新的 全球资源速递-YYYY-MM-DD.html 放进 digests/，重跑本脚本即可。
"""
import html as html_lib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIGESTS = ROOT / "digests"
OUTPUT = ROOT / "data" / "digests.js"

CATEGORY_KEYS = [
    "telegram", "discord", "reddit", "github", "github_trending",
    "academic", "media", "operators", "agent_cases",
]
CATEGORY_ICONS = ["✈", "◈", "◎", "⌘", "↗", "▤", "▣", "⌕", "✳"]
CATEGORY_LABELS = [
    "Telegram 社群", "Discord 圈子", "Reddit 经验", "GitHub 学习仓",
    "GitHub 趋势榜", "论文与课程", "电子书与影视", "搜索指令", "AI 智能体真实案例库",
]
CATEGORY_TAGS = [
    "频道发现", "官方社区", "社区经验", "学习型仓库", "日 / 周 / 月榜",
    "开放获取", "公版与查询", "检索语法", "真实案例",
]

WS = re.compile(r"[ \t\r\f\v]+")


def clean(fragment: str) -> str:
    """把 HTML 片段转成干净纯文本（保留换行语义）。"""
    if fragment is None:
        return ""
    s = re.sub(r"<br\s*/?>", "\n", fragment, flags=re.I)
    s = re.sub(r"</(p|li|tr|div|h[1-6])>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    s = html_lib.unescape(s)
    lines = [WS.sub(" ", ln).strip() for ln in s.split("\n")]
    return "\n".join([ln for ln in lines if ln]).strip()


def one_line(fragment: str) -> str:
    return WS.sub(" ", clean(fragment).replace("\n", " ")).strip()


def find_first_href(fragment: str) -> str:
    m = re.search(r'<a\s+[^>]*href="([^"]+)"', fragment or "", flags=re.I)
    return html_lib.unescape(m.group(1)) if m else ""


def split_rows(table_html: str):
    rows = []
    for tr in re.findall(r"<tr>(.*?)</tr>", table_html, flags=re.S | re.I):
        cells = re.findall(r"<td[^>]*>(.*?)</td>", tr, flags=re.S | re.I)
        if cells:
            rows.append(cells)
    return rows


def all_tables(section: str):
    return re.findall(r"<table>(.*?)</table>", section, flags=re.S | re.I)


def sections_by_h2(doc: str):
    """按 <h2> 切成 {标题: 内容} 的有序列表。"""
    parts = re.split(r"<h2>(.*?)</h2>", doc, flags=re.S | re.I)
    out = []
    for i in range(1, len(parts), 2):
        out.append((one_line(parts[i]), parts[i + 1] if i + 1 < len(parts) else ""))
    return out


def parse_highlights(doc: str):
    m = re.search(r'<div class="box"><b>今日最值得先看的 3 条</b>(.*?)</div>', doc, flags=re.S | re.I)
    if not m:
        return []
    out = []
    for li in re.findall(r"<li>(.*?)</li>", m.group(1), flags=re.S | re.I):
        b = re.search(r"<b>(.*?)</b>", li, flags=re.S | re.I)
        title = one_line(b.group(1)) if b else ""
        rest = re.sub(r"<b>.*?</b>", "", li, count=1, flags=re.S | re.I)
        out.append({"title": title, "desc": one_line(rest).lstrip(" -—–:： ")})
    return out


def parse_overview(rows):
    out = []
    for c in rows[1:] if rows and len(rows[0]) == 3 and "板块" in clean(rows[0][0]) else rows:
        if len(c) >= 3:
            out.append({"name": one_line(c[0]), "count": one_line(c[1]), "summary": one_line(c[2])})
    return out


def parse_evidence(text: str):
    """从『来源与互动数据』文本抽出结构化指标，其余保留原文。"""
    raw = one_line(text)
    points = re.search(r"points\s*([\d,]+)", raw)
    comments = re.search(r"comments\s*([\d,]+)", raw)
    velocity = re.search(r"velocity\s*([\d,.]+)", raw)
    interactions = re.search(r"([\d,]+)\s*native interactions", raw)
    momentum = ""
    for tag in ["New this week", "Building", "surfaced", "New this month"]:
        if tag.lower() in raw.lower():
            momentum = tag
            break
    surface = re.search(r"surfaced\s+(\d+(?:st|nd|rd|th)\s+time)", raw, flags=re.I)
    return {
        "raw": raw,
        "points": points.group(1) if points else "",
        "comments": comments.group(1) if comments else "",
        "velocity": velocity.group(1) if velocity else "",
        "interactions": interactions.group(1) if interactions else "",
        "momentum": momentum,
        "surfaced": surface.group(1) if surface else "",
    }


def parse_radar(rows):
    out = []
    for c in rows:
        if len(c) < 4 or "话题" in clean(c[0]) and "一句话" in clean(c[1]):
            continue
        ev = c[2].split("<br>", 1)
        out.append({
            "topic": one_line(c[0]),
            "desc": one_line(c[1]),
            "evidence": parse_evidence(ev[0]),
            "verifiedAt": one_line(ev[1]) if len(ev) > 1 else "",
            "followup": one_line(c[3]),
        })
    return out


def parse_deep(rows):
    out = []
    for c in rows:
        if len(c) < 4 or "话题 / 类型" in clean(c[0]):
            continue
        head = c[0].split("<br>", 1)
        ev = c[2].split("<br>", 1)
        out.append({
            "topic": one_line(head[0]),
            "type": one_line(head[1]) if len(head) > 1 else "",
            "desc": one_line(c[1]),
            "evidence": parse_evidence(ev[0]),
            "verifiedAt": one_line(ev[1]) if len(ev) > 1 else "",
            "downgrade": one_line(c[3]),
        })
    return out


def parse_prompts(section: str):
    out = []
    for m in re.finditer(r"<p><b>(提示词\s*[AB]\s*-\s*.*?)</b>(.*?)</p>\s*<pre>(.*?)</pre>",
                         section, flags=re.S | re.I):
        out.append({
            "title": one_line(m.group(1)),
            "source": one_line(m.group(2)).strip("（）() "),
            "body": clean(m.group(3)),
        })
    return out


def parse_categories(section: str):
    heads = re.findall(r"<h3>(\d+)\.\s*(.*?)</h3>", section, flags=re.S | re.I)
    tables = all_tables(section)
    approaches = re.findall(r'<p class="small">检索思路：(.*?)</p>', section, flags=re.S | re.I)
    out = []
    for idx, table in enumerate(tables):
        key = CATEGORY_KEYS[idx] if idx < len(CATEGORY_KEYS) else f"category_{idx + 1}"
        name = one_line(heads[idx][1]) if idx < len(heads) else CATEGORY_LABELS[idx]
        name = re.sub(r"（\d+\s*条）", "", name).strip()
        items = []
        for c in split_rows(table):
            if len(c) < 5 or not clean(c[0]).isdigit():
                continue
            status = "PASS"
            sm = re.search(r'<span class="tag[^"]*">(.*?)</span>', c[4], flags=re.S | re.I)
            if sm:
                status = one_line(sm.group(1)).upper()
            note = one_line(re.sub(r'<span class="tag[^"]*">.*?</span>', "", c[4], flags=re.S | re.I))
            items.append({
                "no": one_line(c[0]),
                "name": one_line(c[1]),
                "desc": one_line(c[2]),
                "url": find_first_href(c[3]),
                "status": status if status in ("PASS", "GATED", "FAIL") else "PASS",
                "note": note,
            })
        out.append({
            "key": key,
            "name": name,
            "label": CATEGORY_LABELS[idx] if idx < len(CATEGORY_LABELS) else name,
            "icon": CATEGORY_ICONS[idx] if idx < len(CATEGORY_ICONS) else "•",
            "tag": CATEGORY_TAGS[idx] if idx < len(CATEGORY_TAGS) else "",
            "approach": one_line(approaches[idx]) if idx < len(approaches) else "",
            "items": items,
        })
    return out


def parse_query_list(section: str):
    out = []
    for li in re.findall(r"<li>(.*?)</li>", section, flags=re.S | re.I):
        b = re.search(r"<b>(.*?)</b>", li, flags=re.S | re.I)
        key = one_line(b.group(1)) if b else ""
        body = re.sub(r"<b>.*?</b>", "", li, count=1, flags=re.S | re.I)
        # 保留内联 code / a 标签用于展示，仅做实体还原与去危险标签
        body = re.sub(r"</?p[^>]*>", "", body, flags=re.I)
        body = html_lib.unescape(body).strip().lstrip("：: ")
        out.append({"key": key, "html": body})
    return out


def parse_verification(section: str):
    out = []
    for li in re.findall(r"<li>(.*?)</li>", section, flags=re.S | re.I):
        b = re.search(r"<b>(.*?)</b>", li, flags=re.S | re.I)
        title = one_line(b.group(1)) if b else ""
        body = one_line(re.sub(r"<b>.*?</b>", "", li, count=1, flags=re.S | re.I)).lstrip("：: ")
        if title:
            out.append({"title": title, "body": body})
    return out


def parse_notices(section: str):
    """两个技能的强制提示原文，按 [xxx] 分组完整保留。"""
    out = []
    chunks = re.split(r"<p><b>(\[.*?\])</b></p>", section, flags=re.S | re.I)
    for i in range(1, len(chunks), 2):
        title = one_line(chunks[i])
        body = chunks[i + 1] if i + 1 < len(chunks) else ""
        lines = [one_line(li) for li in re.findall(r"<li>(.*?)</li>", body, flags=re.S | re.I)]
        lines = [ln for ln in lines if ln]
        if lines:
            out.append({"title": title, "lines": lines})
    return out


def parse_issue(path: Path):
    doc = path.read_text(encoding="utf-8")
    date_m = re.search(r"全球资源速递-(\d{4}-\d{2}-\d{2})\.html$", path.name)
    date = date_m.group(1) if date_m else path.stem
    h1 = re.search(r"<h1>(.*?)</h1>", doc, flags=re.S | re.I)
    sub = re.search(r'<p class="sub">(.*?)</p>', doc, flags=re.S | re.I)

    secs = sections_by_h2(doc)
    sec = {}
    for title, body in secs:
        sec[title] = body

    overview_rows = split_rows(all_tables(sec.get("今日速览", ""))[0]) if all_tables(sec.get("今日速览", "")) else []
    news = sec.get("【今日领域动态】", "")
    news_tables = all_tables(news)
    cats = parse_categories(sec.get("【分类清单】9 类资源", ""))
    queries = parse_query_list(sec.get("复用检索式", ""))
    verification = parse_verification(sec.get("核验与缺口", ""))
    notices = parse_notices(sec.get("强制提示", ""))

    badge = re.search(r'<p class="badge">(.*?)</p>', news, flags=re.S | re.I)
    command_note = re.search(r'<p class="small">(雷达层命令：.*?)</p>', news, flags=re.S | re.I)
    coverage = re.search(r'<p class="small">(引擎 Coverage notes.*?)</p>', news, flags=re.S | re.I)
    footer = re.search(r'<pre class="light">(.*?)</pre>', news, flags=re.S | re.I)
    prompt_intro = re.search(r'<p class="small">(下列两条提示词.*?)</p>', news, flags=re.S | re.I)

    radar = parse_radar(split_rows(news_tables[0])) if len(news_tables) > 0 else []
    deep = parse_deep(split_rows(news_tables[1])) if len(news_tables) > 1 else []
    prompts = parse_prompts(news)

    overview = parse_overview(overview_rows)
    total_items = sum(len(c["items"]) for c in cats)
    pass_count = sum(1 for c in cats for it in c["items"] if it["status"] == "PASS")
    gated_count = sum(1 for c in cats for it in c["items"] if it["status"] == "GATED")

    rotation = "learning"
    rm = re.search(r"轮换信息类型\s*<b>(\w+)</b>", sub.group(1) if sub else "", flags=re.I)
    if rm:
        rotation = rm.group(1)

    return {
        "date": date,
        "title": one_line(h1.group(1)) if h1 else f"全球资源速递 · {date}",
        "subtitle": one_line(sub.group(1)) if sub else "",
        "rotation": rotation,
        "engineBadge": one_line(badge.group(1)) if badge else "",
        "commandNote": one_line(command_note.group(1)) if command_note else "",
        "coverageNote": one_line(coverage.group(1)) if coverage else "",
        "promptIntro": one_line(prompt_intro.group(1)) if prompt_intro else "",
        "engineFooter": clean(footer.group(1)) if footer else "",
        "highlights": parse_highlights(doc),
        "overview": overview,
        "radar": radar,
        "deep": deep,
        "prompts": prompts,
        "categories": cats,
        "queries": queries,
        "verification": verification,
        "notices": notices,
        "stats": {
            "radar": len(radar),
            "deep": len(deep),
            "prompts": len(prompts),
            "categories": len(cats),
            "resources": total_items,
            "pass": pass_count,
            "gated": gated_count,
            "links": sum(1 for c in cats for it in c["items"] if it["url"]),
        },
        "archiveUrl": "digests/" + path.name,
    }


def main():
    files = sorted(DIGESTS.glob("全球资源速递-????-??-??.html"), reverse=True)
    if not files:
        raise SystemExit("未找到 digests/全球资源速递-YYYY-MM-DD.html")
    issues = [parse_issue(p) for p in files]
    data = {
        "site": {
            "name": "全球资源速递",
            "en": "GLOBAL RESOURCE EXPRESS",
            "tagline": "每日领域动态雷达 · 9 类可核验资源清单",
            "repo": "https://github.com/will1989/global-resource-express",
            "engines": ["last30days v4.3.2", "global-resource-discovery-wd v1.4.0"],
        },
        "issues": issues,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(data, ensure_ascii=False, indent=2)
    OUTPUT.write_text(
        "/* 自动生成，请勿手改。运行 python tools/build_data.py 重新构建。 */\n"
        "window.GRE_DATA = " + payload + ";\n",
        encoding="utf-8",
    )
    for i in issues:
        s = i["stats"]
        print(f"[{i['date']}] radar={s['radar']} deep={s['deep']} prompts={s['prompts']} "
              f"categories={s['categories']} resources={s['resources']} "
              f"pass={s['pass']} gated={s['gated']} links={s['links']}")
        for c in i["categories"]:
            miss = [it["name"] for it in c["items"] if not it["url"]]
            print(f"    {c['key']:16s} {len(c['items'])} 条"
                  + (f"  ⚠ 无链接: {miss}" if miss else ""))
        print(f"    notices={len(i['notices'])} queries={len(i['queries'])} "
              f"verification={len(i['verification'])} highlights={len(i['highlights'])} "
              f"overview={len(i['overview'])} footer={len(i['engineFooter'])} chars")
    print("→", OUTPUT.relative_to(ROOT), f"({OUTPUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
