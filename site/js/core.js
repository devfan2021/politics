/* 道法复习站 · core.js —— 命名空间 / 状态 / 路由 / 组件
   依赖：无（views 只往 POL.views 上挂载，app.js 最后启动） */
window.POL = (function () {
  "use strict";
  const POL = { views: {} };

  /* ---------- 基础工具 ---------- */
  POL.$ = (s, r) => (r || document).querySelector(s);
  POL.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
  POL.esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  POL.pg = (s) => { const m = /P(\d+)/.exec(s || ""); return m ? +m[1] : 0; };
  POL.shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  POL.UNITS = ["一", "二", "三", "四"];
  POL.TYPES = { mc: "选择", short: "简答", analysis: "材料分析", debate: "辨析", practice: "实践探究" };
  POL.ABILITY = { info: "获取信息", apply: "调动知识", explain: "描述阐释", argue: "论证探究", unknown: "未标注" };

  /* ---------- 存储 ---------- */
  const KEY = "politics.v5";
  const LEGACY_KEY = "df7a.done";
  POL.store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  };

  const emptyDrill = () => ({ n: 0, hit: 0, ms: 0, byLesson: {} });
  const emptyState = () => ({
    v: 5,
    wrong: {},
    mock: {},
    plan: {},
    drill: { locate: emptyDrill(), page: emptyDrill(), tpl: emptyDrill() },
    migrated: false,
  });

  function normalize(s) {
    const e = emptyState();
    const out = Object.assign(e, s);
    out.v = 5;
    ["locate", "page", "tpl"].forEach((k) => {
      out.drill[k] = Object.assign(emptyDrill(), out.drill[k] || {});
      out.drill[k].byLesson = out.drill[k].byLesson || {};
    });
    return out;
  }

  /* 旧版 df7a.done 只有计数，没有错题明细，如实迁移为 legacy 计数 */
  function loadState() {
    const cur = POL.store.get(KEY, null);
    if (cur && cur.v === 5) return normalize(cur);
    const s = emptyState();
    const old = POL.store.get(LEGACY_KEY, null);
    if (old) {
      const n = (o) => Object.values(o || {}).reduce((a, v) => a + (Array.isArray(v) ? v.length : (typeof v === "number" ? v : 0)), 0);
      s.legacy = { flash: n(old.flash), quiz: n(old.quiz), mock: Object.keys(old.mock || {}).length };
      s.migrated = true;
    }
    return s;
  }
  POL.state = loadState();
  POL.save = () => POL.store.set(KEY, POL.state);

  /* ---------- 错题 / 掌握度 ---------- */
  POL.markWrong = function (qid) {
    if (!qid) return;
    const w = POL.state.wrong[qid] || { n: 0, lastAt: 0, streak: 0 };
    w.n += 1; w.streak = 0; w.lastAt = Date.now();
    POL.state.wrong[qid] = w;
    POL.save();
  };
  POL.markRight = function (qid) {
    const w = POL.state.wrong[qid];
    if (!w) return;
    w.streak += 1; w.lastAt = Date.now();
    POL.save();
  };
  POL.isWrong = (qid) => !!POL.state.wrong[qid] && POL.state.wrong[qid].streak < 2;
  POL.wrongIds = () => Object.keys(POL.state.wrong).filter(POL.isWrong);

  POL.recordDrill = function (kind, lessonId, hit, ms) {
    const d = POL.state.drill[kind];
    if (!d) return;
    d.n += 1;
    if (hit) d.hit += 1;
    if (ms) d.ms += Math.round(ms);
    if (lessonId) {
      const b = d.byLesson[lessonId] || { n: 0, hit: 0 };
      b.n += 1; if (hit) b.hit += 1;
      d.byLesson[lessonId] = b;
    }
    POL.save();
  };

  const rate = (b) => (b && b.n ? b.hit / b.n : null);
  POL.lessonRate = function (lessonId) {
    const parts = [["locate", 0.5], ["page", 0.3], ["tpl", 0.2]]
      .map(([k, w]) => [w, rate(POL.state.drill[k].byLesson[lessonId])])
      .filter(([, v]) => v !== null);
    if (!parts.length) return null;
    const ws = parts.reduce((a, [w]) => a + w, 0);
    return parts.reduce((a, [w, v]) => a + w * v, 0) / ws;
  };
  POL.mastery = function (lessonId) {
    const r = POL.lessonRate(lessonId);
    if (r === null) return 0;
    return r >= 0.7 ? 3 : r >= 0.4 ? 2 : 1;
  };
  POL.MASTERY_T = ["未接触", "见过", "能定位", "能答"];

  /* ---------- 册数据（按册缓存） ---------- */
  const BOOKS = {}, QMAPS = {}, IDXS = {};
  let CURRENT = "";
  let hashBound = false;

  function dataVar(id) { return "BOOK_DATA_" + String(id).toUpperCase(); }

  /* 按册取题目表：已 boot 的直接用，只加载过 script 的现建一次 */
  function qmapOf(id) {
    if (QMAPS[id]) return QMAPS[id];
    const data = BOOKS[id] || window[dataVar(id)];
    if (!data) return null;
    BOOKS[id] = data;
    const m = {};
    (data.questions || []).forEach((q) => { m[q.id] = q; });
    QMAPS[id] = m;
    return m;
  }

  POL.loadScript = function (src, cb) {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => cb && cb(null);
    s.onerror = () => cb && cb(new Error(src));
    document.head.appendChild(s);
  };

  POL.boot = function (meta, data) {
    POL.meta = meta;
    CURRENT = meta.id;
    BOOKS[meta.id] = data;
    POL.book = data;
    POL.qmap = qmapOf(meta.id);
    POL.lessons = [];
    data.units.forEach((u) => u.lessons.forEach((l) => POL.lessons.push(Object.assign({ unit: u.no }, l))));
    buildIDX();
    IDXS[meta.id] = IDX;
    if (!hashBound) {
      window.addEventListener("hashchange", () => POL.render());
      hashBound = true;
    }
    POL.render();
  };

  POL.current = () => CURRENT;
  POL.booksMeta = () => window.BOOKS_INDEX || [];
  POL.isLoaded = (id) => !!BOOKS[id] || !!window[dataVar(id)];

  /* 确保某册数据可用（已加载则不重复注入 script） */
  POL.ensureBook = function (id, cb) {
    const meta = POL.booksMeta().find((m) => m.id === id);
    if (!meta) return cb && cb(new Error("未知册：" + id));
    if (POL.isLoaded(id)) { qmapOf(id); return cb && cb(null, meta, BOOKS[id]); }
    POL.loadScript(meta.file, (err) => {
      if (err || !window[dataVar(id)]) return cb && cb(err || new Error("册数据缺失：" + id));
      qmapOf(id);
      cb(null, meta, BOOKS[id]);
    });
  };

  /* 切册：加载 → 记住选择 → 重新 boot → 回复习台 */
  POL.switchBook = function (id, cb) {
    if (id === CURRENT) return cb && cb();
    POL.ensureBook(id, (err, meta, data) => {
      if (err) return;
      POL.state.plan.book = id;
      POL.save();
      if (location.hash && location.hash.replace(/^#\/?/, "") !== "") location.hash = "#/";
      POL.boot(meta, data);
      if (cb) cb();
    });
  };

  POL.lesson = (id) => POL.lessons.find((l) => l.id === id);
  /* 跨册取题：先当前册，再按 id 前缀（7a.mc.3 → 7a）找 */
  POL.q = function (id) {
    if (!id) return undefined;
    const cur = qmapOf(CURRENT);
    if (cur && cur[id]) return cur[id];
    const m = qmapOf(String(id).split(".")[0]);
    return m ? m[id] : undefined;
  };
  POL.lessonNo = (id) => +String(id || "").replace(/^.*-/, "") || 0;
  POL.lessonLabel = (id) => (id ? "第" + POL.lessonNo(id) + "课" : "");

  /* ---------- 检索索引 ---------- */
  let IDX = [];
  function buildIDX() {
    IDX = [];
    const B = POL.book;
    B.units.forEach((u) => u.lessons.forEach((l) => {
      if (l.removed) return;
      (l.sections || []).forEach((s) => IDX.push({
        kind: "kno", unit: u.no, lesson: l.id, title: s.q,
        text: s.q + " " + s.a, page: POL.pg(s.q) || (l.pages ? l.pages[0] : 0), sub: s.section || "教材考点",
      }));
    }));
    (B.must || []).forEach((m) => IDX.push({
      kind: "must", unit: m.unit, lesson: m.lesson, title: m.q,
      text: m.q + " " + m.a, page: POL.pg(m.q), sub: "必背",
    }));
    (B.traps || []).forEach((t) => IDX.push({
      kind: "trap", unit: t.unit, lesson: t.lesson, title: t.stmt,
      text: t.stmt + " " + (t.exp || ""), page: 0, sub: "易错易混",
    }));
    (B.quotes || []).forEach((q) => IDX.push({
      kind: "quote", unit: q.unit, lesson: q.lesson, title: q.q,
      text: q.q + " " + q.a, page: 0, sub: "名言警句",
    }));
    B.questions.forEach((q) => IDX.push({
      kind: "q", unit: q.unit, lesson: q.lesson, title: (q.text || "").slice(0, 40),
      text: (q.text || "") + " " + (q.answer || ""), page: 0, sub: q.src || "题库",
      qid: q.id, lessonRef: q.lesson,
    }));
  }
  POL.IDX = () => IDX;
  POL.search = function (q) {
    q = (q || "").trim();
    if (!q) return [];
    const hits = [];
    for (const e of IDX) {
      const i = e.text.indexOf(q);
      if (i < 0) continue;
      const score = e.kind === "kno" ? 3 : e.kind === "must" ? 2 : 1;
      hits.push({ e, i, score });
    }
    hits.sort((a, b) => b.score - a.score || (a.e.page || 999) - (b.e.page || 999));
    return hits;
  };

  /* ---------- 题目渲染 ---------- */
  const L = ["A", "B", "C", "D"];
  POL.itemEl = function (q, opt) {
    opt = opt || {};
    if (typeof q === "string") q = POL.q(q) || { text: "", answer: "" };
    if (!q.id) {
      const box = document.createElement("div");
      box.innerHTML = `<div class="q"><div class="q-top"><span class="tag text">资料</span></div><div class="stem">${POL.esc(q.text).replace(/\n/g, "<br>")}</div></div>`;
      return box.firstChild;
    }
    const tl = POL.TYPES[q.type] || "题目";
    let h = `<div class="q ${q.type}"><div class="q-top"><span class="q-n">Q${q.n != null ? q.n : ""}</span>` +
      (q.loc ? `<span class="loc">📍 ${POL.esc(q.loc)}</span>` : "") +
      `<span class="tag ${q.type}">${tl}</span>` +
      (q.ability && q.ability !== "unknown" ? `<span class="tag ab">${POL.ABILITY[q.ability]}</span>` : "") +
      (q.answer ? `<button class="btn-s reveal">看答案</button>` : "") +
      `</div><div class="stem">${POL.esc(q.text)}</div>`;
    if (q.options && q.options.length) {
      h += `<div class="opts">${q.options.map((o, i) => o ? `<button class="opt" data-o="${L[i]}"><b>${L[i]}</b><span>${POL.esc(o)}</span></button>` : "").join("")}</div>`;
    }
    if (q.answer || q.analysis) {
      h += `<div class="ans hidden"><div class="ans-a"><b>参考答案</b>${POL.esc(q.answer)}</div>` +
        (q.analysis ? `<div class="ans-x"><b>解析</b>${POL.esc(q.analysis)}</div>` : "") +
        (opt.selfEval ? `<div class="self"><button class="btn-s self-ok">答到了</button><button class="btn-s self-no">没答到</button></div>` : "") +
        `</div>`;
    }
    h += "</div>";
    const box = document.createElement("div");
    box.innerHTML = h;
    const el = box.firstChild;
    const rev = POL.$(".reveal", el), ans = POL.$(".ans", el);
    if (rev && ans) rev.onclick = () => ans.classList.toggle("hidden");
    POL.$$(".opt", el).forEach((b) => (b.onclick = () => {
      if (el.dataset.done) return;
      el.dataset.done = "1";
      const ok = !!q.answer && q.answer.includes(b.dataset.o);
      POL.$$(".opt", el).forEach((x) => { if (x === b) x.classList.add(ok ? "ok" : "no"); else if (x.dataset.o === (q.answer || "").trim()) x.classList.add("ok"); });
      if (ans) ans.classList.remove("hidden");
      if (ok) POL.markRight(q.id); else POL.markWrong(q.id);
      if (opt.onAnswer) opt.onAnswer(ok, q);
    }));
    const sok = POL.$(".self-ok", el), sno = POL.$(".self-no", el);
    if (sok) sok.onclick = () => { POL.markRight(q.id); if (opt.onSelf) opt.onSelf(true, q); };
    if (sno) sno.onclick = () => { POL.markWrong(q.id); if (opt.onSelf) opt.onSelf(false, q); };
    return el;
  };

  /* ---------- 页面外壳 ---------- */
  const NAV = [
    ["", "复习台", "home"],
    ["drill", "三反射", "target"],
    ["book", "教材", "book-open"],
    ["exam", "考场", "file-check"],
  ];
  const SPRITE = `<svg style="display:none">
    <symbol id="i-home" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></symbol>
    <symbol id="i-book-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></symbol>
    <symbol id="i-target" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></symbol>
    <symbol id="i-file-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/></symbol>
    <symbol id="i-search" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></symbol>
  </svg>`;
  const navHtml = (active) => '<nav class="nav">' + NAV.map(([r, t, ic]) =>
    `<a class="nav-a ${active === r ? "on" : ""}" href="#/${r}"><svg class="i"><use href="#i-${ic}"/></svg><span>${t}</span></a>`).join("") + "</nav>";
  POL.page = function (active, inner) {
    const el = document.createElement("div");
    el.innerHTML = `${SPRITE}<div class="wrap">${navHtml(active)}<main class="content">${inner}</main></div>`;
    return el;
  };
  POL.TPL = `<details class="tpl"><summary>📌 开卷答题三步法（点开看）</summary>
    <div class="tpl-b">
      <b>① 审题眼</b>：抓题干关键词/限制词（如“家风”“竞争”“法律”）<br>
      <b>② 定位置</b>：用<a href="#/drill/locate">定位器</a>或直接翻教材目录 → 确定在第几单元第几课<br>
      <b>③ 结合写</b>：引用教材原文表述 + 结合材料具体分析 + 套用<a href="#/exam/tpl/how">万能答题模板</a>（观点+材料+总结）
    </div></details>`;

  /* ---------- 路由 ---------- */
  const ROUTES = [
    [/^$/, () => POL.views.home()],
    [/^drill$/, () => POL.views.drill("locate", "")],
    [/^drill\/(locate|page|tpl)(?:\/(.*))?$/, (m) => POL.views.drill(m[1], decodeURIComponent(m[2] || ""))],
    [/^book$/, () => POL.views.bookHome()],
    [/^book\/u\/(\d+)$/, (m) => POL.views.bookUnit(+m[1])],
    [/^book\/lesson\/([\w-]+)$/, (m) => POL.views.bookLesson(m[1])],
    [/^book\/lib$/, () => POL.views.bookLib()],
    [/^exam$/, () => POL.views.examHome()],
    [/^exam\/set\/([\w-]+)$/, (m) => POL.views.examSet(m[1])],
    [/^exam\/pool\/(\w+)$/, (m) => POL.views.examPool(m[1])],
    [/^exam\/wrong$/, () => POL.views.examWrong()],
    [/^exam\/tpl\/(how|traps|quotes)$/, (m) => POL.views.examTpl(m[1])],
    [/^exam\/tpl$/, () => POL.views.examTpl("how")],
  ];

  /* 旧 hash → 新 hash（一次性兼容，见设计文档 3.3） */
  const LEGACY = [
    [/^u\/(\d+)$/, (m) => `book/u/${m[1]}`],
    [/^lesson\/(\d+)$/, (m) => `book/lesson/${CURRENT || "7a"}-${m[1]}`],
    [/^find$/, () => "drill/locate"],
    [/^find\/(.*)$/, (m) => `drill/locate/${m[1]}`],
    [/^flash(\/.*)?$/, () => "drill/tpl"],
    [/^mem(\/.*)?$/, () => "drill/tpl"],
    [/^quiz\/rand$/, () => "exam/pool/drill"],
    [/^quiz\/mc$/, () => "exam/pool/mc"],
    [/^quiz\/subj$/, () => "exam/pool/subj"],
    [/^quiz\/mm70$/, () => "exam/set/mm70"],
    [/^exams$/, () => "exam"],
    [/^exam\/(?!set\/|pool\/|wrong|tpl)([\w-]+)$/, (m) => `exam/set/${m[1]}`],
    [/^tips\/how$/, () => "exam/tpl/how"],
    [/^tips\/easy$/, () => "exam/tpl/traps"],
    [/^tips\/quotes$/, () => "exam/tpl/quotes"],
    [/^tips$/, () => "exam/tpl/how"],
    [/^lib$/, () => "book/lib"],
  ];
  POL.redirect = function (h) {
    for (const [re, to] of LEGACY) { const m = re.exec(h); if (m) return to(m); }
    return null;
  };

  POL.render = function () {
    let h = location.hash.replace(/^#\/?/, "");
    const to = POL.redirect(h);
    if (to && to !== h) {
      if (location.replace) location.replace("#/" + to);
      return;
    }
    let el = null;
    for (const [re, fn] of ROUTES) {
      const m = re.exec(h);
      if (m) { try { el = fn(m); } catch (e) { el = POL.page("", `<p class="dim">页面出错：${POL.esc(e.message)}</p>`); } break; }
    }
    if (!el) el = POL.views.home ? POL.views.home() : POL.page("", "<p>页面不存在</p>");
    POL.lastHtml = el.outerHTML || "";
    document.body.innerHTML = "";
    document.body.appendChild(el);
    document.title = "道法期末复习 · " + (POL.meta ? POL.meta.title : "");
  };

  return POL;
})();
