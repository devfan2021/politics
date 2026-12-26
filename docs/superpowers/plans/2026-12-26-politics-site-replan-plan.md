# 道法复习站 · 重构实施计划

- 对应设计：[2026-12-26-politics-site-replan-design.md](../specs/2026-12-26-politics-site-replan-design.md)
- 日期：2026-12-26
- 范围：7a（七年级上册）期末版落地 + 数据模型多册化
- 约束：无构建工具（纯 `<script>` 顺序加载）· 纯前端 localStorage · GitHub Pages 部署

## 0. 基线（动手前先跑一遍）

```
python3 work/build_data.py     # 确认现有产物可重建
node work/smoke.js             # 确认 41 项全过
ls -l site/js/data.js          # 记录当前体积（约 1.1MB）
```

基线不通过不进入阶段 1。

## 1. 任务总览与依赖

```
阶段1 数据层  T1 ─→ T2 ─→ T3 ─→ T4
                              │
阶段2 前端骨架 T5 ─→ T6 ─→ T7 │
                              │
阶段3 页面     T8 ─ T9 ─ T10 ─ T11 ─→ T12
                              │
阶段4 验收     T13 ─→ T14 ─→ T15
```

- 阶段 1 独立于阶段 2，可并行推进。
- 阶段 3 的四个 view 依赖 T5/T6/T7 完成，彼此无依赖，可按 T8 → T9 → T10 → T11 顺序做（由简到繁）。
- 旧 `site/js/data.js` 与旧 `app.js` 保留到 T11 完成，作为回滚基线；T14 通过后再删。

## 2. 阶段 1：数据层

### T1 `classify()` 命题属性标注

**文件**：`work/build_data.py`

- 新增 `classify(item, src)` → `(type, ability, lit)`，按设计文档 7.4 的规则表实现。
- `lit` 为**字符串数组**（如 `["健全人格", "法治观念"]`），多素养时并列，便于按素养筛题。
- 单元 → 素养映射：u1 健全人格；u2 道德修养；u3 健全人格 + 法治观念；u4 责任意识 + 政治认同。
- 判不出 → `ability: "unknown"`，`lit: []`，不抛异常、不阻塞入库。
- 判定优先级（自上而下，命中即停）：辨析/评析 → 材料分析 → 实践探究 → 选择 → 其余主观 → `unknown`。

**验收**：跑完 build，打印 `type`/`ability`/`lit` 分布；`unknown` 占比 ≤ 20%；无字段缺失。

### T2 统一题目池 + id 引用化

**文件**：`work/build_data.py`

- id 规则：`7a.drill.{课号}.{序号}` / `7a.mc.{n}` / `7a.subj.{n}` / `7a.set.{setId}.{n}`。
- `questions` 为唯一题目数组，每条含 `id, book, lesson, unit, type, ability, lit, diff, text, options, answer, analysis, loc, src`。
- `drills` 与 `sets` 只存 id 引用：

```js
drills: { "7a-2": { sections: [{ title: "...", items: ["7a.drill.2.1", "7a.drill.2.2"] }] } }
sets:   [{ id: "m1a", unit: "第一单元", title: "...", note: "...",
           sections: [{ title: "...", items: ["7a.set.m1a.1"] }] }]
pool:   { mc: ["7a.mc.1", ...], subj: ["7a.subj.1", ...] }
```

- `diff` 取值：选择题默认 1，主观题默认 2，题面含「评析/辨析」或超 120 字默认 3；不追求精确，只用于排序。
- 第 1 课剔除规则不变（`must` / `traps` / `quotes` 里 `lesson !== 1`）。
- 知识类数据改名对齐设计：`must52 → must`、`easy29 → traps`、`how → tpl`、`early/outline/sticker → recite: { early, outline, sticker }`。

**验收**：`questions` id 无重复；`drills`/`sets`/`pool` 里引用的 id 全部存在；题量与基线一致（一课一练 176、套卷 398、期末 100 + 42）。

### T3 按册分包输出

**文件**：`work/build_data.py`

- 输出 `site/js/books/index.js`：

```js
window.BOOKS_INDEX = [{ id: "7a", grade: 7, term: 1, title: "七年级上册",
  edition: "人教统编", mode: "open", examMinutes: 40, file: "js/books/7a.js" }];
```

