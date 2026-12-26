# 多册扩展与中考接入设计

- 日期：2026-12-27
- 前置：[2026-12-26-politics-site-replan-design.md](2026-12-26-politics-site-replan-design.md)（v5 四入口架构，已完成）
- 目标：把「一册一站点」变成「一站点多册 + 中考」，让新增一册的成本降到「写一份配置 + 跑一次构建」
- 约束不变：纯静态 · 无构建工具（`<script>` 顺序加载）· 单人 localStorage · GitHub Pages

## 1. 现状盘点

v5 已经把多册的地基打好，但还有硬编码与缺失入口。

| 能力 | 状态 | 证据 |
|---|---|---|
| 按册动态加载 | ✅ | `app.js` 读 `BOOKS_INDEX`，注入 `meta.file` 后 `POL.boot()` |
| 课 id 全局唯一 | ✅ | `7a-2` 形态，`drills/sets/pool` 只存 id 引用 |
| 题目命题属性 | ✅ | `type/ability/lit/diff/loc/src` 已在统一题目池 |
| 状态按 id 存 | ✅ | `politics.v5` 的 `wrong/mastery/mock` 键都是全局 id，跨册天然不冲突 |
| 路由用 id 不用课号 | ✅ | `#/book/lesson/:id`、`#/exam/set/:id` |
| **册切换入口** | ❌ | `app.js` 读 `POL.state.plan.book`，但没有任何 UI 能改它 |
| **构建脚本参数化** | ❌ | `BOOK_ID`/`LESSONS`/`LESSON_UNIT`/`UNITS_META`/`MC_TOPIC` 与 `parse_kno/parse_mc/parse_subj` 的固定文件名全部写死 7a |
| **旧 hash 重定向** | ⚠️ | `core.js` 的 `lesson/(\d+)` 映射写死 `7a` |
| **跨册取题** | ❌ | `POL.qmap` 只有当前册，跨册错题会「查不到题」 |
| **中考语义** | ⚠️ | 五题型 / 四能力 / 五素养已建好；缺真题属性与组卷器 |

## 2. 数据层：把「册」变成配置

### 2.1 目录

```
work/
  books/
    7a.py        # 现有 7a 常量迁入（meta / units / lessons / sources / fixes）
    7b.py        # 新增一册只写这一份
    ...
    zk.py        # 中考专题册（kind="exam"）
  build_data.py  # 保留解析器与汇总逻辑，只认配置，不再认识具体册
```

### 2.2 配置字段

```python
# work/books/7b.py
META = {
    "id": "7b", "grade": 7, "term": 2, "title": "七年级下册",
    "edition": "人教统编", "mode": "open", "examMinutes": 40,
    "kind": "textbook",          # textbook | exam
    "order": 72,                 # 索引排序用（grade*10 + term）
}
UNITS = {1: {"title": "...", "intro": "...", "activity": [...]}, ...}
LESSONS = {1: {"title": "...", "pages": [1, 12], "map": 1, "unit": 1}, ...}
SOURCES = {
    "kno":    "七下道法知识点总结-新版_七下道法知识点梳理（详）.txt",
    "must":   "...52个必背重点.txt",
    "easy":   "...29个易错易混知识点.txt",
    "quotes": "...教材名言蕴含的道理.txt",
    "mc":     "...【选择题】期末专练100题.txt",
    "subj":   "...【主观题】期末专练42题.txt",
}
FIXES = {
    "mc":   {17: 3, 51: 8},      # 人工纠正的课号
    "subj": {1: 2, 8: 3},
    "quotes": [...],             # 按序号映射课号
    "easy":   [...],
    "topic": {1: ["关键词"], ...},  # 用于自动判课的词表
}
```

规则：

