"""Generic parser for 瑾言-style exam/drill PDFs (extracted txt).

Strategy: all these files either (a) contain a 解析版/全解全析 part where every
question is re-printed WITH inline 【答案】/【解析】 blocks, or (b) are pure
Q&A lists. We parse the answer-bearing stream inline: each numbered question
chunk carries its own answer/analysis.
"""
import re

JUNK_PAT = re.compile(
    r"^(===PAGE \d+===|第\s*\d+\s*页\s*(共\s*\d+\s*页)?|微信公众号：瑾言教育资料库.*|"
    r".*加老师微信.*|.+（(?:学生|解析)版）|上海学习资料.*)$"
)

SHORT_HDR = re.compile(
    r"^(?:第\s*[IⅠi]{1,3}\s*卷[^。？]{0,14}|[一二三四五六七八九十]+、[^。？]{0,26}|"
    r"基础题|提升题|压轴题|重难题型[一二三四五六七][^。？！]{0,20}|"
    r"基础固本练[^。？！]{0,16}|综合进阶练[^。？！]{0,16}|第[一二三四五六七八九十]+课[^。？！]{0,14}|"
    r"七上道法·(?:早背|晚默)·第\s*\d+\s*天.*|第[一二三四]单元\s*[^。？]{0,12}|第[一二三]节\s*[^。？]{0,14}|第[一二三]课时[^。？]{0,14})$"
)


def clean(txt: str) -> str:
    lines = [l.rstrip() for l in txt.split("\n")]
    stripped = [l.strip() for l in lines]
    # count SHORT_HDR occurrences; a line repeating on >=3 pages is a page header
    from collections import Counter
    hdr_count = Counter(s for s in stripped if s and SHORT_HDR.match(s) and len(s) <= 32)
    out, seen = [], set()
    for s in stripped:
        if not s or JUNK_PAT.match(s):
            continue
        if SHORT_HDR.match(s) and len(s) <= 32 and hdr_count[s] >= 3 and s in seen:
            continue  # repeated page-header line
        seen.add(s)
        out.append(s)
    text = "\n".join(out)
    return re.sub(r"\n{3,}", "\n\n", text)


QNUM = re.compile(r"(?m)^(\d{1,2})[．.]\s*")


REPRINT_HEADERS = ["第Ⅰ卷", "第 Ⅰ 卷", "第一卷", "一、选择题", "一  选择题", "基础题", "一、", "参考答案"]


def answer_part(text: str) -> str:
    """Locate the stream that carries answers.

    1) 解析版 marker → text after it.
    2) else, if answers are inline AND the exam is re-printed: start at the last
       structural header before the first 【答案】.
    3) else: whole text.
    """
    m = re.search(r"（解析版）", text)
    if m:
        return text[m.end():]
    am = re.search(r"【(?:答案|详解)】", text)
    if am:
        best = -1
        for h in REPRINT_HEADERS:
            idx = text.rfind(h, 0, am.start())
            if idx > best:
                best = idx
        if best > 0:
            return text[best:]
        return text
    return text


def split_sections(text: str, header_pat: str) -> list:
    hp = re.compile(header_pat)
    parts, title, buf = [], "", []
    for line in text.split("\n"):
        s = line.strip()
        if s and hp.match(s):
            if buf or title:
                parts.append((title, "\n".join(buf).strip()))
            title, buf = s, []
        else:
            buf.append(line)
    parts.append((title, "\n".join(buf).strip()))
    return [(t, b) for t, b in parts if t or b]


def detect_mc(body: str):
    """(stem, options) if body holds A．B．C．D． in order, else None."""
    marks = [re.search(re.escape(L + "．"), body) for L in "ABCD"]
    if not all(marks):
        return None
    pos = [mk.start() for mk in marks]
    if pos != sorted(pos) or len(set(pos)) != 4:
        return None
    stem = body[:pos[0]].strip()
    opts = []
    for j in range(4):
        s0 = pos[j] + 2
        e = pos[j + 1] if j < 3 else len(body)
        opts.append(re.split(r"【答案】", body[s0:e])[0].strip())
    if not stem or any(not o for o in opts):
        return None
    return stem, opts


def extract_answer(body: str):
    """(answer, analysis) from a body containing 【答案】."""
    m = re.search(r"【答案】", body)
    if not m:
        return "", ""
    tail = body[m.end():]
    am = re.search(r"【(?:解析|详解)】", tail)
    if am:
        return tail[:am.start()].strip(), tail[am.end():].strip()
    # answer may run to next 评分标准/next question
    sm = re.search(r"【评分标准】", tail)
    if sm:
        tail = tail[:sm.start()]
    return tail.strip(), ""


