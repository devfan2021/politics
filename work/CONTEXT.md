# 项目上下文（压缩版 · 供后续会话直接读）

## 目标
道法（道德与法治）复习站，**开卷考**定位，训练「看到题干 → 定位到第几课/哪一页 → 翻原文 → 套模板」。
本轮做 7 上（7a）期末；数据模型已多册化，后续 7下/8/9/中考只加数据文件。
**剔除第一单元第一课**（保留占位 `removed:true`，不进任何练习/卡片/统计）。

## 部署（纯静态，无后端 / 无发布时构建）
- repo: https://github.com/devfan2021/politics.git（main 是唯一源码分支）
- 线上: https://devfan2021.github.io/politics/
- 发布链路：push 到 main（改动在 `site/**`）→ Actions `deploy-pages.yml` → upload-pages-artifact 打包 `site/` → deploy-pages 发布；也可在 Actions 页手动 Run workflow（有 `workflow_dispatch`）
- **仓库 Settings → Pages → Source 必须选 “GitHub Actions”**（不是 Deploy from a branch）
- 历史 `gh-pages` 分支为早期遗留，已不再使用，勿再按它判断线上版本
- 本地预览：直接双击 `site/index.html` 即可（册数据用 `<script>` 注入、路由用 hash，不受 file:// CORS 限制）；或 `cd site && python3 -m http.server 8000`
- 进度全部存浏览器 localStorage（`politics.v5`），换设备/清缓存即丢，无云同步
- `resources/` 不入库；推送需绕过失效代理：`git -c 'http.https://github.com/.proxy=' push origin main`

## 设计文档
- 设计：[docs/superpowers/specs/2026-12-26-politics-site-replan-design.md](../docs/superpowers/specs/2026-12-26-politics-site-replan-design.md)
- 实施计划：[docs/superpowers/plans/2026-12-26-politics-site-replan-plan.md](../docs/superpowers/plans/2026-12-26-politics-site-replan-plan.md)

## 目录
- `resources/7上/` 原始 PDF（51 份，gitignore）
- `work/txt/` 47 份提取文本
- `work/parse_exam.py` 通用考试/练习解析器
- `work/build_extra.py` 练习/模拟卷/问答包/方法文档解析
- `work/books/<id>.py` 册配置（META/UNITS/LESSONS/SOURCES/FIXES）—— 新增一册只写这一份
- `work/build_data.py` 主构建（`--book` / `--all`）→ `site/js/books/index.js` + `site/js/books/<id>.js`
- `work/check_data.py` 数据校验（只读，退出码 0 才算过）
- `work/smoke.js` 冒烟测试（`node work/smoke.js`，58 项）
- `site/`：index.html、css/style.css、js/{core.js, app.js, books/, views/}、assets/pdfs/（6 份 PDF）

## 前端（v5）
- `js/core.js`：`window.POL` 命名空间 —— store / state / 路由 / 旧 hash 重定向 / `itemEl` / `page` / `IDX` / 错题与掌握度
- `js/views/*.js`：book / drill / exam / home，各自挂 `POL.views.*`（加载顺序见 index.html）
- `js/app.js`：启动器，读 `BOOKS_INDEX` → `POL.ensureBook()` → `POL.boot()`
- 按册缓存（S2）：`POL.books/qmaps/idxs` 内部缓存，`POL.current()` 当前册 id，`POL.ensureBook(id,cb)` 懒加载，`POL.switchBook(id)` 切册回 `#/`；`POL.book/qmap/IDX()` 仍是当前册别名（视图零改动）
- 跨册取题：`POL.q(id)` 先查当前册，再按 id 前缀（`7a.mc.3` → `7a`）找已加载册
- 册切换器：复习台顶部 chips，仅 `BOOKS_INDEX.length > 1` 时渲染
- 错题本按册分组（`details.wbook`）：当前册默认展开，未加载册点按钮才 `ensureBook`
- 路由：`#/`（复习台）`#/drill/{locate|page|tpl}` `#/book` `#/book/u/N` `#/book/lesson/7a-2` `#/book/lib`
  `#/exam` `#/exam/set/ID` `#/exam/pool/{mc|subj|drill}` `#/exam/wrong` `#/exam/tpl/{how|traps|quotes}`
