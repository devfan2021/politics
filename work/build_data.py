# -*- coding: utf-8 -*-
"""Build site/js/books/<id>.js (unified question pool) from extracted txt sources.

册配置驱动：所有册相关内容（单元/课/源文件/词表/修正表）都在 work/books/<id>.py，
本文件只负责解析与组装，不认识具体册。
"""
import argparse
import importlib.util
import json
import os
import re

T = "work/txt/"
HERE = os.path.dirname(os.path.abspath(__file__))

CN = {"一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10,
      "十一": 11, "十二": 12, "十三": 13}

CFG = None  # 当前册配置，由 build() 设置


def load(name):
    with open(T + name, encoding="utf-8") as f:
        return f.read()


def load_book(book_id):
    """册配置在 work/books/<id>.py；文件名数字开头不能 import，按路径加载。"""
    path = os.path.join(HERE, "books", f"{book_id}.py")
    if not os.path.exists(path):
        raise SystemExit(f"找不到册配置：{path}")
    spec = importlib.util.spec_from_file_location(f"bookcfg_{book_id}", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def clean_lines(txt, skip_prefixes):
    lines = []
    for ln in txt.split("\n"):
        s = ln.strip()
        if s.startswith("===PAGE"):
            continue
        if not s:
            continue
        if s.startswith(tuple(skip_prefixes)):
            continue
        lines.append(s)
    return lines


# ---------------------------------------------------------------- KNO (梳理详)
def parse_kno(cfg):
    src = cfg.SOURCES["kno"]
    lines = clean_lines(load(src["file"]), src["skip"])
    units = {}
    cur_unit = cur_lesson = cur_section = None
    cur_item = None

    def flush():
        nonlocal cur_item
        if cur_item:
            cur_lesson["sections"].append(cur_item)
            cur_item = None

    for s in lines:
        m = re.match(r"^第([一二三四])单元\s*(.+)$", s)
        if m:
            flush()
            n = CN[m.group(1)]
            cur_unit = n
            if n not in units:
                units[n] = {"no": n, "title": m.group(2).strip(), "lessons": []}
            cur_lesson = None
            cur_section = None
            continue
        m = re.match(r"^第(十[一二三]|[一二三四五六七八九十])课\s*(.+)$", s)
        if m:
            flush()
            no = CN[m.group(1)]
            cur_lesson = {"no": no, "title": m.group(2).strip(), "sections": []}
            units[cur_unit]["lessons"].append(cur_lesson)
            cur_section = None
            continue
        m = re.match(r"^第([一二三])节\s*(.+)$", s)
        if m and cur_lesson:
            flush()
            cur_section = m.group(2).strip()
            continue
        m = re.match(r"^\d+．(.*)$", s)
        if m and cur_lesson:
            flush()
            cur_item = {"section": cur_section, "q": m.group(1).strip(), "a": ""}
            continue
        if cur_item:
            cur_item["a"] = (cur_item["a"] + "\n" + s).strip("\n")
    flush()
    # post-process
    for u in units.values():
        for ls in u["lessons"]:
            for it in ls["sections"]:
                it["key"] = ("★" in it["q"]) or ("★" in it["a"])
                # split out 【提示】/【注意】
                tips = []

                def tip_sub(m):
                    tips.append(m.group(1).strip())
                    return ""

                a = re.sub(r"【(提示|注意|相关)】[^\n]*", tip_sub, it["a"])
                if tips:
                    it["tips"] = tips
                it["a"] = re.sub(r"\n{2,}", "\n", a).strip()
                it["q"] = it["q"].replace("★", "")
    return units


# ---------------------------------------------------------------- MUST52
def parse_must52(cfg):
    src = cfg.SOURCES["must"]
    lines = clean_lines(load(src["file"]), src["skip"])
    items = []
    unit = lesson = None
    cur = None
    for s in lines:
        m = re.match(r"^第([一二三四])单元\s*(.+)$", s)
        if m:
            unit = CN[m.group(1)]
            lesson = None
            continue
        m = re.match(r"^第(十[一二三]|[一二三四五六七八九十])课\s*(.+)$", s)
        if m:
            lesson = CN[m.group(1)]
            continue
        if re.match(r"^第[一二三]节", s):
            continue
        m = re.match(r"^(\d+)．(.*)$", s)
        if m:
            if cur:
                items.append(cur)
            cur = {"unit": unit, "lesson": lesson, "q": m.group(2).strip(), "a": ""}
            continue
        if cur:
            cur["a"] = (cur["a"] + "\n" + s).strip("\n")
    if cur:
        items.append(cur)
    out = []
    for it in items:
        it["key"] = True
        it["q"] = it["q"].replace("★", "")
        it["a"] = re.sub(r"\n{2,}", "\n", it["a"]).strip()
        out.append(it)
    return out


# ---------------------------------------------------------------- EASY29
def parse_easy(cfg):
    src = cfg.SOURCES["easy"]
    lines = clean_lines(load(src["file"]), src["skip"])
    items = []
    unit = None
    cur = None
    for s in lines:
        m = re.match(r"^第([一二三四])单元\s*(.*)$", s)
        if m:
            unit = CN[m.group(1)]
            continue
        m = re.match(r"^(\d+)．(.*)$", s)
        if m:
            if cur:
                items.append(cur)
            stmt = m.group(2)
            verdict = None
            if stmt.endswith(("√", "×")):
                verdict = stmt[-1]
                stmt = stmt[:-1]
            cur = {"unit": unit, "stmt": stmt, "verdict": verdict, "exp": ""}
            continue
        if cur is None:
            continue
        if re.fullmatch(r"[√×]", s):
            cur["verdict"] = s
            continue
        if s.startswith("解析"):
            exp = s[len("解析"):].lstrip("：: ")
            if exp:
                cur["exp"] = (cur["exp"] + "\n" + exp).strip()
            continue
        if cur["exp"]:
            cur["exp"] = (cur["exp"] + "\n" + s).strip()
        else:
            cur["stmt"] = (cur["stmt"] + "\n" + s)
    if cur:
        items.append(cur)
    for it in items:
        it["stmt"] = it["stmt"].replace("\n", "")
        it["exp"] = it["exp"].replace("\n", "")
    return items


# ---------------------------------------------------------------- QUOTES
def parse_quotes(cfg):
    src = cfg.SOURCES["quotes"]
    lines = clean_lines(load(src["file"]), src["skip"])
    items = []
    cur = None
    for s in lines:
        m = re.match(r"^(\d+)．(.*)$", s)
        if m:
            if cur:
                items.append(cur)
            cur = {"text": m.group(2)}
            continue
        if cur:
            cur["text"] = (cur["text"] + "\n" + s).strip()
    if cur:
        items.append(cur)
    out = []
    for it in items:
        t = it["text"].replace("\n", "")
        if "——" in t:
            q, a = t.split("——", 1)
        else:
            q, a = t, ""
        out.append({"q": q.strip("“” \u3000"), "a": a.strip()})
    return out


# ---------------------------------------------------------------- MC100
def parse_mc(cfg):
    src = cfg.SOURCES["mc"]
    txt = load(src["file"])
    lines = []
    for ln in txt.split("\n"):
        s = ln.strip()
        if s.startswith("===PAGE") or not s:
            continue
        if s.startswith(tuple(src["skip"])):
            continue
        lines.append(s)
    text = "\n".join(lines)
    parts = re.split(r"(?m)^(\d{1,3})．", text)
    pairs = []
    for i in range(1, len(parts) - 1, 2):
        try:
            pairs.append((int(parts[i]), parts[i + 1]))
        except ValueError:
            pass
    first, second = {}, {}
    for no, body in pairs:
        if no not in first:
            first[no] = body
        else:
            second[no] = body
    qs = []
    for no in sorted(first):
        body1 = first.get(no, "")
        body2 = second.get(no, body1)
        ans = None
        for b in (body2, body1):
            m = re.search(r"【答案】\s*([A-D])", b)
            if m:
                ans = m.group(1)
                break
        if not ans:
            continue
        analysis = ""
        for b in (body2, body1):
            am = re.search(r"【解析】(.*)$", b, re.S)
            if am:
                analysis = re.sub(r"\s+", "", am.group(1))
                break
        opts, stem = [], body1
        for b in (body1, body2):
            marks = [re.search(re.escape(L + "．"), b) for L in "ABCD"]
            if all(marks):
                pos = [(mk.start(), L) for mk, L in zip(marks, "ABCD")]
                stem = b[:pos[0][0]].strip()
                opts = [re.sub(r"\s+", "", b[pos[j][0] + 2:pos[j + 1][0] if j < 3 else len(b)]).strip()
                        for j in range(4)]
                break
        if not stem:
            m = re.search(r"【解析】", body1)
            stem = body1[:m.start()].strip() if m else body1.strip()
        topic = re.search(r"本题考查([^。；;]{2,24})", analysis)
        ttext = (topic.group(1) if topic else "") + stem
        best, score = 0, 0
        for lesson, kws in cfg.MC_TOPIC.items():
            sc = sum(2 if k in (topic.group(1) if topic else "") else 1 for k in kws if k in ttext)
            if sc > score:
                best, score = lesson, sc
        if score == 0:
            best = 0
        qs.append({"n": no, "text": re.sub(r"\s+", "", stem).strip(), "options": opts,
                   "answer": ans, "analysis": analysis, "lesson": cfg.MC_FIX.get(no, best)})
    return qs


# ---------------------------------------------------------------- SUBJ42
def parse_subj(cfg):
    src = cfg.SOURCES["subj"]
    txt = load(src["file"])
    lines = []
    for ln in txt.split("\n"):
        s = ln.strip()
        if s.startswith("===PAGE") or not s:
            continue
        if s.startswith(tuple(src["skip"])):
            continue
        lines.append(s)
    text = "\n".join(lines)
    first_ans = text.find("【答案】")
    q_part, a_part = text[:first_ans], text[first_ans:]
    q_parts = re.split(r"(?m)^(?:\d{1,2})．", q_part)
    nums = re.findall(r"(?m)^(\d{1,2})．", q_part)
    questions_raw = [re.sub(r"\n{2,}", "\n", chunks).strip() for chunks in q_parts[1:]]
    # dedupe: if a question number appears twice in q_part, keep the longer body
    merged = {}
    for no, body in zip([int(n) for n in nums], questions_raw):
        merged[no] = body if no not in merged or len(body) > len(merged[no]) else merged[no]
    # answers: find 【答案】 blocks; text before each (in its chunk) is the repeated q
    a_items = re.split(r"(?m)^(?:\d{1,2})．", a_part)
    ans_blocks = []
    for chunk in a_items:
        idxs = [m.start() for m in re.finditer(r"【答案】", chunk)]
        for ix in idxs:
            ans_blocks.append(re.sub(r"\n{2,}", "\n", chunk[ix:]).strip())
    questions = [merged[k] for k in sorted(merged)]
    if len(questions) != len(ans_blocks):
        print(f"WARN subj: {len(questions)} questions vs {len(ans_blocks)} answers")
    out = []
    for i in range(min(len(questions), len(ans_blocks))):
        out.append({"n": i + 1, "q": questions[i], "a": re.sub(r"^【答案】", "", ans_blocks[i])})
    for it in out:
        t = it["q"]
        best, score = 0, 0
        for lesson, kws in cfg.SUBJ_TOPIC.items():
            sc = sum(1 for k in kws if k in t)
            if sc > score:
                best, score = lesson, sc
        it["lesson"] = cfg.SUBJ_FIX.get(it["n"], best)
    return out


# ================================================================ 命题属性
DEBATE_KW = ("评析", "辨析", "谈谈你的看法", "你怎么看", "是否赞同", "是否同意", "说说你的理由")
PRACTICE_KW = ("设计一个", "活动方案", "倡议书", "写一份", "拟定", "策划", "实践活动")


def lid(no):
    """课号 → 全局唯一课 id（7a-2）。"""
    return f"{CFG.META['id']}-{no}" if no else ""


def loc_of(no):
    L = CFG.LESSONS.get(no)
    if not L or L.get("removed"):
        return ""
    return f"P{CFG.LESSONS[no]['pages'][0]} · 第{no}课 {CFG.LESSONS[no]['title']}"


def unit_from_label(label):
    m = re.match(r"^第([一二三四])单元", label or "")
    return CN[m.group(1)] if m else 0


def classify(text, has_options, kind, unit):
    """命题属性：type / ability / lit（设计文档 7.4）。"""
    lit = list(CFG.LIT_BY_UNIT.get(unit, []))
    if has_options:
        return "mc", ("info" if kind in ("mc", "mm70") else "apply"), lit
    if any(k in text for k in DEBATE_KW):
        return "debate", "argue", lit
    if any(k in text for k in PRACTICE_KW):
        return "practice", "argue", lit
    if text:
        return "analysis", "explain", lit
    return "short", "unknown", lit


def diff_of(qtype, text):
    if qtype == "mc":
        return 1
    if qtype in ("debate", "practice") or len(text) >= 150:
        return 3
    return 2


def make_question(qid_, kind, lesson_no, unit, item, src, text_key="text", ans_key="answer"):
    text = item.get(text_key) or ""
    opts = item.get("options") or []
    qtype, ab, lit = classify(text, bool(opts), kind, unit)
    return {
        "id": qid_, "book": CFG.META["id"], "lesson": lid(lesson_no), "unit": unit,
        "type": qtype, "ability": ab, "lit": lit, "diff": diff_of(qtype, text),
        "text": text, "options": opts,
        "answer": item.get(ans_key) or "",
        "analysis": item.get("analysis") or "",
        "loc": loc_of(lesson_no), "src": src,
    }


# ================================================================ 输出
def write_index(entry):
    """合并进 site/js/books/index.js：同 id 覆盖，按 order 排序。"""
    path = "site/js/books/index.js"
    index = []
    if os.path.exists(path):
        raw = open(path, encoding="utf-8").read()
        m = re.search(r"=\s*(\[.*\])\s*;", raw, re.S)
        if m:
            try:
                index = json.loads(m.group(1))
            except ValueError:
                index = []
    index = [e for e in index if e.get("id") != entry["id"]] + [entry]
    index.sort(key=lambda e: (e.get("order", 999), e.get("id", "")))
    with open(path, "w", encoding="utf-8") as f:
        f.write("window.BOOKS_INDEX = " + json.dumps(index, ensure_ascii=False) + ";\n")
    return index


def write_books(book, cfg):
    os.makedirs("site/js/books", exist_ok=True)
    m = cfg.META
    entry = {
        "id": m["id"], "grade": m["grade"], "term": m["term"], "title": m["title"],
        "edition": m["edition"], "mode": m["mode"], "examMinutes": m["examMinutes"],
        "kind": m.get("kind", "textbook"), "order": m.get("order", 999),
        "file": f"js/books/{m['id']}.js",
    }
    write_index(entry)
    var = "BOOK_DATA_" + m["id"].upper()
    with open(f"site/js/books/{m['id']}.js", "w", encoding="utf-8") as f:
        f.write(f"window.{var} = " + json.dumps(book, ensure_ascii=False, separators=(",", ":")) + ";\n")


def report(book, cfg):
    from collections import Counter
    qs = book["questions"]
    print("questions:", len(qs))
    print("  type   :", dict(Counter(q["type"] for q in qs)))
    print("  ability:", dict(Counter(q["ability"] for q in qs)))
    print("  lit    :", dict(Counter(l for q in qs for l in (q["lit"] or ["(none)"]))))
    unk = sum(1 for q in qs if q["ability"] == "unknown")
    print(f"  unknown: {unk} ({unk * 100.0 / len(qs):.1f}%)")
    print("drills:", {k: sum(len(s["items"]) for s in v["sections"]) for k, v in book["drills"].items()})
    print("sets  :", [(s["id"], sum(len(x["items"]) for x in s["sections"])) for s in book["sets"]])
    print("pool  :", {k: len(v) for k, v in book["pool"].items()})
    print("must/traps/quotes:", len(book["must"]), len(book["traps"]), len(book["quotes"]))
    print("recite:", {k: len(v) for k, v in book["recite"].items()}, "tpl:", len(book["tpl"]))
    path = f"site/js/books/{cfg.META['id']}.js"
    size = os.path.getsize(path)
    print(f"size: {path} = {size} bytes ({size / 1024:.0f} KB)")


def build(book_id):
    global CFG
    CFG = load_book(book_id)
    cfg = CFG

    kno = parse_kno(cfg)
    must = parse_must52(cfg)
    easy = parse_easy(cfg)
    quotes = parse_quotes(cfg)
    mc = parse_mc(cfg)
    subj = parse_subj(cfg)

    import build_extra as BE
    lesson_titles = {no: L["title"] for no, L in cfg.LESSONS.items() if not L.get("removed")}
    drills = BE.parse_drills(lesson_titles, cfg.SOURCES["drills"])
    exams = BE.parse_exams(cfg)
    early = BE.parse_early(cfg)
    outline = BE.parse_outline(cfg)
    sticker = BE.parse_sticker(cfg)
    how = BE.parse_how(cfg)

    removed = {no for no, L in cfg.LESSONS.items() if L.get("removed")}

    # ---- 剔除课（保留占位，不进练习/卡片/统计）
    must = [m for m in must if m.get("lesson") not in removed]
    qlesson = cfg.QUOTE_LESSON
    for i, q in enumerate(quotes):
        q["lesson"] = qlesson[i] if i < len(qlesson) else 0
    quotes = [q for q in quotes if q.get("lesson", 0) not in removed]
    elesson = cfg.EASY_LESSON
    for i, e in enumerate(easy):
        e["lesson"] = elesson[i] if i < len(elesson) else 0
    easy = [e for e in easy if e.get("lesson", 0) not in removed]

    lesson_unit = {no: L["unit"] for no, L in cfg.LESSONS.items() if not L.get("removed")}
    book_id_ = cfg.META["id"]

    # ---- 统一题目池
    questions = []
    for m in mc:
        no = m.get("lesson", 0)
        m["unit"] = lesson_unit.get(no, 0)
        questions.append(make_question(f"{book_id_}.mc.{m['n']}", "mc", no, m["unit"], m, "期末100题"))
    for s in subj:
        no = s.get("lesson", 0)
        s["unit"] = lesson_unit.get(no, 0)
        questions.append(make_question(f"{book_id_}.subj.{s['n']}", "subj", no, s["unit"], s,
                                       "期末42主观", text_key="q", ans_key="a"))

    drills_ref = {}
    for no_s, d in drills.items():
        no = int(no_s)
        unit = lesson_unit.get(no, 0)
        secs, k = [], 0
        for sec in d["sections"]:
            items = []
            for it in sec["items"]:
                if it.get("type") == "text":
                    items.append({"text": it.get("text", "")})
                    continue
                k += 1
                qid_ = f"{book_id_}.drill.{no}.{k}"
                items.append(qid_)
                questions.append(make_question(qid_, "drill", no, unit, it, "一课一练"))
            secs.append({"title": sec.get("title", ""), "items": items})
        drills_ref[lid(no)] = {"title": d.get("title", ""), "sections": secs}

    sets_ref = []
    for e in exams:
        unit = unit_from_label(e.get("unit", ""))
        secs, k = [], 0
        for sec in e["sections"]:
            items = []
            for it in sec["items"]:
                if it.get("type") == "text":
                    items.append({"text": it.get("text", "")})
                    continue
                k += 1
                qid_ = f"{book_id_}.set.{e['id']}.{k}"
                items.append(qid_)
                questions.append(make_question(qid_, "mm70" if e["id"] == "mm70" else "set",
                                               0, unit, it, f"套卷 {e['id']}"))
            secs.append({"title": sec.get("title", ""), "items": items})
        sets_ref.append({"id": e["id"], "unit": e.get("unit", ""), "title": e["title"],
                         "note": e.get("note", ""), "sections": secs})

    pool = {
        "mc": [f"{book_id_}.mc.{m['n']}" for m in mc],
        "subj": [f"{book_id_}.subj.{s['n']}" for s in subj],
    }

    # ---- 知识类
    must_out = [{"unit": m.get("unit", 0), "lesson": lid(m.get("lesson", 0)),
                 "q": m["q"], "a": m["a"], "key": True} for m in must]
    traps_out = [{"unit": e.get("unit") or lesson_unit.get(e.get("lesson", 0), 0),
                  "lesson": lid(e.get("lesson", 0)), "stmt": e["stmt"],
                  "verdict": e.get("verdict"), "exp": e.get("exp", "")} for e in easy]
    quotes_out = [{"unit": lesson_unit.get(q.get("lesson", 0), 0), "lesson": lid(q.get("lesson", 0)),
                   "q": q["q"], "a": q["a"]} for q in quotes]

    # ---- 单元 / 课
    lesson_kno = {}
    for u in kno.values():
        for ls in u["lessons"]:
            lesson_kno[ls["no"]] = ls["sections"]

    units = []
    for u in sorted(cfg.UNITS):
        lessons = []
        for no in sorted(cfg.LESSONS):
            L = cfg.LESSONS[no]
            if L["unit"] != u:
                continue
            lessons.append({"id": lid(no), "no": no, "title": L["title"],
                            "sections": [] if L.get("removed") else lesson_kno.get(no, []),
                            "pages": L["pages"], "map": L["map"],
                            "removed": bool(L.get("removed"))})
        units.append({"no": u, "title": cfg.UNITS[u]["title"], "intro": cfg.UNITS[u]["intro"],
                      "activity": cfg.UNITS[u]["activity"], "map": f"assets/pdfs/map-{u}.pdf",
                      "lessons": lessons})

    book = {
        "book": book_id_,
        "units": units,
        "questions": questions,
        "drills": drills_ref,
        "sets": sets_ref,
        "pool": pool,
        "must": must_out,
        "traps": traps_out,
        "quotes": quotes_out,
        "recite": {"early": early, "outline": outline, "sticker": sticker},
        "tpl": how,
    }
    write_books(book, cfg)
    report(book, cfg)
    return book


def all_books():
    """work/books/*.py 按 META.order 排序。"""
    d = os.path.join(HERE, "books")
    ids = sorted(f[:-3] for f in os.listdir(d) if f.endswith(".py") and not f.startswith("_"))
    return sorted(ids, key=lambda i: (load_book(i).META.get("order", 999), i))


def main():
    ap = argparse.ArgumentParser(description="构建 site/js/books/<id>.js")
    ap.add_argument("--book", help="只重建这一册（如 7a）")
    ap.add_argument("--all", action="store_true", help="按 order 重建 work/books/ 下全部册")
    args = ap.parse_args()
    targets = all_books() if args.all else [args.book or "7a"]
    for bid in targets:
        print(f"== build {bid}")
        build(bid)


if __name__ == "__main__":
    main()
