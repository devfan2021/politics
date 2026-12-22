# 项目上下文（压缩版 · 供后续会话直接读）

## 目标
道法（道德与法治）期末复习站，核心「人教七上电子教材」，**开卷考**定位：
训练「看到题干 → 定位到第几课/哪一页 → 翻原文 → 结合材料套模板」。
**剔除第一单元第一课**（保留占位、不进任何练习/卡片/统计）。

## 部署
- repo: https://github.com/devfan2021/politics.git（main 源码 / gh-pages 产物）
- 线上: https://devfan2021.github.io/politics/ （Action: .github/workflows/deploy-pages.yml，发布 site/）
- `resources/` 不入库；用户需在 Settings→Pages 选 gh-pages 分支。

## 目录
- `resources/7上/` 原始 PDF（51 份，gitignore）
- `work/txt/` 47 份提取文本（PDF 基名.txt）
- `work/parse_exam.py` 通用考试/练习解析器
- `work/build_data.py` 主数据构建 → `site/js/data.js`
- `work/build_extra.py` 练习/模拟卷/问答包/方法文档解析
- `work/smoke.js` 冒烟测试（`node work/smoke.js`，41 项全过）
- `site/`：index.html（极简壳）、css/style.css、js/app.js（v4，单文件 SPA）、assets/pdfs/（仅 6 份 PDF，25MB）

## 数据（window.DATA，~1.1MB JSON）
| 字段 | 内容 |
|---|---|
| units | 4 单元 × 课；lesson 含 {no,title,sections,pages,map}；L1 为占位 removed:true；sections = [{section,q,a,key}]，q 里带「（P10、P11）」页码 |
| must52 / easy29 / quotes | 49 / 28 / 24 条（已剔 L1） |
| mc / subj | 期末100题（含 options/answer/analysis）+ 期末42主观（answer），带 lesson/unit |
| drills | 12 课分层练习 → {no:{title,sections:[{title,items:[{type,n,text,options,answer,analysis}]}]}} 共 176 题 |
| exams | 12 套：m1a m1b m3 mid1 mid2 top1-4 sm23 ss36 mm70，共 398 题，同样 section/items 结构 |
| early / outline / sticker | 早背晚默 52 组、背诵提纲 26 组、课课贴 26 组，items=[{n,q,a}] |
| how | 2 篇答题方法/模板文档 blocks=[{t:h2/h3/p,x}] |

## 解析器要点（parse_exam.py）
- clean(): 去 JUNK（页码/水印/版本；`SHORT_HDR` 出现≥3 次才当页眉去重）
- answer_part(): 找「（解析版）」或重印头，只取带答案流
- split_sections(header_pat) / split_questions(QNUM `^(\d{1,2})[．.]`)
- parse_qblock(): mc 靠 A．B．C．D． 有序检测；答案取【答案】/【解析|详解】
- parse_exam(): 同 section 同号题合并且优先取带答案副本；**全局去重 key=(no, 去掉前导（…）标签的题干前14字)**；无答案无选项且 <90 字的编号块当代答流碎片并回上一题解析
- parse_qa_file(header_pat) → Q&A 分节；split_qa 按「？\n」切问答
- 一课一练 25 卷：学生版+解析版 → 统一按"内联解析"流解析已修复（全部 13/15 题有答案）

## 前端（app.js v4）
- hash 路由：`#/` `#/u/N` `#/lesson/N` `#/find/[q]` `#/flash/[must|easy|quotes|flash]` `#/mem/[early|outline|sticker]` `#/quiz/[rand|mm70|mc|subj]` `#/exams` `#/exam/ID` `#/tips/[how|easy|quotes]` `#/lib`
- 导航：教材知识 / 定位器 / 刷题 / 模拟考 / 技巧 / 模糊记忆 / 背诵 / 资源库
- IDX 运行时索引（约 800+ 条）→ 定位器词条全文检索，命中显示 单元·课·P页 + 高亮 + 跳转按钮
- 教材原文直跳：`assets/pdfs/textbook.pdf#page=${p}`（**PDF 页 = 印刷页，零偏移**，已验证）
- TPL 浮条：开卷答题三步法（审题眼→定位器→模板）
- 进度 localStorage key `df7a.done` {flash:{},quiz:{},mock:{}}
- 卡片渲染注意：`innerHTML` 拼出的题目不会带事件，需二次绑定（vExam/vLesson drill 已有处理）

## 保留的 6 份 PDF
textbook.pdf、map-1~4.pdf（思维导图，无文本层）、answers-7a.pdf（无文本层）
其余 36 份已全转原生 HTML。

## 放弃/未做
- 纯图片 PDF OCR（tesseract 缺 chi_sim 中文包）
- Chrome headless 不可用（mach-port crash），验证靠 `node work/smoke.js`（vm + stub DOM）

## 常用命令
```
python3 work/build_data.py      # 重建 site/js/data.js（在仓库根跑）
node work/smoke.js              # 冒烟测试
git add -A && git commit -m "..." && git push   # 触发 Pages
```

## 已知小瑕疵
- 少量重印卷题解析缺失（约 4%：mid2/top1-4 个别题无 answer），UI 不显示「看答案」按钮
- `work/chk.py`、`work/spot.py` 为调试脚本，可忽略/删除
