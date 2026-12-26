# 多册扩展 S1–S2 实施计划

- 日期：2026-12-27
- 依据：[2026-12-27-multibook-zhongkao-design.md](../specs/2026-12-27-multibook-zhongkao-design.md) 第 2、3、6 节
- 范围：S1（构建参数化）+ S2（册切换与跨册取题）。S3 内容生产、S4/S5 中考不在本轮
- 硬约束：S1 结束后 7a 产物必须与现状**逐字节一致**；S2 结束前 `smoke.js` 全过
- **状态（2026-12-27）**：S1、S2 已完成并推送（`cc3df94`、`e6df44a`）；**S3–S5 暂缓**——其他年级与中考内容暂不做，多册能力先留在代码里备用

## 关键事实（动手前确认）

| 位置 | 现状 |
|---|---|
| `work/build_data.py` 598 行 | 常量 `MC_TOPIC`(180) / `UNITS_META`(317) / `LESSONS`(353) / `LESSON_UNIT`(368) / `BOOK_ID`(371) 全部写死 7a |
| `parse_*` 签名 | `parse_kno()` `parse_must52()` `parse_easy()` `parse_quotes()` `parse_mc()` `parse_subj()` 内部写死文件名 |
| `write_books(book)`(435) / `report(book)`(449) / `main()`(467) | 写 `site/js/books/7a.js`，变量名 `BOOK_DATA_7A` |
| `site/js/app.js` 33 行 | `loadScript()` 在 IIFE 内；按 `plan.book` 找 meta 后 `POL.boot(meta, data)` |
| `site/js/core.js` 309 行 | `POL.boot`(110) 设 `POL.book`/`POL.qmap`；`POL.q`(123)；`POL.IDX()`(157)；`LEGACY`(265-285) 写死 `7a` |
| views 依赖 | 全部只用 `P.book`、`P.book.book`、`P.IDX()`，**没有直接用 `POL.qmap`** |

两个坑：

1. `work/books/7a.py` 文件名数字开头，**不能 `import`**，必须用 `importlib.util.spec_from_file_location` 按路径加载。
2. `POL.IDX()` 目前返回模块级 `IDX`，视图在闭包里调它；改成按册取时**不能破坏这个调用方式**（无参调用返回当前册）。

---

## S1 构建参数化

### T1 抽出 `work/books/7a.py`

- 新建 `work/books/7a.py`，含 `META` / `UNITS` / `LESSONS` / `SOURCES` / `FIXES` 五个字典：
  - `META`：`id/grade/term/title/edition/mode/examMinutes/kind/order`
  - `UNITS`：从现有 `UNITS_META` 搬，键为单元号
  - `LESSONS`：从 `LESSONS` + `LESSON_UNIT` **合并**，每课 `{title, pages, map, unit, removed?}`；第 1 课加 `"removed": True`
  - `SOURCES`：把六个 `parse_*` 里的文件名提到这里（`kno/must/easy/quotes/mc/subj`）
  - `FIXES`：`MC_TOPIC` 改为 `topic`，另加 `mc`/`subj`/`quotes`/`easy` 的人工修正映射（现有代码里的硬编码修正表）
- `build_data.py` 加 `load_book(book_id)`：用 `importlib.util.spec_from_file_location("bookcfg_" + book_id, f"work/books/{book_id}.py")` 加载
- 删掉 `build_data.py` 里的 `MC_TOPIC`/`UNITS_META`/`LESSONS`/`LESSON_UNIT`/`BOOK_ID` 五个常量，改为运行时从 cfg 取
- **验收**：`python3 -c "import sys;sys.path.insert(0,'work');from build_data import load_book;c=load_book('7a');print(c.META['id'], len(c.LESSONS), len(c.SOURCES))"` 输出 `7a 13 6`

### T2 解析器参数化

- 六个 `parse_*` 改为接受 `src`（文件名）+ `cfg`，内部不再出现任何 7a 字面量
- `clean_lines()` 的 `skip_prefixes` 从 `cfg.META` 取（7a 是「七上道法·知识点梳理（详）」这类页眉）
- `lid(no)` / `loc_of(no)` / `make_question()` 用 `cfg.META["id"]` 替代 `BOOK_ID`
- 课 → 单元：删 `LESSON_UNIT`，改读 `cfg.LESSONS[no]["unit"]`
- 课 1 处理：`cfg.LESSONS[1].get("removed")` 为真时输出占位课（行为不变）
- **验收**：`grep -n "7a\|七上" work/build_data.py` 只应出现在注释与默认参数里，不应出现在逻辑分支中

### T3 CLI 与索引合并

- `main()` 支持 `--book <id>` 与 `--all`；无参数时等价 `--book 7a`（向后兼容）
- 新增 `write_index(entries)`：读现有 `site/js/books/index.js`，按 `id` 覆盖，按 `META["order"]` 排序，写回 `window.BOOKS_INDEX = [...]`
- 索引条目加 `kind` 与 `order` 两个字段（7a 的 `order` = 71）
- `write_books()` 输出变量名 `BOOK_DATA_{id.upper()}`（保持 `BOOK_DATA_7A`）
- **验收**：`python3 work/build_data.py --book 7a` 后 `site/js/books/index.js` 仍只有 1 条、字段含 `kind/order`；再跑一次结果不变（幂等）

