"""Extra data builders: drills / exams / Q&A packs / how-docs.
Appended logic used by build_data.main().
"""
import os
import re

import parse_exam as PE

TXT = "work/txt"


def _read(name):
    with open(os.path.join(TXT, name), encoding="utf-8") as f:
        return f.read()


def parse_drills(lesson_titles):
    """Per-lesson 分层练习 → {no: {title, sections}} (lesson 1 excluded by caller)."""
    drills = {}
    for no, title in lesson_titles.items():
        cands = [f for f in os.listdir(TXT)
                 if f.startswith(f"第{no}课") and "分层练习" in f and f.endswith(".txt")]
        if not cands:
            continue
        d = PE.parse_exam(_read(cands[0]))
        if not any(s["items"] for s in d["sections"]):
            continue
        drills[str(no)] = {"title": f"第{no}课 {title} 一课一练", "sections": d["sections"]}
    return drills


MID_HDR = r"^(?:重难题型[一二三四五六七]|基础固本练|综合进阶练)"


def _midterm_exam(no, name, unit_label):
    """期中讲义 = 01-04 文本(原卷) + 05/06 题目(解析版)."""
    raw = _read(f"专题{no:02d} {name}（期中复习讲义）（原卷版）（五四学制）.txt")
    cut = raw.rfind("05 重难题型突破")
    extra = PE.parse_exam(raw[:cut] if cut > 0 else raw,
                          header_pat=r"^0[1-4]\s",
                          text_secs=("01", "02", "03", "04"))
    sol = PE.parse_exam(_read(f"专题{no:02d} {name}（期中复习讲义）（解析版）（五四学制）.txt"),
                        header_pat=MID_HDR, source_cut="重难题型一")
    sections = [s for s in extra["sections"] if s["title"]] + sol["sections"]
    return {
        "id": f"mid{no}", "title": f"期中复习讲义 · 专题{no:02d} {name}",
        "unit": unit_label, "note": "知识梳理 + 重难题型 + 限时分层演练（含解析）",
        "sections": sections,
    }


def parse_sm23():
    """简答题·期中专项23题：题目段 1-23 在前，答案段 1-23 在后（每段带【答案】）。

    通用 parse_exam 会把答案段当题干（题干为空），这里按题号把两段合并。
    """
    raw = _read("七上道法【简答题】期中专项23题.txt")
    text = PE.clean(raw)
    # 每页重复的标题行，clean() 不认（不在 JUNK_PAT/SHORT_HDR 里），先剔掉
    text = "\n".join(l for l in text.split("\n") if not l.startswith("七上道法【简答题】期中专项"))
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
        "id": "sm23", "title": "简答题 · 期中专项 23 题", "unit": "期中（第1-7课）",
        "note": "含参考答案", "sections": [{"title": "一、简答题（23 题）", "items": items}],
    }


def parse_exams():
    exams = []

    def add(id_, title, unit, note, name, **kw):
        sections = PE.parse_exam(_read(name), **kw)["sections"]
        exams.append({"id": id_, "title": title, "unit": unit, "note": note, "sections": sections})

    add("m1a", "第一次月考试卷 01", "第一单元", "60 分钟 · 100 分 · 单选20题+非选择8题",
        "7上道法第1次月考01【第1单元】.txt")
    add("m1b", "第一次月考试卷 02", "第一单元", "60 分钟 · 100 分 · 另一版本",
        "7上道法第1次月考02【第1单元】.txt")
    add("m3", "第三次月考试卷（上海版）", "第一~三单元", "40 分钟 · 30 分 · 单选+材料分析",
        "七年级道德与法治第三次月考卷（全解全析）（上海专用）.txt")
    exams.append(_midterm_exam(1, "少年有梦", "第一单元（第2-3课）"))
    exams.append(_midterm_exam(2, "成长的时空", "第二单元（第4-7课）"))
    add("top1", "专题练习 · 少年有梦", "第一单元", "基础题+提升题（含解析）",
        "七上道法【少年有梦】专题练习.txt")
    add("top2", "专题练习 · 成长的时空", "第二单元", "基础题+提升题（含解析）",
        "七上道法【成长时空】专题练习.txt")
    add("top3", "专题练习 · 珍爱我们的生命", "第三单元", "基础题+提升题（含解析）",
        "七上道法【珍爱我们的生命】专题练习.txt")
    add("top4", "专题练习 · 追求美好人生", "第四单元", "基础题+提升题（含解析）",
        "七上道法【追求美好人生】专题练习.txt")
    sm23 = parse_sm23()
    if sm23:
        exams.append(sm23)
    add("ss36", "主观题 · 期中专练 36 题", "期中（第1-7课）", "按课分组 · 含解析",
        "七上道法【主观题】专练36题.txt")
    add("mm70", "选择题 · 期中专练 70 题", "期中（第1-7课）", "按课分组 · 含解析",
        "七上道法【选择题】期中专练70题.txt")
    return exams


def parse_early():
    d = PE.parse_qa_file(_read("七上道法早背晚默.txt"),
                         header_pat=r"^七上道法·(?:早背|晚默)·第\s*\d+\s*天")
    return [s for s in d["sections"] if s["items"]]


def parse_outline():
    d = PE.parse_qa_file(_read("七上道法知识点背诵提纲.txt"),
                         header_pat=r"^(?:第[一二三四]单元|第[一二三四五六七八九十]+课|第\s*\d+\s*课时)")
    out = []
    for s in d["sections"]:
        if not s["items"] and not re.match(r"第\s*\d+\s*课时", s["title"]):
            continue  # keep 课时 sections (and any that have items)
        out.append(s)
    return out


def parse_sticker():
    d = PE.parse_qa_file(_read("七上道法课课贴（需自行裁剪）.txt"),
                         header_pat=r"^(?:第[一二三四]单元|第[一二三]节)")
    return [s for s in d["sections"] if s["items"]]


def parse_how():
    docs = []
    for name, title in [("初中道法：解题思路和答题模板.txt", "解题思路和答题模板"),
                        ("初中道法：主观题万能答题模版.txt", "主观题万能答题模版")]:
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
