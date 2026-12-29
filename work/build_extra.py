"""Extra data builders: drills / exams / Q&A packs / how-docs.

册配置驱动：所有文件名、标题、正则都从 cfg.SOURCES 取，本文件不认识具体册。
"""
import os
import re

import parse_exam as PE

TXT = "work/txt"


def _read(name):
    with open(os.path.join(TXT, name), encoding="utf-8") as f:
        return f.read()


def parse_drills(lesson_titles, src):
    """Per-lesson 分层练习 → {no: {title, sections}} (removed 课由调用方排除)."""
    drills = {}
    for no, title in lesson_titles.items():
        head = src["pattern"].format(no=no)
        cands = [f for f in os.listdir(TXT)
                 if f.startswith(head) and src["contains"] in f and f.endswith(".txt")]
        if not cands:
            continue
        d = PE.parse_exam(_read(cands[0]))
        if not any(s["items"] for s in d["sections"]):
            continue
        drills[str(no)] = {"title": f"第{no}课 {title} 一课一练", "sections": d["sections"]}
    return drills


MID_HDR = r"^(?:重难题型[一二三四五六七]|基础固本练|综合进阶练)"


def _midterm_exam(cfg, no, name, unit_label):
    """期中讲义 = 01-04 文本(原卷) + 05/06 题目(解析版)."""
    pat = cfg.SOURCES["midterm_pat"]
    raw = _read(pat["raw"].format(no=no, name=name))
    cut = raw.rfind("05 重难题型突破")
    extra = PE.parse_exam(raw[:cut] if cut > 0 else raw,
                          header_pat=r"^0[1-4]\s",
                          text_secs=("01", "02", "03", "04"))
    sol = PE.parse_exam(_read(pat["sol"].format(no=no, name=name)),
                        header_pat=MID_HDR, source_cut="重难题型一")
    sections = [s for s in extra["sections"] if s["title"]] + sol["sections"]
    return {
        "id": f"mid{no}", "title": f"期中复习讲义 · 专题{no:02d} {name}",
        "unit": unit_label, "note": "知识梳理 + 重难题型 + 限时分层演练（含解析）",
        "sections": sections,
    }


def parse_sm23(cfg):
    """简答题·期中专项23题：题目段 1-23 在前，答案段 1-23 在后（每段带【答案】）。

    通用 parse_exam 会把答案段当题干（题干为空），这里按题号把两段合并。
    """
    src = cfg.SOURCES["sm23"]
    text = PE.clean(_read(src["file"]))
    # 每页重复的标题行，clean() 不认（不在 JUNK_PAT/SHORT_HDR 里），先剔掉
    text = "\n".join(l for l in text.split("\n") if not l.startswith(src["hdr"]))
    m = re.search(r"(?m)^(\d{1,2})[．.]\s*【答案】", text)
    if not m:
        return None
    q_part, a_part = text[:m.start()], text[m.start():]

    def chunks(s):
        parts = re.split(r"(?m)^(\d{1,2})[．.]\s*", s)
        out = {}
        for i in range(1, len(parts) - 1, 2):
            try:
                no = int(parts[i])
            except ValueError:
                continue
            out.setdefault(no, parts[i + 1].strip())
        return out

    qs, ans = chunks(q_part), chunks(a_part)
    items = []
    for no in sorted(qs):
        a_raw = ans.get(no, "")
        a, ana = "", ""
        am = re.search(r"【答案】", a_raw)
        if am:
            tail = a_raw[am.end():]
            xm = re.search(r"【(?:解析|详解)】", tail)
            if xm:
                a, ana = tail[:xm.start()].strip(), tail[xm.end():].strip()
            else:
                a = tail.strip()
        items.append({
            "type": "free", "n": no,
            "text": re.sub(r"\s+", " ", qs[no]).strip(),
            "options": None,
            "answer": re.sub(r"\s+", " ", a).strip(),
            "analysis": re.sub(r"\s+", " ", ana).strip(),
        })
    return {
        "id": src["id"], "title": src["title"], "unit": src["unit"], "note": src["note"],
        "sections": [{"title": f"一、简答题（{len(items)} 题）", "items": items}],
    }


def parse_exams(cfg):
    """按 cfg.SOURCES["exams"] 的显式顺序组装套卷（顺序即产物顺序）。"""
    exams = []
    for e in cfg.SOURCES["exams"]:
        kind = e.get("kind", "file")
        if kind == "file":
            sections = PE.parse_exam(_read(e["file"]))["sections"]
            exams.append({"id": e["id"], "title": e["title"], "unit": e["unit"],
                          "note": e["note"], "sections": sections})
        elif kind == "midterm":
            exams.append(_midterm_exam(cfg, e["no"], e["name"], e["unit"]))
        elif kind == "sm23":
            d = parse_sm23(cfg)
            if d:
                exams.append(d)
    return exams


def parse_early(cfg):
    src = cfg.SOURCES["early"]
    d = PE.parse_qa_file(_read(src["file"]), header_pat=src["header_pat"])
    return [s for s in d["sections"] if s["items"]]


def parse_outline(cfg):
    src = cfg.SOURCES["outline"]
    d = PE.parse_qa_file(_read(src["file"]), header_pat=src["header_pat"])
    out = []
    for s in d["sections"]:
        if not s["items"] and not re.match(r"第\s*\d+\s*课时", s["title"]):
            continue  # keep 课时 sections (and any that have items)
        out.append(s)
    return out


def parse_sticker(cfg):
    src = cfg.SOURCES["sticker"]
    d = PE.parse_qa_file(_read(src["file"]), header_pat=src["header_pat"])
    return [s for s in d["sections"] if s["items"]]


def parse_how(cfg):
    # 人工整理的模板（结构化）优先；没有则回退旧文档解析
    if getattr(cfg, "TPL", None):
        return cfg.TPL
    docs = []
    for src in cfg.SOURCES["how"]:
        name, title = src["file"], src["title"]
        text = PE.clean(_read(name))
        blocks, cur = [], []
        for line in text.split("\n"):
            s = line.strip()
            if not s:
                continue
            # 每页重复的文档标题行（如“初中道法：解题思路和答题模板”）不是正文
            if s.endswith(title) and len(s) <= len(title) + 8:
                continue
            if re.match(r"^[一二三四五六七八九十]+、", s):
                if cur:
                    blocks.append({"t": "p", "x": " ".join(cur)})
                    cur = []
                blocks.append({"t": "h2", "x": s})
            elif re.match(r"^（[一二三四五六七八九十]+）", s):
                if cur:
                    blocks.append({"t": "p", "x": " ".join(cur)})
                    cur = []
                blocks.append({"t": "h3", "x": s})
            else:
                cur.append(s)
        if cur:
            blocks.append({"t": "p", "x": " ".join(cur)})
        docs.append({"title": title, "blocks": blocks})
    return docs