### T4 回归比对（S1 的硬门槛）

- 动手前：`cp site/js/books/7a.js /tmp/7a.before.js`
- 完成后：`python3 work/build_data.py --book 7a && diff /tmp/7a.before.js site/js/books/7a.js`
- **验收**：`diff` 无输出（逐字节一致）；`python3 work/check_data.py` 全过；`node work/smoke.js` 50 项全过
- 若有差异，必须逐项解释（题量 / id 集合 / type·ability 分布 / 体积），不允许「大概一致」

---

## S2 册切换与跨册取题

### T5 core.js：按册缓存与切换 API

- 新增模块级：`const BOOKS = {}; const QMAPS = {}; const IDXS = {};` 与 `let CURRENT = "";`
- `POL.boot(meta, data)` 改为：`BOOKS[meta.id] = data; QMAPS[meta.id] = qmap; IDXS[meta.id] = idx; CURRENT = meta.id;`
- 保留别名：`POL.book` / `POL.qmap` / `POL.current` / `POL.IDX()` 均指向当前册（视图零改动）
- 新增 API：
  - `POL.loadScript(src, cb)`（从 app.js 移入）
  - `POL.ensureBook(id, cb)`：已加载直接回调；否则 `loadScript(meta.file)` 后注册
  - `POL.switchBook(id, cb)`：`ensureBook` → `POL.boot` → 写 `state.plan.book` → 回 `#/`
  - `POL.q(id)`：先查当前册，未命中按 `id.split(".")[0]` 找册，已加载则取，未加载返回 `null`（不阻塞渲染）
  - `POL.booksMeta()`：返回 `window.BOOKS_INDEX`
- **验收**：`POL.boot` 后 `POL.book === BOOKS["7a"]`、`POL.IDX() === IDXS["7a"]`；切换后全部别名指向新册

### T6 app.js 改用 ensureBook

- 删掉 app.js 内的 `loadScript`，改调 `POL.loadScript`
- 启动逻辑：取 `plan.book || index[0].id` → `POL.ensureBook(id, ...)` → `POL.boot`
- 加载失败提示不变
- **验收**：`node work/smoke.js` 仍全过（冒烟里的启动路径要走通）

### T7 册切换器 UI

- 位置：`views/home.js` 顶部 header 右侧（移动端一行可横向滚动 chips）
- 数据源：`POL.booksMeta()`；当前册高亮
- 交互：点击 → `POL.switchBook(id)` → 重新渲染复习台
- 只在一册时**隐藏**（避免 7a 单册期出现无用控件）
- **验收**：注入假 `7b` 后复习台出现两个 chip，点击切换后页面标题/单元数变成 7b 的

### T8 跨册错题分组

- `views/exam.js` 错题本：把 `wrong` 按 `qid.split(".")[0]` 分组
- 默认只渲染当前册分组；其他册显示「7下（3 题）」可点开，点开时 `ensureBook` 拉取后展开
- 未加载册的条目先显示占位（题干「加载中…」），避免空白
- **验收**：7a 有 1 条错题、假 7b 有 1 条错题时，错题本显示两个分组，当前册展开、另一册折叠

### T9 旧 hash 重定向用当前册

- `LEGACY` 里 `[/^lesson\/(\d+)$/, ...]` 的 `7a` 换成 `POL.current || (window.BOOKS_INDEX||[])[0].id`
- **验收**：切到 7b 后访问 `#/lesson/3` 跳到 `#/book/lesson/7b-3`

### T10 冒烟新增断言

在 `work/smoke.js` 里注入假 7b 夹具（2 课、3 题，内存构造，不落盘）：

1. `POL.switchBook("7b")` 后 `POL.current === "7b"`、`POL.IDX().length === 2`
2. 跨册取题：`POL.q("7a.mc.1")` 能取到 7a 的题（册已加载）
3. 错题分组：`wrong` 含 7a 与 7b 各一条时，分组数 = 2
4. 旧 hash：`#/lesson/3` 在 7b 下解析为 `#/book/lesson/7b-3`

- **验收**：`node work/smoke.js` 全过（预计 50 → 54 项）

### T11 文档与提交

- 更新 `work/CONTEXT.md`：构建命令改为 `--book/--all`、新增 `work/books/` 目录说明、册切换器位置
- 提交拆两次：`refactor(build): 册配置化`（S1）与 `feat(site): 册切换与跨册错题`（S2），中间状态都要能跑

---

## 顺序与回滚

```
T1 → T2 → T3 → T4（S1 收口，必须 diff 为空）
                    ↓
              T5 → T6 → T7 → T8 → T9 → T10 → T11（S2 收口）
```

- S1 任何一步出问题：`git checkout work/build_data.py site/js/books/` 即可回到现状，因为 S1 只动构建侧
- S2 出问题：`git checkout site/js/core.js site/js/app.js site/js/views/` 回 v5；数据层不受影响
- 两次提交都推送后再做 S3（7下内容），避免把内容问题和架构问题混在一起排查

## 不在本轮

- 7下真实内容（S3）、中考专题册与组卷器（S4/S5）
- 跨册全局搜索（`POL.search(q,{allBooks:true})`）——留到中考阶段，本轮只保证 `POL.q` 能跨册取单题