def parse_qblock(body: str):
    """Parse one inline question (question text + optional 【答案】【解析】 tail)."""
    m = re.search(r"【答案】", body)
    textpart = body[:m.start()] if m else body
    textpart = re.sub(r"\n{2,}", "\n", textpart).strip()
    ans, ana = extract_answer(body)
    mc = detect_mc(textpart)
    if mc:
        stem, opts = mc
        am = re.match(r"\s*([A-D](?:\s*[A-D])?)", ans)
        letters = "".join(sorted(set(re.sub(r"\s+", "", am.group(1))))) if am else ""
        if am and len(letters) > 2:
            letters = ans[:1]
        return {"type": "mc", "text": re.sub(r"\s+", " ", stem), "options": opts,
                "answer": letters, "analysis": re.sub(r"\s+", " ", ana)}
    return {"type": "free", "text": re.sub(r"\s+", " ", textpart), "options": None,
            "answer": re.sub(r"\s+", " ", ans), "analysis": re.sub(r"\s+", " ", ana)}


def split_questions(section_body: str):
    """Split a section body into per-question chunks, in order."""
    parts = QNUM.split(section_body)
    chunks = []
    for i in range(1, len(parts) - 1, 2):
        try:
            no = int(parts[i])
        except ValueError:
            continue
        chunks.append((no, parts[i + 1]))
    return chunks


DEFAULT_HEADERS = r"^(?:[一二三四五六七八九十]+[、\s]|第Ⅰ卷|第Ⅱ卷|选择题|非选择题|基础题|提升题|压轴题|重难题型[一二三四五六七]|基础固本练|综合进阶练|0[1-9]\s|第[一二三四五六七八九十]+课[^：:]{0,12}$|专题\d+)"


def parse_exam(txt: str, header_pat: str = None, text_secs: tuple = (),
               source_cut: str = None) -> dict:
    """Parse a full exam/drill file.

    text_secs: section-title prefixes to render as plain text points.
    source_cut: if given, source stream starts at the LAST occurrence of this string.
    Returns {sections: [{title, items: [Q|textpoint]}]}
    """
    text = clean(txt)
    source = answer_part(text)
    if source_cut:
        idx = source.rfind(source_cut)
        if idx > 0:
            source = source[idx:]
    hp = header_pat or DEFAULT_HEADERS
    sections = []
    gseen = {}
    for title, body in split_sections(source, hp):
        chunks = split_questions(body)
        items = []
        seen_q = {}
        if any(title.startswith(t) for t in text_secs):
            for no, b in chunks:
                items.append({"type": "text", "text": b.strip()[:2000],
                              "options": None, "answer": "", "analysis": ""})
            if not items and body.strip():
                items = [{"type": "text", "text": body.strip()[:3000],
                          "options": None, "answer": "", "analysis": ""}]
        else:
            by_no, order = {}, []
            for no, b in chunks:
                if no not in by_no:
                    order.append(no)
                by_no.setdefault(no, []).append(b)
            for no in order:
                bs = by_no[no]
                withans = [b for b in bs if "【答案】" in b or "【详解】" in b]
                b = (withans or bs)[0]
                q = parse_qblock(b)
                q["n"] = no
                if not q["answer"] and not q["options"] and len(q["text"]) < 90:
                    # a numbered line from an answer-list, not a real question
                    if items:
                        items[-1]["analysis"] = (items[-1]["analysis"] + " " + q["text"])[:400]
                    continue
                key = (no, re.sub(r"^（[^）]*）\s*", "", q["text"])[:14])
                prev = gseen.get(key)
                if prev is not None:
                    if q["answer"] and not prev[1][prev[0]]["answer"]:
                        prev[1][prev[0]] = q
                    continue
                gseen[key] = (len(items), items)
                items.append(q)
        if not items:
            continue
        # merge consecutive same-title sections (repeated page headers)
        if sections and sections[-1]["title"] == title:
            sections[-1]["items"].extend(items)
            continue
        sections.append({"title": title, "items": items})
    return {"sections": sections}


def parse_qa_body(body: str) -> list:
    """Q&A items from a section body (numbered, answer follows question)."""
    out = []
    for no, b in split_questions(body):
        q, a = split_qa(b.strip())
        if q:
            out.append({"n": no, "q": re.sub(r"\s+", " ", q), "a": re.sub(r"\s+", " ", a)})
    return out


def parse_qa_file(txt: str, header_pat: str = None) -> dict:
    """Q&A list file → {sections:[{title, items:[{n,q,a}]}]} (or flat if no header_pat)."""
    text = clean(txt)
    if not header_pat:
        return {"sections": [{"title": "", "items": parse_qa_body(text)}]}
    secs = []
    for title, body in split_sections(text, header_pat):
        items = parse_qa_body(body)
        if items or title:
            secs.append({"title": title, "items": items})
    return {"sections": secs}


def split_qa(body: str):
    """Split 'Q？(answer lines)' into (q, a)."""
    lines = [l.strip() for l in body.split("\n")]
    for i, l in enumerate(lines):
        if re.search(r"[？?](（P\d+）)?$", l) and i < len(lines) - 1:
            q = " ".join(x for x in lines[: i + 1] if x)
            a = " ".join(x for x in lines[i + 1:] if x)
            return q, a
    # fallback: first (1) marker
    m = re.search(r"\n[（(]1[)）]", body)
    if m:
        q, a = body[:m.start()].strip(), body[m.end():].strip()
        if q:
            return q, a
    return body, ""