- 解析器（`parse_exam` / `parse_kno` / `parse_mc` / `parse_subj`）只从 `SOURCES` 取文件名，函数签名加 `src` 参数，不再拼死文件名。
- 课号 → 单元归属从 `LESSONS[no]["unit"]` 读，删掉独立的 `LESSON_UNIT` 表（两者合并，避免重复维护）。
- 第 1 课剔除规则保留：配置里 `LESSONS[1]["removed"] = True` 时输出占位课。
- id 规则不变：`{book}.{mc|subj|drill|set}.{...}`，课 id `{book}-{no}`。

### 2.3 构建命令与索引合并

```bash
python3 work/build_data.py --book 7b     # 只重建这一册
python3 work/build_data.py --all         # 按 order 重建 index 里所有册
```

`--book` 的产物：

1. `site/js/books/7b.js`（`window.BOOK_DATA_7B`）
2. 合并 `site/js/books/index.js`：同 id 覆盖，其余保留，按 `order` 排序

索引条目在现有字段上加 `kind` 与 `order`，删掉冗余（`file` 可由 id 推出，保留以便显式）：

```js
window.BOOKS_INDEX = [
  { id:"7a", grade:7, term:1, title:"七年级上册", edition:"人教统编",
    mode:"open", examMinutes:40, kind:"textbook", order:71, file:"js/books/7a.js" },
];
```

**新加一册的前端改动量为零**——册切换器会自动把它列出来。

## 3. 前端：册切换与跨册取题

### 3.1 册切换器

- 位置：复习台 header 右侧（桌面）/ 头部一行 chips（移动端横向滚动）。
- 数据源：`window.BOOKS_INDEX`。
- 交互：点选 → `POL.switchBook(id)` → 写 `state.plan.book` → 注入 `meta.file`（已加载则跳过）→ `POL.boot(meta, data)` → 回到 `#/`。
- 状态：当前册高亮；未加载的册显示加载中。

### 3.2 数据与索引按册缓存

```js
POL.books = {};        // id → BOOK_DATA
POL.qmaps = {};        // id → { qid: question }
POL.idx = {};          // id → IDX 数组
POL.current = "7a";    // 当前册 id
```

- `POL.q(id)` 先查当前册 `qmap`，未命中按 `id.split(".")[0]` 找册，册未加载时触发 `POL.ensureBook(bookId, cb)` 后再取。
- `POL.search(q)` 默认只搜当前册；`POL.search(q, {allBooks:true})` 搜已加载的全部册（中考阶段用）。
- 兼容：`POL.book` / `POL.qmap` 保留为当前册的别名，旧 view 代码不用改。

### 3.3 跨册错题

错题本的 `wrong` 键是全局 id（如 `7a.mc.12`、`8b.set.top1.3`）。渲染时按册分组：

```
7上（12 题）  8下（3 题）  中考（5 题）
```

- 默认只渲染当前册分组，其余分组显示计数，点开时 `ensureBook` 拉取那一册再展开。
- 掌握度、模考成绩同理按册隔离，复习台的「四单元掌握度」只统计当前册。

### 3.4 旧 hash 重定向

`core.js` 里 `lesson/(\d+)` → 用当前册 id 拼：`book/lesson/${POL.current}-${no}`，不再写死 `7a`。

## 4. 中考册（kind = "exam"）

### 4.1 语义映射

复用同一套数据结构，只换语义：

| 教材册 | 中考册 |
|---|---|
| `units` = 单元 | `units` = **专题**（法治观念 / 生命安全 / 责任担当 / 时政热点 / 题型专项） |
| `lessons` = 课 | `lessons` = **子专题** |
| 考点 → 定位 → 一课一练 | 真题 → **按素养/题型筛** → 组卷 |
| 三反射训练 | 只保留「情境→考点」与「考点→句式」；页码定位无意义（无教材页码） |

前端按 `meta.kind` 分支：

- `textbook`：四入口全开
- `exam`：隐藏「考点→页码」，`#/book` 标题改为「专题」，`#/exam` 增加「组卷」入口

### 4.2 中考题目额外字段