- 输出 `site/js/books/7a.js`：`window.BOOK_DATA_7A = { book, units, questions, drills, sets, pool, must, traps, quotes, recite, tpl }`。
- 课 id 改为 `7a-2` 形态，`units[].lessons[].id` 同步；`sections` 保持原结构。
- 序列化用 `indent=None` 紧凑输出（现在是 `indent=1`，这是体积大头）。

**验收**：`7a.js` ≤ 1.25MB（实测 1.18MB；正文占比 ~760KB，元数据仅 ~55KB，900KB 需删内容才可达，已放宽；线上 gzip 后 ~363KB）；`node -e` 能解析出 `window.BOOK_DATA_7A`。

### T4 数据校验脚本

**文件**：`work/check_data.py`（新建，只做校验，不参与构建）

校验项：id 唯一 / 引用完整 / 每道题 `type` 与 `ability` 非空 / `lit` 是数组 / 课 id 与 `lesson` 引用一致 / 打印各维度分布与体积。

**验收**：校验脚本退出码 0；输出体积与分布表。

## 3. 阶段 2：前端骨架

### T5 `core.js`

**文件**：`site/js/core.js`（新建）

- `window.POL`：`store`（localStorage 封装）、`state`（`politics.v5` 读写）、`esc` / `pg` / `$` / `$$` / `shuffle`、`itemEl`（题目渲染，保留现有交互与 📍 位置标签）、`IDX`（运行时索引，从统一题目池构建）、`SPRITE`、`page()` 外壳。
- 状态迁移：读到 `df7a.done` 且无 `politics.v5` 时，写入计数到 `legacy: {flash, quiz, mock}`，置 `migrated: true`，旧 key 不删。
- 提供 `POL.markWrong(qid)` / `POL.markRight(qid)` / `POL.mastery(lessonId)`，把错题与掌握度逻辑收在一处，view 只调用。

**验收**：`node -e` 编译通过；`POL.state` 读写不丢字段；迁移在 stub localStorage 下可复现。

### T6 路由与旧 hash 重定向

**文件**：`site/js/core.js`

- 路由表按设计文档 3.2 实现。
- 旧 hash 映射表按 3.3 实现，命中后 `location.replace` 到新 hash 并继续渲染。
- 未知路由回落 `#/`。

**验收**：13 组旧 hash 全部能落到新页面且不报错。

### T7 启动与按册加载

**文件**：`site/js/app.js`（重写为启动器）

- 读 `BOOKS_INDEX`，按当前册 `file` 动态注入 `<script>`，`onload` 后挂 `hashchange` 并首次渲染。
- 册选择：默认 `7a`；册 id 存 `politics.v5.book`，为后续多册预留。
- 加载失败给一句可见提示（不白屏）。

**验收**：`file://` 打开 `site/index.html` 无控制台报错；首屏渲染复习台。

## 4. 阶段 3：页面

### T8 教材 `views/book.js`

- `#/book` 四单元卡片（含单元掌握度条）；`#/book/u/:n` 课列表；`#/book/lesson/:id` 三 tab（考点 / 一课一练 / 思维导图）；`#/book/lib` 资源库。
- 考点带页码与「P 页 原文」直跳；★重点标记保留。
- 第 1 课 `removed: true` 占位，不进统计。
- 一课一练从 id 引用取题渲染。

**验收**：路由表 4 个页面可渲染；第 1 课占位正确；一课一练题数与数据一致。

### T9 三反射 `views/drill.js`

- **locate**：检索区（沿用现有高亮与三个出口）+ 自测区（4 选 1 候选课、5 秒计时、判对错、写 `drill.locate`）。
- **page**：显示考点问题 → 输入页码 → 15 秒计时 → 判对错 → 写 `drill.page`；判错给正确页码与 PDF 跳转。
- **tpl**：情境题干 → 要点逐条自评（把 `a` 按 ①②③ 拆条）→ 漏的写入 `wrong`（id `7a.tpl.{课号}.{序号}`）；顶部常驻评析题句式卡；子 tab「背诵抽问」用 `recite` 三组做抽问卡（自评记得/忘了）。
- 保留开卷三步法浮条。

