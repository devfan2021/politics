# -*- coding: utf-8 -*-
"""Build site/js/data.js from extracted txt sources."""
import json, re, sys

T = "work/txt/"
def load(name):
    with open(T + name, encoding="utf-8") as f:
        return f.read()

CN = {"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9,"十":10,"十一":11,"十二":12,"十三":13}

def clean_lines(txt, skip_prefixes=("七上道法·知识点梳理（详）","第 ","微信公众号：瑾言教育资料库")):
    lines = []
    for ln in txt.split("\n"):
        s = ln.strip()
        if s.startswith("===PAGE"): continue
        if not s: continue
        if s.startswith(skip_prefixes): continue
        lines.append(s)
    return lines

# ---------------------------------------------------------------- KNO (梳理详)
def parse_kno():
    lines = clean_lines(load("七上道法知识点总结-新版_七上道法知识点梳理（详）.txt"))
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
            cur_lesson = None; cur_section = None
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
                a = it["a"]
                def tip_sub(m):
                    tips.append(m.group(1).strip())
                    return ""
                a = re.sub(r"【(提示|注意|相关)】[^\n]*", tip_sub, a)
                if tips: it["tips"] = tips
                it["a"] = re.sub(r"\n{2,}", "\n", a).strip()
                it["q"] = it["q"].replace("★", "")
    return units

# ---------------------------------------------------------------- MUST52
def parse_must52():
    lines = clean_lines(load("七上道法知识点总结-新版_七上道法52个必背重点.txt"),
                        skip_prefixes=("第 ","微信公众号：瑾言教育资料库","2024 秋·七上道法·重点必背（52 个）"))
    items = []
    unit = lesson = None
    cur = None
    for s in lines:
        m = re.match(r"^第([一二三四])单元\s*(.+)$", s)
        if m:
            unit = CN[m.group(1)]; lesson = None
            continue
        m = re.match(r"^第(十[一二三]|[一二三四五六七八九十])课\s*(.+)$", s)
        if m:
            lesson = CN[m.group(1)]
            continue
        if re.match(r"^第[一二三]节", s):
            continue
        m = re.match(r"^(\d+)．(.*)$", s)
        if m:
            if cur: items.append(cur)
            cur = {"unit": unit, "lesson": lesson, "q": m.group(2).strip(), "a": ""}
            continue
        if cur:
            cur["a"] = (cur["a"] + "\n" + s).strip("\n")
    if cur: items.append(cur)
    out = []
    for it in items:
        it["key"] = True
        it["q"] = it["q"].replace("★", "")
        it["a"] = re.sub(r"\n{2,}", "\n", it["a"]).strip()
        out.append(it)
    return out

# ---------------------------------------------------------------- EASY29
def parse_easy():
    lines = clean_lines(load("七上道法知识点总结-新版_七上道法29个易错易混知识点.txt"),
                        skip_prefixes=("第 ","微信公众号：瑾言教育资料库","七上道法·易错易混·知识点（29 个）"))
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
            if cur: items.append(cur)
            stmt = m.group(2)
            verdict = None
            if stmt.endswith(("√", "×")):
                verdict = stmt[-1]; stmt = stmt[:-1]
            cur = {"unit": unit, "stmt": stmt, "verdict": verdict, "exp": ""}
            continue
        if cur is None: continue
        if re.fullmatch(r"[√×]", s):
            cur["verdict"] = s; continue
        if s.startswith("解析"):
            exp = s[len("解析"):].lstrip("：: ")
            if exp:
                cur["exp"] = (cur["exp"] + "\n" + exp).strip()
            continue
        if cur["exp"]:
            cur["exp"] = (cur["exp"] + "\n" + s).strip()
        else:
            cur["stmt"] = (cur["stmt"] + "\n" + s)
    if cur: items.append(cur)
    for it in items:
        it["stmt"] = it["stmt"].replace("\n", "")
        it["exp"] = it["exp"].replace("\n", "")
    return items

# ---------------------------------------------------------------- QUOTES
def parse_quotes():
    lines = clean_lines(load("七上道法知识点总结-新版_七上道法教材名言蕴含的道理.txt"),
                        skip_prefixes=("第 ","微信公众号：瑾言教育资料库","七上道法·教材名言警句·蕴含道理"))
    items = []
    cur = None
    for s in lines:
        m = re.match(r"^(\d+)．(.*)$", s)
        if m:
            if cur: items.append(cur)
            cur = {"text": m.group(2)}
            continue
        if cur:
            cur["text"] = (cur["text"] + "\n" + s).strip()
    if cur: items.append(cur)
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
MC_TOPIC = {
    2: ["认识自己","他人的评价","接纳","欣赏","更好的自己","潜能","自我"],
    3: ["学习","梦想","努力","付诸行动","无字之书","学以致用"],
    4: ["家庭","亲情","家风","孝","父母","家教","家风建设"],
    5: ["教师","老师","师生","引路","表扬和批评","批评","四有"],
    6: ["友谊","交友","朋友","朋友之间","真诚"],
    7: ["集体","班集体","主人翁","集体利益","班级"],
    8: ["生命","敬畏","独一无二","不可逆","生命接续","珍贵"],
    9: ["安全","风险","防护","逃生","急救","踩踏","警报","隐患"],
    10: ["身心健康","身体","心理","锻炼","健身","韧性","挫折","精神世界","情绪"],
    11: ["人生目标","长远目标","近期目标","方向","立志"],
    12: ["人生态度","顺境","逆境","乐观","认真务实","勤奋进取","积极"],
    13: ["劳动","人生价值","奉献","贡献","平凡","伟大","岗位"],
    1: ["初中生活","中学时代","中学","新环境","新老师","新同学","规划","拔节孕穗","初中阶段"],
}
def parse_mc():
    txt = load("七上道法专项练习题-新版_七上道法【选择题】期末专练100题.txt")
    lines = []
    for ln in txt.split("\n"):
        s = ln.strip()
        if s.startswith("===PAGE") or not s: continue
        if s.startswith(("七上道法【选择题】","第 ","微信公众号")): continue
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
    MC_FIX = {17: 3, 51: 8, 54: 8, 55: 8, 61: 9, 65: 8, 73: 9, 76: 11, 77: 11, 80: 11, 81: 11, 82: 11}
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
                opts = [re.sub(r"\s+", "", b[pos[j][0] + 2:pos[j + 1][0] if j < 3 else len(b)]).strip() for j in range(4)]
                break
        if not stem:
            m = re.search(r"【解析】", body1)
            stem = body1[:m.start()].strip() if m else body1.strip()
        topic = re.search(r"本题考查([^。；;]{2,24})", analysis)
        ttext = (topic.group(1) if topic else "") + stem
        best, score = 0, 0
        for lesson, kws in MC_TOPIC.items():
            sc = sum(2 if k in (topic.group(1) if topic else "") else 1 for k in kws if k in ttext)
            if sc > score:
                best, score = lesson, sc
        if score == 0: best = 0
        qs.append({"n": no, "text": re.sub(r"\s+", "", stem).strip(), "options": opts, "answer": ans, "analysis": analysis, "lesson": MC_FIX.get(no, best)})
    return qs

# ---------------------------------------------------------------- SUBJ42
def parse_subj():
    txt = load("七上道法专项练习题-新版_七上道法【主观题】期末专练42题.txt")
    lines = []
    for ln in txt.split("\n"):
        s = ln.strip()
        if s.startswith("===PAGE") or not s: continue
        if s.startswith(("七上道法【主观题】","第 ","微信公众号")): continue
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
    # answers: find 42 【答案】 blocks; text before each (in its chunk) is the repeated q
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
    # tag unit by keywords
    U = {
        1: ["初中生活","中学时代","新环境","新老师","新同学","规划","拔节孕穗","初中阶段","开学第一课"],
        2: ["认识自己","他人的评价","接纳","欣赏","更好的自己","潜能","发现自己"],
        3: ["学习","梦想","努力","夺冠"],
        4: ["家庭","亲情","家风","孝","父母"],
        5: ["老师","教师","师生","四有","教育家精神"],
        6: ["友谊","朋友","交友"],
        7: ["集体","班集体","班级","主人翁"],
        8: ["生命","敬畏"],
        9: ["安全","防护","逃生","急救"],
        10: ["心理","健康","挫折","情绪","韧性"],
        11: ["人生目标"],
        12: ["人生态度","逆境","顺境","乐观"],
        13: ["劳动","人生价值","奉献","贡献","平凡"],
    }
    SUBJ_FIX = {1: 2, 8: 3, 13: 6, 14: 5, 20: 6, 22: 8, 23: 9, 26: 8, 27: 10, 29: 10, 36: 11, 38: 11, 39: 13, 41: 11, 42: 11}
    for it in out:
        t = it["q"]
        best, score = 0, 0
        for lesson, kws in U.items():
            sc = sum(1 for k in kws if k in t)
            if sc > score: best, score = lesson, sc
        it["lesson"] = SUBJ_FIX.get(it["n"], best)
    return out

# ---------------------------------------------------------------- units meta
UNITS_META = {
    1: {
        "title": "少年有梦",
        "intro": "进入初中，我们跨进了人生的一个新阶段。随着自我意识的逐步增强，我们更加主动地发现和认识自己；随着学习能力的不断提高，我们对世界的认识越发深入；随着生活体验的日渐丰富，我们开始主动规划未来。\n少年充满朝气，富有梦想。我们要坚定理想信念，刻苦学习，强健体魄，健全人格，将自己的梦想与中国梦有机结合，为以中国式现代化全面推进中华民族伟大复兴时刻准备着。",
        "activity": [
            {"t": "情境思考", "d": "在家庭、社区、学校中各选取一个镜头描述你现在的生活：你展现的形象是怎样的？满意吗？不满意打算怎样完善？希望初中毕业时的自己是怎样的？"},
            {"t": "辨析题", "d": "辨析关于“梦想与现实”的观点：①只有从小努力、长时间奋斗，梦想才能实现；②现实常常会把梦想打败；③梦想即使实现不了，也能引领方向；④梦想与现实是平行线，永远无法相交；⑤总有一个梦想会在现实中开花。"},
            {"t": "实践活动", "d": "行动计划书——少年有梦，不应止于心动，更要付诸行动。从初中阶段确立的发展目标中选一个最具挑战性的目标，或从人生梦想中选一个最具现实性的梦想，制订一份行动计划书。"},
        ],
    },
    2: {
        "title": "成长的时空",
        "intro": "在我们成长的历程中，父母、老师和朋友是重要的陪伴者和见证者。在与他们的交往中，我们学会人与人的相处之道。在集体生活中，我们不断发展和完善自己，逐步走向成熟。\n成长的时空里有欢乐，也有烦恼。我们需要正确认识和处理个人与他人、个人与集体的关系，学会自我管理，学会理解宽容，增强合作意识，不断成长进步。",
        "activity": [
            {"t": "情境思考", "d": "情境一：爸爸工作很忙总加班，家长会后谈学习，你抱怨爸爸心里只有工作；情境二：下雨天妈妈拿伞接你崴了脚，你心急冲她嚷嚷“我都这么大了，不就下个雨，至于吗”。结合经历谈谈怎样做才能让家更美好。"},
            {"t": "实践活动", "d": "①设计一期“成长之路不孤单”宣传简报（分组设计问卷→调查初中学生与家人、老师、同学、朋友的交往情况→呈现困惑与应对方法）；②寻找志同道合的师长和伙伴，尝试组建一个社团（志愿服务、科技创新、艺术、体育等）。"},
        ],
    },
    3: {
        "title": "珍爱我们的生命",
        "intro": "在自然界漫长的演化过程中，人类的生命从大千世界脱颖而出，积极主动地创造着一幅幅美丽的画卷。每一个完整的生命，都是由肉体和精神构成的。生命的存在和生长给世界以生机和希冀，让一切变得有意义。\n人的生命只有一次。每个人的生命不仅属于自己，还与他人的生命乃至整个人类的生命息息相关。我们要珍爱生命、敬畏生命、守护生命，保持身心健康，提高生命质量，不断创造美好生活。",
        "activity": [
            {"t": "情境思考", "d": "奥斯特洛夫斯基《钢铁是怎样炼成的》：“人最宝贵的是生命……当他回首往事时，不因虚度年华而悔恨，也不因碌碌无为而羞耻。”结合你读过的相关书籍，谈谈对生命的理解。"},
            {"t": "实践活动", "d": "①选择一本书的精彩片段；②搜集身边人的生命故事；③讲述自己的成长经历；④制订一份科学的健康家庭行动方案，并认真落实。"},
        ],
    },
    4: {
        "title": "追求美好人生",
        "intro": "人生漫漫，有阳光也有风雨，有高山也有低谷，有喜悦也有哀伤。人生是可以认识和把握的。我们所追求的是有正确的人生目标和积极的人生态度，在奋斗中创造和实现人生价值的美好人生。\n我们正值青春年少，人生拥有无限可能。面对人生路上的不同风景，我们要“不畏浮云遮望眼”的视野和“乱云飞渡仍从容”的定力，沿着正确的人生道路成长成才，在奉献中收获人生的美好。",
        "activity": [
            {"t": "榜样心语", "d": "心语一（钱七虎）：“我这一生没有碌碌无为，没有虚度年华，我一生活得有价值，为国家、为人民安全贡献出了自己的心血。”心语二（张桂梅）：“只要还有一口气，我就要站在讲台上，倾尽全力、奉献所有，九死亦无悔！”"},
            {"t": "实践活动", "d": "全班组成若干调研小队，采访校园内外从事不同职业的人，做好记录（职业、从业条件、选择原因、印象最深的事、是否继续从事及原因、对我的启发），并在班级交流。"},
        ],
    },
}

LESSONS = {
    2: {"title": "正确认识自我", "sections": ["认识自己", "做更好的自己"], "pages": [16, 23], "map": 1},
    3: {"title": "梦想始于当下", "sections": ["做有梦想的少年", "学习成就梦想"], "pages": [23, 30], "map": 1},
    4: {"title": "幸福和睦的家庭", "sections": ["家的意味", "让家更美好"], "pages": [33, 41], "map": 2},
    5: {"title": "和谐的师生关系", "sections": ["走近老师", "珍惜师生情谊"], "pages": [41, 49], "map": 2},
    6: {"title": "友谊之树常青", "sections": ["友谊的真谛", "交友的智慧"], "pages": [49, 57], "map": 2},
    7: {"title": "在集体中成长", "sections": ["集体生活成就我", "共建美好集体"], "pages": [57, 64], "map": 2},
    8: {"title": "生命可贵", "sections": ["认识生命", "敬畏生命"], "pages": [67, 74], "map": 3},
    9: {"title": "守护生命安全", "sections": ["增强安全意识", "提高防护能力"], "pages": [74, 81], "map": 3},
    10: {"title": "保持身心健康", "sections": ["爱护身体", "滋养心灵"], "pages": [81, 88], "map": 3},
    11: {"title": "确立人生目标", "sections": ["探问人生目标", "树立正确的人生目标"], "pages": [91, 97], "map": 4},
    12: {"title": "端正人生态度", "sections": ["拥有积极的人生态度", "正确对待顺境和逆境"], "pages": [97, 102], "map": 4},
    13: {"title": "实现人生价值", "sections": ["在劳动中创造人生价值", "在奉献中成就精彩人生"], "pages": [102, 108], "map": 4},
}

LESSON_UNIT = {2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 2, 8: 3, 9: 3, 10: 3, 11: 4, 12: 4, 13: 4}

def main():
    kno = parse_kno()
    must = parse_must52()
    easy = parse_easy()
    quotes = parse_quotes()
    mc = parse_mc()
    subj = parse_subj()

    import build_extra as BE
    lesson_titles = {no: LESSONS[no]["title"] for no in range(2, 14) if no in LESSONS}
    drills = BE.parse_drills(lesson_titles)
    exams = BE.parse_exams()
    early = BE.parse_early()
    outline = BE.parse_outline()
    sticker = BE.parse_sticker()
    how = BE.parse_how()

    # attach kno content to lessons (lessons 2-13)
    lesson_kno = {}
    for u in kno.values():
        for ls in u["lessons"]:
            lesson_kno[ls["no"]] = ls["sections"]

    data = {
        "units": [
            {
                "no": u,
                "title": UNITS_META[u]["title"],
                "intro": UNITS_META[u]["intro"],
                "activity": UNITS_META[u]["activity"],
                "map": f"assets/pdfs/map-{u}.pdf",
                "lessons": [
                    {
                        "no": no,
                        "title": LESSONS[no]["title"],
                        "sections": lesson_kno.get(no, []),
                        "pages": LESSONS[no]["pages"],
                        "map": LESSONS[no]["map"],
                    }
                    for no in sorted(LESSONS) if LESSON_UNIT[no] == u
                ],
            }
            for u in [1, 2, 3, 4]
        ],
        "must52": must,
        "easy29": easy,
        "quotes": quotes,
        "mc": mc,
        "subj": subj,
        "drills": drills,
        "exams": exams,
        "early": early,
        "outline": outline,
        "sticker": sticker,
        "how": how,
    }
    # drop lesson 1 references from must/easy/quotes per user requirement
    data["must52"] = [m for m in must if m.get("lesson") != 1]
    data["quotes"] = quotes  # lesson tagging done in frontend? tag here:
    qlesson = [1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 8, 8, 8, 8, 9, 12, 12, 12, 12, 12, 12]
    for i, q in enumerate(data["quotes"]):
        q["lesson"] = qlesson[i] if i < len(qlesson) else 0
    data["quotes"] = [q for q in data["quotes"] if q.get("lesson", 0) != 1]

    # easy: manual lesson mapping (by index in file order)
    elesson = [1, 3, 3, 2, 2, 2, 3, 6, 4, 4, 5, 6, 6, 7, 7, 8, 8, 8, 10, 9, 11, 11, 12, 13, 13]
    for i, e in enumerate(data["easy29"]):
        e["lesson"] = elesson[i] if i < len(elesson) else 0
    data["easy29"] = [e for e in data["easy29"] if e.get("lesson", 0) != 1]

    # unit numbers for mc / subj
    def ul(lesson):
        if lesson in (2, 3): return 1
        if lesson in (4, 5, 6, 7): return 2
        if lesson in (8, 9, 10): return 3
        if lesson in (11, 12, 13): return 4
        return 0
    for m in mc: m["unit"] = ul(m.get("lesson", 0))
    for s in subj: s["unit"] = ul(s.get("lesson", 0))

    # lesson 1 removed from scope per user request: keep as placeholder
    l1 = {"no": 1, "title": "开启初中生活", "sections": [], "pages": [1, 15],
          "map": "assets/pdfs/map-1.pdf", "removed": True}
    data["units"][0]["lessons"].insert(0, l1)

    js = "window.DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
    with open("site/js/data.js", "w", encoding="utf-8") as f:
        f.write(js)
    print("kno lessons:", {k: len(v) for k, v in lesson_kno.items()})
    print("must52:", len(must), "-> kept", len(data["must52"]))
    print("easy29:", len(easy), "-> kept", len(data["easy29"]))
    print("quotes:", len(quotes), "-> kept", len(data["quotes"]))
    print("mc:", len(mc), "no-lesson:", sum(1 for m in mc if m["lesson"] == 0), "lesson1:", sum(1 for m in mc if m["lesson"] == 1))
    bad = [m["n"] for m in mc if len(m["options"]) != 4]
    print("mc missing options:", bad)
    print("subj:", len(subj), "no-lesson:", sum(1 for s in subj if s["lesson"] == 0))
    print("drills:", {k: sum(len(s['items']) for s in v['sections']) for k, v in drills.items()})
    print("exams:", [(e['id'], sum(len(s['items']) for s in e['sections'])) for e in exams])
    print("early:", len(early), "outline:", len(outline), "sticker:", len(sticker), "how:", [len(d['blocks']) for d in how])
    no_ans = {e['id']: [i['n'] for s in e['sections'] for i in s['items'] if i['type'] != 'text' and not i['answer']]
              for e in exams}
    print("exam items w/o answer:", {k: v[:6] for k, v in no_ans.items() if v})

if __name__ == "__main__":
    main()