```js
{
  id: "zk.paper.2024sh.12",
  book: "zk", unit: 1, lesson: "zk-1",
  type: "analysis", ability: "explain", lit: ["法治观念"],
  diff: 2, text: "...", options: [], answer: "...", analysis: "...",
  loc: "2024 上海 · 第 12 题", src: "2024 上海中考",
  year: 2024, region: "上海", score: 6, paper: "2024sh"     // 新增
}
```

- `paper` 用于整卷还原（一套真题 = 一个 `sets` 条目）。
- `score` 用于组卷时的分值合计。

### 4.3 组卷器

```js
POL.buildPaper({ ability: ["argue"], lit: ["法治观念"], type: ["analysis"], n: 5 })
// → { id: "custom", title: "法治观念 · 论证探究 5 题", sections: [{title, items:[qid]}] }
```

- 筛选条件为空 = 不限；按 `diff` 升序 + 随机打散取前 n 题。
- 生成的卷子直接塞进 `POL.tempSet`，复用 `#/exam/set/custom` 的倒计时、判分、错题入池逻辑，不另写页面。
- 入口：`#/exam/build`（三个多选 chips：素养 / 能力 / 题型 + 题量）→ 生成 → 跳转。

### 4.4 数据体积

中考真题若累积到数千题，`zk.js` 可能到 3–4MB。届时按 `paper` 拆分：`zk.js` 只放索引（id/type/ability/lit/首句），整卷放 `zk-papers/*.js` 按需注入。**本轮不做**，先按单文件，超过 2MB 再拆。

## 5. 状态与兼容

- `politics.v5` 增加 `book: "7a"`（当前册）；缺失时默认 `index[0].id`。
- 无需数据迁移：新增字段均可缺省，旧 `wrong/mock/mastery` 键本来就是全局 id。
- 旧 hash 重定向改按当前册拼，行为对 7a 用户不变。

## 6. 实施阶段与验收

| 阶段 | 内容 | 验收 |
|---|---|---|
| **S1 参数化** | 拆 `work/books/7a.py`；`build_data.py` 加 `--book`/`--all`；索引合并 | `--book 7a` 产物与现有 `7a.js` 内容一致（题量/id/分布不变），`check_data.py` + `smoke.js` 全过 |
| **S2 册切换** | 切换器 UI、`POL.books/qmaps/idx` 按册缓存、`ensureBook`、跨册错题分组、旧 hash 用当前册 | 手工造一册假 `7b`（只含 2 课）能切换、能答题、错题跨册不串；冒烟新增 3 项 |
| **S3 7下内容** | 写 `work/books/7b.py` + 跑构建 + 补导图/PDF | 7下四入口可用，`check_data.py` 通过 |
| **S4 中考专题册** | `kind:"exam"` 分支、专题数据、组卷器、`#/exam/build` | 组卷 5 题能限时做完并判分、错题入池 |
| **S5 中考真题** | 真题属性、整卷还原、年份/地区筛选 | 一套真题能整卷限时，得分率入 `mock` |

依赖：S1 → S2 → S3；S4 依赖 S2（跨册索引）；S5 依赖 S4。

> **状态（2026-12-27）**：S1（参数化）、S2（册切换）已完成并推送；**S3（7下内容）、S4（中考专题册）、S5（中考真题）暂缓**，其他年级与中考暂不做。多册能力已就位但当前只有 7a 一册，册切换器在单册时不渲染，用户无感。

## 7. 风险与对策

| 风险 | 对策 |
|---|---|
| 参数化改动破坏 7a 产物 | S1 验收以「产物与现状逐项一致」为准（题量、id、type/ability 分布、体积） |
| 配置字段过多，写新册仍麻烦 | 提供 `work/books/_template.py` 模板；缺省字段有默认值 |
| 多册后错题本串册 | 错题分组默认只显示当前册，未加载册点开才拉取 |
| 中考真题体积膨胀 | 超过 2MB 再按 `paper` 拆包（S5 预留） |
| 中考「三反射」语义错位 | 按 `kind` 关掉页码定位，避免出现「翻不到页码」的死路 |