**验收**：三个 tab 均可渲染；自测与页码训练能写入 `drill` 计数；要点自评能产生错题。

### T10 考场 `views/exam.js`

- 套卷列表：题量、完成状态、得分率。
- 限时模考：进入即计时（总时长 = 选择数 × 1 + 主观数 × 6 分钟）→ 倒计时条 → 到点自动交卷 → 客观题判分 → 得分率 + 错题清单 → 写 `mock` → 主观题自评入错题。
- 题库 `#/exam/pool/:mode`（mc / subj / drill），每轮 5 题，答错入 `wrong`。
- 错题本：列表（题型/能力标签、错次、来源）、筛选（课/题型/能力）、重做（连对 2 次消错）、顶部诊断句。
- 模板 `#/exam/tpl/:tab`（how / traps / quotes）。
- 修复 `done.mock[id] = null` 的旧 bug。

**验收**：交卷后刷新页面得分率仍在；错题闭环（答错 → 进错题本 → 连对 2 次 → 消错）可用；mm70 走套卷页而非题库。

### T11 复习台 `views/home.js`

- 倒计时条（首次进入弹出设定考试日期，默认 +14 天，可改）。
- 阶段判定（≥11 / 8-10 / 5-7 / 2-4 / 0-1 / <0）→ 今日 3 卡（热身 / 主线 / 收敛），每卡带时长与「为什么今天做这个」。
- 四单元掌握度条（点击进薄弱课）+ 一句诊断。
- 卡片完成状态按天重置（`plan.lastDay` 比对）。
- 重置进度保留二次确认。

**验收**：不同 `daysLeft` 能给出对应阶段主线；3 卡均可点击进入；掌握度随训练变化。

### T12 样式移动端优先

**文件**：`site/css/style.css`

- 375px 宽无横向滚动；导航改底部 4 项 tab 栏（移动端），桌面端自适应为顶部。
- 触控目标 ≥ 44px；正文字号 ≥ 15px；倒计时条与掌握度条样式。
- 沿用现有配色，不做整体视觉翻新。

**验收**：375px 视口无横向滚动；四个入口在底部栏可达。

## 5. 阶段 4：验收

### T13 冒烟测试重写

**文件**：`work/smoke.js`

- 改为按顺序 vm 加载 `core.js → books/index.js → books/7a.js → views/*.js → app.js`。
- 保留原 41 项中仍适用的断言（数据结构、题量、渲染路由），删除已下线路由断言。
- 新增 7 项（设计文档 8.4）：四入口路由 / 旧 hash 映射 / 错题闭环 / 掌握度计算 / 模考记录非空 / 题目池 id 唯一且引用完整 / `df7a.done` 迁移。

**验收**：`node work/smoke.js` 全过，退出码 0。

### T14 交付检查

- `7a.js` 体积 ≤ 1.25MB（实测 1.18MB；900KB 需删内容才可达，已放宽）。
- 本地 `file://` 打开无报错；复习台首屏正常。
- 375px 视口检查（Chrome headless 在本机不可用，改用浏览器自动化或人工目视）。
- 删除旧 `site/js/data.js`，确认无残留引用。

**验收**：四项全过。

### T15 更新项目上下文

**文件**：`work/CONTEXT.md`

- 更新目录结构、路由表、数据模型、状态 key（`politics.v5`）、常用命令、冒烟项数。
- 记录已下线入口与迁移方式，避免下次会话按旧结构找代码。

**验收**：文档与新代码一致。

## 6. 提交与回滚

- 建议拆 3 次提交：`feat(data): 题目池与命题属性` → `refactor(site): 四入口信息架构` → `test: 冒烟断言更新`。
- 推送需带 `-c 'http.https://github.com/.proxy='` 绕过未监听的本地代理。
- 回滚：阶段 1 产物为新增文件，旧 `data.js` 在 T14 前保留；前端任一阶段出错可 `git checkout site/js/app.js` 回到 v4。

## 7. 明确不做（本轮）

- 7下/8/9 内容生产、中考真题库、账号与云同步、教师端。
- 按能力自动组卷、按素养筛题入口（数据已备，UI 留到 8/9 年级）。
- 视觉整体翻新（只做移动端优先的必要调整）。