- 旧 hash（`#/u/N` `#/lesson/N` `#/find` `#/flash/*` `#/mem/*` `#/quiz/*` `#/exams` `#/exam/ID` `#/tips/*` `#/lib`）全部重定向
- 本地状态 key `politics.v5`：`{wrong, mock, plan, drill:{locate,page,tpl}.byLesson, migrated}`
- 旧 `df7a.done` 只读迁移为 `legacy` 计数，旧 key 不删
- 错题：答错入池，连对 2 次（`streak>=2`）自动消错
- 掌握度：`0.5*情境定位 + 0.3*页码定位 + 0.2*要点自评`，0 未接触 / 1 见过 / 2 能定位 / 3 能答
- 卡片渲染注意：`innerHTML` 拼出的题目不带事件，需在 `innerHTML` 之后重新绑定（`POL.render` 用 `appendChild` 而非 `outerHTML`）

## 多册状态
- S1（册配置化）、S2（册切换 + 跨册错题）已完成：`work/books/<id>.py` + `POL.ensureBook/switchBook` + 错题按册分组
- **S3–S5 暂缓**：其他年级（7下/8/9）与中考专题/真题暂不做；当前 `BOOKS_INDEX` 只有 7a 一条，册切换器单册时不渲染
- 相关文档：[设计](../docs/superpowers/specs/2026-12-27-multibook-zhongkao-design.md) · [S1-S2 计划](../docs/superpowers/plans/2026-12-27-multibook-s1-s2-plan.md)

## 数据（`window.BOOK_DATA_7A`）
| 字段 | 内容 |
|---|---|
| book | `"7a"` |
| units | 4 单元 × 课；lesson `{id:"7a-2", no, title, sections, pages, map, removed}`；L1 `removed:true` |
| questions | 统一题目池 **712** 题，id 规则 `7a.{mc|subj|drill|set}.…`，带 `type/ability/lit/diff/loc/src` |
| drills | `{ "7a-2": {title, sections:[{title, items:[qid 或 {text}]}]} }`，12 课 176 题 |
| sets | 12 套，sections items 同 drills 形态，共 394 题（另有 4 条资料内联） |
| pool | `{mc: 100 ids, subj: 42 ids}` |
| must / traps / quotes | 49 / 28 / 24 条（已剔 L1） |
| recite | `{early: 52 组, outline: 26, sticker: 26}` |
| tpl | 结构化答题模板：4 组 18 张卡（通用框架/选择题/高频题型/其他题型），`work/tpl_7a.py` 人工整理自两份方法资料，`parse_how` 优先用 cfg.TPL |

命题属性：`type` mc/short/analysis/debate/practice；`ability` info/apply/explain/argue/unknown；`lit` 字符串数组（五素养）。
`unknown` 0 题（sm23 题干已修）。

## 常用命令
```
python3 work/build_data.py --book 7a   # 只重建这一册（无参数等价 --book 7a）
python3 work/build_data.py --all       # 按 META.order 重建 work/books/ 下全部册
python3 work/check_data.py      # 数据校验（结构 / 引用 / 分布 / 体积）
node work/smoke.js              # 冒烟测试（58 项）
git add -A && git commit -m "..." && git -c 'http.https://github.com/.proxy=' push origin main
```

## 已知问题
- 少量重印卷题解析缺失（约 4%：mid2/top1-4 个别题无 answer）
- 本机 Chrome headless 不可用（mach-port crash）；沙箱内起静态服务用 curl 也连不通，验证主要靠 `node work/smoke.js`
- `work/chk.py`、`work/spot.py` 为调试脚本，可忽略/删除
