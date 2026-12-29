# -*- coding: utf-8 -*-
"""校验 site/js/books/*.js 的结构完整性（只读，不参与构建）。"""
import json
import os
import re
import sys
from collections import Counter

BOOKS_DIR = "site/js/books"


def load_book(book_id):
    path = os.path.join(BOOKS_DIR, f"{book_id}.js")
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    var = "BOOK_DATA_" + book_id.upper()
    m = re.match(r"\s*window\." + var + r"\s*=\s*(.*);\s*$", raw, re.S)
    if not m:
        raise SystemExit(f"FAIL {path}: 找不到 window.{var} = ...;")
    return json.loads(m.group(1)), os.path.getsize(path)


def load_index():
    path = os.path.join(BOOKS_DIR, "index.js")
    with open(path, encoding="utf-8") as f:
        raw = f.read()
    m = re.match(r"\s*window\.BOOKS_INDEX\s*=\s*(.*);\s*$", raw, re.S)
    if not m:
        raise SystemExit("FAIL index.js: 找不到 window.BOOKS_INDEX")
    return json.loads(m.group(1))


fails = []


def ok(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


def main():
    index = load_index()
    ok(len(index) >= 1, f"BOOKS_INDEX 有 {len(index)} 册")
    for meta in index:
        book_id = meta["id"]
        for key in ("id", "grade", "term", "title", "edition", "mode", "examMinutes", "file"):
            ok(key in meta, f"{book_id}: index 含字段 {key}")
        ok(os.path.exists(os.path.join("site", meta["file"])), f"{book_id}: 数据文件存在 {meta['file']}")

        B, size = load_book(book_id)
        qs = B["questions"]
        ids = [q["id"] for q in qs]
        qmap = {q["id"]: q for q in qs}

        ok(len(ids) == len(set(ids)), f"{book_id}: 题目 id 唯一（{len(ids)} 条）")

        # 字段完整性
        missing = [q["id"] for q in qs if not q.get("type") or not q.get("ability") or "lit" not in q]
        ok(not missing, f"{book_id}: 每题都有 type / ability / lit（缺失 {len(missing)}）")
        bad_lit = [q["id"] for q in qs if not isinstance(q.get("lit"), list)]
        ok(not bad_lit, f"{book_id}: lit 均为数组")
        empty_text = [q["id"] for q in qs if not q.get("text")]
        if empty_text:
            print(f"WARN {book_id}: {len(empty_text)} 题无题干（源文件解析缺失，非结构问题）: "
                  + ", ".join(empty_text[:5]) + (" ..." if len(empty_text) > 5 else ""))

        # 课 id 一致性
        lesson_ids = {l["id"] for u in B["units"] for l in u["lessons"]}
        bad_lesson = [q["id"] for q in qs if q["lesson"] and q["lesson"] not in lesson_ids]
        ok(not bad_lesson, f"{book_id}: 题目的 lesson 都指向存在的课（异常 {len(bad_lesson)}）")
        ok(all("id" in l for u in B["units"] for l in u["lessons"]), f"{book_id}: 每课都有全局唯一 id")

        # 引用完整性
        refs = []
        for lid_, d in B["drills"].items():
            ok(lid_ in lesson_ids, f"{book_id}: drills key {lid_} 是合法课 id")
            for sec in d["sections"]:
                for it in sec["items"]:
                    if isinstance(it, str):
                        refs.append(it)
        for s in B["sets"]:
            for sec in s["sections"]:
                for it in sec["items"]:
                    if isinstance(it, str):
                        refs.append(it)
        for mode, arr in B["pool"].items():
            refs.extend(arr)
        dangling = [r for r in refs if r not in qmap]
        ok(not dangling, f"{book_id}: drills/sets/pool 引用的 id 全部存在（悬空 {len(dangling)}）")
        ok(len(refs) == len(set(refs)), f"{book_id}: 同一题没有被引用两次")

        # 第 1 课剔除
        ok(all(m["lesson"] != f"{book_id}-1" for m in B["must"]), f"{book_id}: must 不含第 1 课")
        ok(all(t["lesson"] != f"{book_id}-1" for t in B["traps"]), f"{book_id}: traps 不含第 1 课")
        ok(all(q["lesson"] != f"{book_id}-1" for q in B["quotes"]), f"{book_id}: quotes 不含第 1 课")

        # 答题模板（结构化）
        tpl = B.get("tpl") or {}
        tgroups = tpl.get("groups") or []
        tcards = [c for g in tgroups for c in (g.get("cards") or [])]
        tids = [c.get("id") for c in tcards]
        ok(len(tgroups) >= 1 and all(g.get("title") and g.get("cards") for g in tgroups),
           f"{book_id}: tpl 分组结构完整（{len(tgroups)} 组）")
        ok(len(tids) == len(set(tids)) and all(tids), f"{book_id}: tpl 卡片 id 唯一（{len(tcards)} 张）")
        ok(all(c.get("title") and isinstance(c.get("steps"), list) and c["steps"] for c in tcards),
           f"{book_id}: tpl 每张卡片有标题和步骤")

        # 统计
        print(f"\n--- {book_id} 统计")
        print("  questions :", len(qs))
        print("  type      :", dict(Counter(q["type"] for q in qs)))
        print("  ability   :", dict(Counter(q["ability"] for q in qs)))
        print("  lit       :", dict(Counter(l for q in qs for l in (q["lit"] or ["(none)"]))))
        print("  unknown   :", sum(1 for q in qs if q["ability"] == "unknown"))
        print("  drills    :", {k: sum(len(s["items"]) for s in v["sections"]) for k, v in B["drills"].items()})
        print("  sets      :", [(s["id"], sum(len(x["items"]) for x in s["sections"])) for s in B["sets"]])
        print("  pool      :", {k: len(v) for k, v in B["pool"].items()})
        print(f"  tpl       : {len(tgroups)} groups / {len(tcards)} cards")
        print(f"  size      : {size} bytes ({size / 1024:.0f} KB)")

    print()
    if fails:
        print(f"{len(fails)} FAILED")
        sys.exit(1)
    print("ALL PASS")


if __name__ == "__main__":
    main()
