/* 道法期末复习 · 人教七上 —— app.js v4：开卷定位训练器 */
(function () {
  "use strict";
  const D = window.DATA;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pg = (s) => { const m = /P(\d+)/.exec(s || ""); return m ? +m[1] : 0; };
  const UNITS = ["一", "二", "三", "四"];
  const UNIT_T = { 1: "少年有梦", 2: "成长的时空", 3: "珍爱我们的生命", 4: "追求美好人生" };

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  };
  const done = store.get("df7a.done", { flash: {}, quiz: {}, mock: {} });
  const saveDone = () => store.set("df7a.done", done);

  /* ---------- 检索索引（运行时构建） ---------- */
  const IDX = [];
  D.units.forEach((u) => u.lessons.forEach((l) => {
    if (l.no === 1) return;
    (l.sections || []).forEach((s) => IDX.push({
      kind: "kno", unit: u.no, lesson: l.no, text: s.q + " " + s.a,
      title: s.q, page: pg(s.q) || (l.pages ? l.pages[0] : 0), sub: s.section, src: ["lesson", l.no],
    }));
  }));
  D.must52.forEach((m) => IDX.push({ kind: "must", unit: m.unit, lesson: m.lesson, text: m.q + " " + m.a, title: m.q, page: pg(m.q), sub: "52必背" }));
  D.easy29.forEach((e) => IDX.push({ kind: "easy", unit: e.unit || 0, lesson: e.lesson, text: e.stmt + " " + (e.exp || ""), title: e.stmt, page: 0, sub: "易错易混" }));
  D.quotes.forEach((q) => IDX.push({ kind: "quote", unit: q.unit || 0, lesson: q.lesson, text: q.q + " " + q.a, title: q.q, page: 0, sub: "名言警句" }));
  Object.entries(D.drills || {}).forEach(([no, d]) => d.sections.forEach((s) => s.items.forEach((it) => {
    if (it.type === "text") return;
    IDX.push({ kind: "q", unit: 0, lesson: +no, text: it.text + " " + (it.answer || ""), title: it.text.slice(0, 40), page: 0, sub: "一课一练", src: ["lesson", +no] });
  })));
  (D.exams || []).forEach((e) => e.sections.forEach((s) => s.items.forEach((it) => {
    if (it.type === "text") return;
    IDX.push({ kind: "q", unit: 0, lesson: 0, text: it.text + " " + (it.answer || ""), title: it.text.slice(0, 40), page: 0, sub: e.title.split(" ")[0] + " · " + s.title, exam: e.id });
  })));
  D.mc.forEach((m) => IDX.push({ kind: "q", unit: m.unit, lesson: m.lesson, text: m.text + " " + m.answer, title: m.text.slice(0, 40), page: 0, sub: "期末100题" }));
  D.subj.forEach((m) => IDX.push({ kind: "q", unit: m.unit, lesson: m.lesson, text: m.q + " " + m.a, title: m.q.slice(0, 40), page: 0, sub: "期末42主观" }));

  /* ---------- nav ---------- */
  const NAV = [
    ["", "教材知识", "book-open"],
    ["find", "定位器", "search"],
    ["quiz", "刷题", "target"],
    ["exams", "模拟考", "file-check"],
    ["tips", "技巧", "lightbulb"],
    ["flash", "模糊记忆", "layers"],
    ["lib", "资源库", "folder"],
  ];
  const SPRITE = `<svg style="display:none"><symbol id="i-book-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></symbol><symbol id="i-layers" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 2 7l10 5 10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></symbol><symbol id="i-target" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></symbol><symbol id="i-file-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/></symbol><symbol id="i-lightbulb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z"/></symbol><symbol id="i-folder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></symbol><symbol id="i-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></symbol><symbol id="i-search" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></symbol></svg>`;
  const navHtml = (active) => '<nav class="nav">' + NAV.map(([r, t, ic]) =>
    `<a class="nav-a ${active === r ? "on" : ""}" href="#/${r}"><svg class="i"><use href="#i-${ic}"/></svg><span>${t}</span></a>`).join("") + "</nav>";
  const page = (active, inner) => {
    const el = document.createElement("div");
    el.innerHTML = `${SPRITE}<div class="wrap">${navHtml(active)}<main class="content">${inner}</main></div>`;
    return el;
  };

  /* 开卷答题三步法（模板置顶） */
  const TPL = `<details class="tpl"><summary>📌 开卷答题三步法（点开看）</summary>
    <div class="tpl-b">
      <b>① 审题眼</b>：抓题干关键词/限制词（如“家风”“竞争”“法律”）<br>
      <b>② 定位置</b>：用<a href="#/find">定位器</a>或直接翻教材目录 → 确定在第几单元第几课<br>
      <b>③ 结合写</b>：引用教材原文表述 + 结合材料具体分析 + 套用<a href="#/tips/how">万能答题模板</a>（观点+材料+总结）
    </div></details>`;

  /* ---------- 题目渲染 ---------- */
  const L = ["A", "B", "C", "D"];
  function itemEl(it) {
    if (it.type === "text") return `<div class="q"><div class="q-top"><span class="tag text">资料</span></div><div class="stem">${esc(it.text).replace(/\n/g, "<br>")}</div></div>`;
    let h = `<div class="q ${it.type}"><div class="q-top"><span class="q-n">Q${it.n != null ? it.n : ""}</span>${it.loc ? `<span class="loc">📍 ${esc(it.loc)}</span>` : ""}<span class="tag ${it.type}">${it.type === "mc" ? "选择" : "主观"}</span>${it.answer || it.analysis ? `<button class="btn-s reveal">看答案</button>` : ""}</div><div class="stem">${esc(it.text)}</div>`;
    if (it.options) h += `<div class="opts">${it.options.map((o, i) => o ? `<button class="opt" data-o="${L[i]}"><b>${L[i]}</b><span>${esc(o)}</span></button>` : "").join("")}</div>`;
    if (it.answer || it.analysis) h += `<div class="ans hidden"><div class="ans-a"><b>参考答案</b>${esc(it.answer)}</div>${it.analysis ? `<div class="ans-x"><b>解析</b>${esc(it.analysis)}</div>` : ""}</div>`;
    h += "</div>";
    const box = document.createElement("div");
    box.innerHTML = h;
    const q = box.firstChild;
    const rev = $(".reveal", q), ans = $(".ans", q);
    if (rev && ans) rev.onclick = () => ans.classList.toggle("hidden");
    $$(".opt", q).forEach((b) => (b.onclick = () => {
      $$(".opt", q).forEach((x) => x.classList.remove("pick"));
      b.classList.add("pick");
      const ok = it.answer && it.answer.includes(b.dataset.o);
      b.classList.add(ok ? "ok" : "no");
      if (ans) ans.classList.remove("hidden");
    }));
    return box;
  }

  /* ============ HOME ============ */
  function vHome() {
    const nQuiz = (done.quiz ? Object.values(done.quiz).flat() : []).filter(Boolean).length;
    const nMock = done.mock ? Object.keys(done.mock).length : 0;
    const nFlash = (done.flash ? Object.values(done.flash).flat() : []).filter(Boolean).length;
    const flashTotal = D.must52.length + D.easy29.length + D.quotes.length;
    const nQ = D.mc.length + D.subj.length + Object.values(D.drills || {}).reduce((a, d) => a + d.sections.reduce((x, s) => x + s.items.length, 0), 0) + (D.exams || []).reduce((a, e) => a + e.sections.reduce((x, s) => x + s.items.length, 0), 0);
    const cards = [
      ["find", "定位器", "开卷核心：关键词 → 第几课 · P几 · 原文", "全文检索 " + IDX.length + " 条"],
      ["u", "教材知识", "12 课 · 74 考点（全部带教材页码）", "逐课梳理"],
      ["quiz", "刷题", "点选判分 · 每题显示「📍考点位置」", nQ + " 题"],
      ["exams", "模拟考", "12 套完整卷 · 含答题三步法", nMock + " / 12 完成"],
      ["tips", "技巧", "万能答题模板 + 易错易混 + 名言", "开卷第③步"],
      ["flash", "模糊记忆", "记位置不背全文 · 卡片翻转", nFlash + " / " + flashTotal + " 有印象"],
      ["lib", "资源库", "教材 PDF + 导图 ×4 + 答案", "6 份原件"],
    ];
    const root = page("", `<header class="hero">
      <div><h1>道德与法治 · 期末复习站</h1>
      <p class="sub">人教七上 · 第2-13课 · <b>开卷考</b>：练「定位 → 翻书 → 结合材料」三件套</p></div>
      <button class="btn-s" id="resetBtn">重置进度</button></header>
      <div class="grid">${cards.map(([r, t, s2, b]) => `<a class="card" href="#/${r}"><div class="card-t">${t}</div><div class="card-s">${s2}</div><span class="badge">${b}</span></a>`).join("")}</div>
      <div class="tipbox">💡 开卷不等于不用复习：60 分钟考 13 课，考场拼的是<b>反应速度</b>。先熟练「看到关键词 → 条件反射知道在第几课」，翻书只是确认。</div>`);
    $("#resetBtn", root).onclick = () => {
      if (confirm("清空全部学习进度？")) {
        Object.keys(done).forEach((k) => (done[k] = {}));
        saveDone(); location.reload();
      }
    };
    return root;
  }

  /* ============ UNITS / LESSON ============ */
  function vUnits() {
    const root = page("", `<h2>教材知识 · 四单元</h2>
      <p class="dim">每个知识点都带教材页码，点「P原文」直接跳到教材 PDF 对应页。</p>
      <div class="units">${D.units.map((u) => {
        const ls = u.lessons;
        return `<a class="unit" href="#/u/${u.no}">
          <div class="u-h"><span class="u-no">第${UNITS[u.no - 1]}单元</span><span class="u-t">${u.title}</span><span class="u-c">${ls.length} 课</span></div>
          <div class="u-s">${u.intro}</div>
        </a>`;
      }).join("")}</div>`);
    return root;
  }

  function vUnit(uNo) {
    const u = D.units[uNo - 1];
    if (!u) return page("", `<p>不存在</p>`);
    const root = page("", `<a class="back" href="#/">← 全部单元</a><h2>第${UNITS[uNo - 1]}单元 · ${u.title}</h2><p class="dim">${u.intro}</p>
      <div class="lessons">${u.lessons.map((l) => {
        const isL1 = l.no === 1;
        return `<a class="lesson ${isL1 ? "off" : ""}" href="#/lesson/${l.no}">
          <div class="l-h"><span class="l-no">第${l.no}课</span><span class="l-t">${l.title}</span>${isL1 ? '<span class="badge warn">已剔除</span>' : '<span class="badge">P' + l.pages[0] + '-' + l.pages[1] + '</span>'}</div>
        </a>`;
      }).join("")}</div>`);
    return root;
  }

  function vLesson(no) {
    const u = D.units.find((x) => x.lessons.some((l) => l.no === no));
    const l = u && u.lessons.find((x) => x.no === no);
    if (!l) return page("", `<p>不存在</p>`);
    const isL1 = no === 1;
    const drill = D.drills[no];
    const nPts = (l.sections || []).length;
    const root = page("", `<a class="back" href="#/u/${u.no}">← 第${u.no}单元</a>
      <h2>第${l.no}课 · ${l.title}</h2>
      <p class="dim">教材 P${l.pages[0]}-${l.pages[1]} · <a class="btn-s" href="assets/pdfs/textbook.pdf#page=${l.pages[0]}" target="_blank">打开教材 PDF ↗</a>${drill ? ` · 一课一练 ${drill.sections.reduce((a, s) => a + s.items.length, 0)} 题` : ""}</p>
      ${TPL}
      <div class="tabs" id="lt">
        ${!isL1 ? `<button class="tab on" data-t="kno">考点 ${nPts}</button>
        <button class="tab" data-t="drill">${drill ? "一课一练" : "练习（无）"}</button>
        <button class="tab" data-t="map">思维导图</button>` : `<button class="tab on" data-t="kno">已剔除</button>`}
      </div>
      <div id="lbody"></div>`);
    const body = $("#lbody", root);
    const tabs = {
      kno: () => isL1
        ? `<div class="tipbox">本课（第一课）已按你的要求剔除。</div>`
        : (l.sections || []).map((s) => `
          <div class="ksec"><h3>${esc(s.section || "")}</h3>
            <div class="qa"><div class="qa-q">${esc(s.q)}${s.key ? '<span class="badge warn">★重点</span>' : ""}
              ${pg(s.q) ? `<a class="btn-s" href="assets/pdfs/textbook.pdf#page=${pg(s.q)}" target="_blank">P${pg(s.q)} 原文</a>` : ""}</div>
              <div class="qa-a">${esc(s.a).replace(/\n/g, "<br>")}</div></div>
          </div>`).join(""),
      drill: () => drill
        ? drill.sections.map((s) => `<div class="ksec"><h3>${esc(s.title)}</h3>${s.items.map((it) => { it.loc = `第${l.no}课`; return itemEl(it); }).join("")}</div>`).join("")
        : `<div class="tipbox">本课暂无练习。</div>`,
      map: () => `<iframe class="pdf" src="${l.map}"></iframe>`,
    };
    let cur = "kno";
    const render = (t) => {
      cur = t;
      body.innerHTML = tabs[t]();
      if (t === "drill") {
        // itemEl returns element wrappers; re-attach handlers
        $$(".q .reveal", body).forEach((r) => (r.onclick = () => r.closest(".q").querySelector(".ans").classList.toggle("hidden")));
        $$(".q .opt", body).forEach((b) => (b.onclick = () => {
          const q = b.closest(".q");
          $$(".opt", q).forEach((x) => x.classList.remove("pick"));
          b.classList.add("pick");
          const it = curDrillIt(q);
          const ok = it && it.answer && it.answer.includes(b.dataset.o);
          b.classList.add(ok ? "ok" : "no");
          const a = $(".ans", q); a && a.classList.remove("hidden");
        }));
      }
    };
    function curDrillIt(q) {
      const stem = $(".stem", q).textContent;
      for (const s of drill.sections) for (const it of s.items) if (it.text === stem) return it;
      return null;
    }
    render(cur);
    $$("#lt .tab", root).forEach((b) => (b.onclick = () => {
      $$("#lt .tab", root).forEach((x) => x.classList.remove("on"));
      b.classList.add("on"); render(b.dataset.t);
    }));
    return root;
  }

  /* ============ 定位器 ============ */
  const HOT = ["梦想", "学习", "认识自己", "他人评价", "家", "亲情", "老师", "友谊", "集体", "生命", "安全", "规则", "法律", "责任", "价值", "理想"];
  function vFind(q0) {
    const root = page("find", `<h2>定位器</h2>
      <p class="dim">考试时看到题干，把关键词粘进来 → 立刻知道考哪一课、教材第几页、原文是什么。</p>
      <div class="findbox">
        <svg class="i"><use href="#i-search"/></svg>
        <input id="fq" placeholder="粘贴题干关键词，如：家风 / 竞争 / 心肺复苏…" value="${esc(q0 || "")}">
      </div>
      <div class="hot">${HOT.map((h) => `<button class="tab" data-h="${h}">${h}</button>`).join("")}</div>
      <div id="fres"></div>`);
    const inp = $("#fq", root), res = $("#fres", root);
    function search(q) {
      q = q.trim();
      if (q.length < 1) { res.innerHTML = `<p class="dim">试试上面的热门词，或粘贴题干。</p>`; return; }
      const hits = [];
      for (const e of IDX) {
        const i = e.text.indexOf(q);
        if (i < 0) continue;
        hits.push({ e, i, score: e.kind === "kno" ? 3 : e.kind === "must" ? 2 : 1 });
      }
      hits.sort((a, b) => b.score - a.score || a.e.page - b.e.page);
      const top = hits.slice(0, 40);
      res.innerHTML = top.length
        ? `<p class="dim">命中 ${hits.length} 条，显示前 ${top.length}：</p>` + top.map(({ e, i }) => {
          const snip = esc(e.text.slice(0, i)) + "<mark>" + esc(e.text.slice(i, i + q.length)) + "</mark>" + esc(e.text.slice(i + q.length, i + q.length + 80));
          const kindT = { kno: "教材考点", must: "必背", easy: "易错", quote: "名言", q: "真题" }[e.kind];
          const loc = `${e.unit ? "第" + UNITS[e.unit - 1] + "单元 · " : ""}${e.lesson ? "第" + e.lesson + "课" : e.sub || ""}${e.page ? " · P" + e.page : ""}`;
          const links = [
            e.src ? `<a class="btn-s" href="#/${e.src[0]}/${e.src[1]}">去复习</a>` : "",
            e.exam ? `<a class="btn-s" href="#/exam/${e.exam}">去卷子</a>` : "",
            e.page ? `<a class="btn-s" href="assets/pdfs/textbook.pdf#page=${e.page}" target="_blank">教材 P${e.page} ↗</a>` : "",
          ].join("");
          return `<div class="fres-item"><div class="fr-h"><span class="tag">${kindT}</span><b>${loc}</b><span class="dim">${esc(e.sub || "")}</span></div>
            <div class="fr-t">${snip}…</div><div class="fr-l">${links}</div></div>`;
        }).join("")
        : `<p class="dim">没找到「${esc(q)}」——试试换一个词（教材常用词），或看<a href="#/find">热门词</a>。</p>`;
    }
    inp.addEventListener("input", () => search(inp.value));
    $$(".hot .tab", root).forEach((b) => (b.onclick = () => { inp.value = b.dataset.h; search(b.dataset.h); }));
    search(q0 || "");
    return root;
  }

  /* ============ QUIZ ============ */
  function qpool(mode) {
    if (mode === "rand") return Object.entries(D.drills || {}).flatMap(([no, d]) => d.sections.flatMap((s) => s.items.filter((i) => i.type !== "text").map((i) => ({ ...i, loc: `第${no}课`, src: "一课一练" }))));
    if (mode === "mm70") { const e = D.exams.find((x) => x.id === "mm70"); return e ? e.sections.flatMap((s) => s.items.filter((i) => i.type === "mc").map((i) => ({ ...i, loc: e.unit }))) : []; }
    if (mode === "mc") return D.mc.map((m) => ({ n: m.n, type: "mc", text: m.text, options: m.options, answer: m.answer, analysis: m.analysis, loc: m.lesson ? `第${m.lesson}课` : "" }));
    if (mode === "subj") return D.subj.map((s) => ({ n: s.n, type: "free", text: s.q, answer: s.a, analysis: "", loc: s.lesson ? `第${s.lesson}课` : "" }));
    return [];
  }
  const QMODES = [["rand", "一课一练·随机"], ["mm70", "期中70题"], ["mc", "期末100题"], ["subj", "期末42主观"]];
  function vQuiz(mode) {
    mode = mode || "rand";
    if (!QMODES.some((m) => m[0] === mode)) mode = "rand";
    const pool = qpool(mode);
    const counts = Object.fromEntries(QMODES.map(([id]) => [id, qpool(id).length]));
    const root = page("quiz", `<h2>刷题</h2>${TPL}
      <div class="tabs">${QMODES.map(([id, t]) => `<button class="tab ${mode === id ? "on" : ""}" data-m="${id}">${t} <span class="dim">${counts[id]}</span></button>`).join("")}</div>
      <div id="qbox"></div>`);
    $$(".tabs .tab", root).forEach((b) => (b.onclick = () => { location.hash = "#/quiz/" + b.dataset.m; }));
    const box = $("#qbox", root);
    const arr = shuffle(pool.slice());
    let pi = 0, score = 0;
    const per = 5;
    function draw() {
      const chunk = arr.slice(pi * per, (pi + 1) * per);
      box.innerHTML = `<div class="qmeta"><span>共 ${arr.length} 题 · 每轮 ${per} 题 · 已答对 <b>${score}</b> · 每题的 <b>📍</b> 就是开卷要练的定位</span>
        <span><button class="btn-s" id="qnext">换一批</button> <button class="btn" id="qgo">新一轮</button></span></div>`;
      const list = document.createElement("div");
      chunk.forEach((it) => list.appendChild(itemEl(it)));
      box.appendChild(list);
      $("#qnext", box).onclick = () => { pi = Math.floor(Math.random() * Math.max(1, Math.ceil(arr.length / per))); draw(); };
      $("#qgo", box).onclick = () => { done.quiz[mode] = (done.quiz[mode] || 0) + 1; saveDone(); pi = (pi + 1) % Math.max(1, Math.ceil(arr.length / per)); draw(); };
    }
    draw();
    return root;
  }

  /* ============ EXAMS ============ */
  function vExams() {
    const root = page("exams", `<h2>模拟考 · ${D.exams.length} 套</h2>${TPL}
      <p class="dim">选择题点选判分；每题带 📍 位置提示，交卷后可对照参考答案。</p>
      <div class="units">${D.exams.map((e) => {
        const n = e.sections.reduce((a, s) => a + s.items.length, 0);
        return `<a class="unit" href="#/exam/${e.id}">
          <div class="u-h"><span class="u-no">${esc(e.unit)}</span><span class="u-t">${esc(e.title)}</span>${done.mock[e.id] ? '<span class="badge good">✓ 已完成</span>' : '<span class="badge">未做</span>'}</div>
          <div class="u-s">${esc(e.note || "")} · ${n} 题</div>
        </a>`;
      }).join("")}</div>`);
    return root;
  }

  function vExam(id) {
    const e = D.exams.find((x) => x.id === id);
    if (!e) return page("exams", `<p>不存在</p>`);
    const total = e.sections.reduce((a, s) => a + s.items.length, 0);
    const root = page("exams", `<a class="back" href="#/exams">← 模拟考列表</a>
      <h2>${esc(e.title)}</h2><p class="dim">${esc(e.unit)} · ${esc(e.note || "")} · 共 ${total} 题</p>${TPL}
      <div id="ebox"></div>
      <div class="stickybar"><span>已作答 <b id="es">0</b> / ${total}</span><button class="btn" id="esub">交卷</button></div>`);
    const box = $("#ebox", root);
    e.sections.forEach((s) => {
      const sec = document.createElement("section");
      sec.className = "ksec";
      sec.innerHTML = `<h3>${esc(s.title)}</h3>`;
      s.items.forEach((it) => { it.loc = it.loc || e.unit; sec.appendChild(itemEl(it)); });
      box.appendChild(sec);
    });
    // wire handlers (innerHTML-parsed items have no handlers)
    $$(".q", box).forEach((q) => {
      const rev = $(".reveal", q), ans = $(".ans", q);
      if (rev) rev.onclick = () => { ans && ans.classList.toggle("hidden"); touch(); };
      $$(".opt", q).forEach((b) => (b.onclick = () => {
        $$(".opt", q).forEach((x) => x.classList.remove("pick"));
        b.classList.add("pick");
        const ok = itAns(q, b.dataset.o);
        b.classList.add(ok ? "ok" : "no");
        if (ans) ans.classList.remove("hidden");
        touch();
      }));
    });
    let ansMap = {};
    $$(".q", box).forEach((q) => {
      const stem = $(".stem", q);
      // find matching data item
      outer: for (const s of e.sections) for (const it of s.items) if (it.text === stem.textContent) { ansMap[stem.textContent] = it; break outer; }
    });
    function itAns(q, o) { const it = ansMap[$(".stem", q).textContent]; return !!(it && it.answer && it.answer.includes(o)); }
    function touch() {
      const n = new Set($$(".q", box).filter((q) => $(".opt.pick", q) || (q.querySelector(".ans") && !q.querySelector(".ans").classList.contains("hidden"))).map((q) => $(".q-n", q)?.textContent)).size;
      $("#es", root).parentElement.innerHTML = `已作答 <b>${n}</b> / ${total}`;
    }
    $("#esub", root).onclick = () => {
      done.mock[id] = { at: Date.now() };
      saveDone();
      const n = new Set($$(".q", box).filter((q) => $(".opt.pick", q) || (q.querySelector(".ans") && !q.querySelector(".ans").classList.contains("hidden"))).map((q) => $(".q-n", q) && $(".q-n", q).textContent)).size;
      alert(`交卷完成！已作答 ${n} / ${total}。主观题请逐题对照「看答案」自查。`);
      done.mock[id] = null;
      location.hash = "#/exams";
    };
    return root;
  }

  /* ============ MEM ============ */
  const MG = [["early", "早背晚默"], ["outline", "背诵提纲"], ["sticker", "课课贴"]];
  function vMem(g) {
    g = g || "early";
    const label = (MG.find((x) => x[0] === g) || MG[0])[1];
    const secs = (g === "early" ? D.early : g === "outline" ? D.outline : D.sticker) || [];
    const total = secs.reduce((a, s) => a + s.items.length, 0);
    const root = page("mem", `<h2>背诵 · ${label}</h2>
      <div class="tabs">${MG.map(([id, t]) => `<button class="tab ${g === id ? "on" : ""}" data-g="${id}">${t}</button>`).join("")}</div>
      <p class="dim">${secs.length} 组 · ${total} 条 · 开卷考用它练「条件反射」：看到问题瞬间知道答案在教材哪一页</p>
      <div id="mbox"></div>`);
    $$(".tabs .tab", root).forEach((b) => (b.onclick = () => { location.hash = "#/mem/" + b.dataset.g; }));
    const box = $("#mbox", root);
    secs.forEach((s) => {
      const sec = document.createElement("section");
      sec.className = "ksec";
      sec.innerHTML = `<h3>${esc(s.title)}</h3>`;
      s.items.forEach((it) => {
        const div = document.createElement("div");
        div.className = "qa";
        div.innerHTML = `<div class="qa-q"><span class="q-n">Q${it.n}</span>${esc(it.q)} <button class="btn-s">显示</button></div>
          <div class="qa-a hidden">${esc(it.a || "（暂无答案文本）")}</div>`;
        div.querySelector(".btn-s").onclick = () => div.querySelector(".qa-a").classList.toggle("hidden");
        sec.appendChild(div);
      });
      box.appendChild(sec);
    });
    return root;
  }

  /* ============ TIPS ============ */
  function vTips(tab) {
    tab = tab || "how";
    const root = page("tips", `<h2>技巧 · 开卷第③步：找到原文后怎么写</h2>
      <div class="tabs">
        <button class="tab ${tab === "how" ? "on" : ""}" data-t="how">答题方法 ${D.how.length} 篇</button>
        <button class="tab ${tab === "easy" ? "on" : ""}" data-t="easy">易错易混 ${D.easy29.length}</button>
        <button class="tab ${tab === "quotes" ? "on" : ""}" data-t="quotes">名言警句 ${D.quotes.length}</button>
      </div>
      <div id="tbody"></div>`);
    $$(".tabs .tab", root).forEach((b) => (b.onclick = () => {
      $$(".tabs .tab", root).forEach((x) => x.classList.remove("on"));
      b.classList.add("on"); render(b.dataset.t);
    }));
    function render(t) {
      const box = $("#tbody", root);
      if (t === "easy") {
        box.innerHTML = `<div class="fcards">${D.easy29.map((e) => `
          <div class="fcard ${e.verdict === "×" ? "bad" : "good"}"><div class="fcard-t">${e.verdict === "×" ? "❌" : "✅"} ${esc(e.stmt)}</div>
          <div class="tip">${esc(e.exp || "")}</div>
          <div class="fcard-s">${e.lesson ? "第" + e.lesson + "课" : ""}</div></div>`).join("")}</div>`;
      } else if (t === "quotes") {
        box.innerHTML = `<div class="fcards">${D.quotes.map((q) => `
          <div class="fcard"><div class="fcard-t">“${esc(q.q)}”</div>
          <div class="fix">${esc(q.a || "")}</div>
          <div class="fcard-s">${q.lesson ? "第" + q.lesson + "课" : ""}</div></div>`).join("")}</div>`;
      } else {
        box.innerHTML = D.how.map((d) => `
          <div class="ksec"><h3>${esc(d.title)}</h3>
          ${d.blocks.map((b) => b.t === "h2" ? `<h4>${esc(b.x)}</h4>` : b.t === "h3" ? `<h5>${esc(b.x)}</h5>` : `<p>${esc(b.x)}</p>`).join("")}
          </div>`).join("");
      }
    }
    render(tab);
    return root;
  }

  /* ============ FLASH（模糊记忆） ============ */
  function vFlash(g) {
    g = g || "must";
    const F = {
      must: { t: "52必背", build: () => D.must52.map((m) => ({ f: m.q, b: m.a, sub: `第${m.lesson}课 · ${UNIT_T[m.unit] || ""}${m.key ? " ★" : ""}`, page: pg(m.q) })), },
      easy: { t: "易错易混", build: () => D.easy29.map((m) => ({ f: m.stmt + "（" + (m.verdict === "×" ? "判断：错" : "判断：对") + "）", b: m.exp, sub: m.lesson ? `第${m.lesson}课` : "", page: 0 })), },
      quotes: { t: "名言警句", build: () => D.quotes.map((m) => ({ f: "“" + m.q + "”", b: m.a, sub: m.lesson ? `第${m.lesson}课` : "", page: 0 })), },
      flash: { t: "教材考点", build: () => {
        const out = [];
        D.units.forEach((u) => u.lessons.forEach((l) => {
          if (l.no === 1) return;
          (l.sections || []).forEach((s) => out.push({ f: s.q, b: s.a, sub: `第${l.no}课 ${l.title} / ${s.section}${s.key ? " ★" : ""}`, page: pg(s.q) }));
        }));
        return out;
      }, },
    };
    const grp = F[g] || F.must;
    const items = grp.build();
    const arr = done.flash[g] || [];
    const root = page("flash", `<h2>模糊记忆 · ${grp.t}</h2>
      <div class="tabs">${Object.keys(F).map((id) => `<button class="tab ${g === id ? "on" : ""}" data-g="${id}">${F[id].t}</button>`).join("")}</div>
      <p class="dim">开卷版速记：卡片正面只有问题 → 你先回答「这是第几课、大概讲什么」→ 点开展示答案和页码。练的是<b>位置反射</b>，不是逐字背诵。</p>
      <div class="fbar"><span>已有印象 ${arr.length} / ${items.length}</span><span><button class="btn-s" id="fNone">清零</button></span></div>
      <div class="fcards">${items.map((it, i) => {
        const k = it.f.slice(0, 24) + i;
        const od = arr.includes(k);
        return `<div class="fcard ${od ? "done" : ""}" data-k="${esc(k)}" style="cursor:pointer">
          <div class="fcard-t">${esc(it.f)}</div>
          <div class="fcard-b hidden">${esc(it.b)}${it.page ? `<div class="pgl">📖 教材 P${it.page} <a href="assets/pdfs/textbook.pdf#page=${it.page}" target="_blank" onclick="event.stopPropagation()">↗</a></div>` : ""}</div>
          <div class="fcard-s">${esc(it.sub || "")}</div>
          <button class="btn-s fmark">${od ? "✓ 有印象" : "标记有印象"}</button>
        </div>`;
      }).join("")}</div>`);
    $$(".tabs .tab", root).forEach((b) => (b.onclick = () => { location.hash = "#/flash/" + b.dataset.g; }));
    const toggle = (k, v) => {
      const a = done.flash[g] || [];
      const i2 = a.indexOf(k);
      if (v && i2 < 0) a.push(k);
      if (!v && i2 >= 0) a.splice(i2, 1);
      done.flash[g] = a; saveDone();
    };
    $$(".fcard", root).forEach((c) => {
      c.onclick = (ev) => {
        if (ev.target.closest("a")) return;
        $(".fcard-b", c).classList.toggle("hidden");
        c.classList.toggle("open");
      };
      c.querySelector(".fmark").onclick = (ev) => {
        ev.stopPropagation();
        const od = c.classList.contains("done");
        toggle(c.dataset.k, !od);
        c.classList.toggle("done");
        c.querySelector(".fmark").textContent = od ? "标记有印象" : "✓ 有印象";
      };
    });
    $("#fNone", root).onclick = () => { done.flash[g] = []; saveDone(); location.reload(); };
    return root;
  }

  /* ============ LIB ============ */
  const LIB = [
    ["assets/pdfs/textbook.pdf", "电子教材（人教七上 114页）", "开卷考主角：支持 PDF 页码跳转（P16 → 第2课）"],
    ["assets/pdfs/map-1.pdf", "第一单元思维导图", "图片版"],
    ["assets/pdfs/map-2.pdf", "第二单元思维导图", "图片版"],
    ["assets/pdfs/map-3.pdf", "第三单元思维导图", "图片版"],
    ["assets/pdfs/map-4.pdf", "第四单元思维导图", "图片版"],
    ["assets/pdfs/answers-7a.pdf", "道法7A 答案汇编", "图片版"],
  ];
  function vLib() {
    const root = page("lib", `<h2>资源库 · PDF 原件</h2>
      <p class="dim">其余 36 份资料已全部提取为网页交互；开卷考试的核心工具是<b>电子教材</b>——所有知识点卡片都能跳转对应页码。</p>
      <div class="lib">${LIB.map(([p, t, s2]) => `<details class="lib-item"><summary>${t} <span class="dim">${s2}</span></summary><iframe class="pdf" src="${p}"></iframe></details>`).join("")}</div>`);
    return root;
  }

  /* ============ router ============ */
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function render() {
    const h = location.hash.replace(/^#\/?/, "");
    const parts = h.split("/");
    const s0 = parts[0] || "";
    let v;
    switch (s0) {
      case "": v = vHome(); break;
      case "u": v = vUnit(parseInt(parts[1]) || 1); break;
      case "lesson": v = vLesson(parseInt(parts[1]) || 2); break;
      case "find": v = vFind(decodeURIComponent(parts[1] || "")); break;
      case "flash": v = vFlash(parts[1]); break;
      case "quiz": v = vQuiz(parts[1]); break;
      case "exams": v = vExams(); break;
      case "exam": v = vExam(parts[1]); break;
      case "mem": v = vMem(parts[1]); break;
      case "tips": v = vTips(parts[1]); break;
      case "lib": v = vLib(); break;
      default: v = vHome();
    }
    document.body.innerHTML = v.outerHTML;
    document.title = "道法期末复习 · 人教七上（开卷定位训练）";
  }
  window.addEventListener("hashchange", render);
  window.addEventListener("DOMContentLoaded", () => { if (!location.hash) location.hash = "#/"; render(); });
})();
