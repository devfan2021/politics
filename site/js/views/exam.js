/* 考场：套卷（限时）/ 题库 / 错题本 / 模板 */
(function () {
  "use strict";
  const P = window.POL;
  const esc = P.esc;

  const TABS = [
    ["#/exam", "套卷"],
    ["#/exam/pool/mc", "题库"],
    ["#/exam/wrong", "错题本"],
    ["#/exam/tpl/how", "模板"],
  ];
  const tabs = (cur) => `<div class="tabs">${TABS.map(([h, t]) => `<a class="tab ${cur === h ? "on" : ""}" href="${h}">${t}</a>`).join("")}</div>`;

  /* ---------- 套卷列表 ---------- */
  P.views.examHome = function () {
    const B = P.book;
    return P.page("exam", `<h2>考场 · ${B.sets.length} 套卷</h2>${tabs("#/exam")}
      <p class="dim">进入即开始计时，到点自动交卷。客观题自动判分，主观题对照答案自评；错题自动进错题本。</p>
      <div class="units">${B.sets.map((s) => {
        const n = s.sections.reduce((a, x) => a + x.items.filter((i) => typeof i === "string").length, 0);
        const m = P.state.mock[s.id];
        return `<a class="unit" href="#/exam/set/${s.id}">
          <div class="u-h"><span class="u-no">${esc(s.unit || "综合")}</span><span class="u-t">${esc(s.title)}</span>
          ${m ? `<span class="badge good">${m.score}/${m.total} · ${Math.round(m.score * 100 / Math.max(m.total, 1))}%</span>` : '<span class="badge">未做</span>'}</div>
          <div class="u-s">${esc(s.note || "")} · ${n} 题</div></a>`;
      }).join("")}</div>`);
  };

  /* ---------- 限时模考 ---------- */
  P.views.examSet = function (id) {
    const s = P.book.sets.find((x) => x.id === id);
    if (!s) return P.page("exam", `<p class="dim">套卷不存在：${esc(id)}</p>`);
    const qids = [];
    s.sections.forEach((sec) => sec.items.forEach((it) => { if (typeof it === "string") qids.push(it); }));
    const mcN = qids.filter((q) => P.q(q) && P.q(q).options && P.q(q).options.length).length;
    const freeN = qids.length - mcN;
    let left = mcN * 60 + freeN * 360;

    const root = P.page("exam", `<a class="back" href="#/exam">← 套卷列表</a>
      <h2>${esc(s.title)}</h2>
      <p class="dim">${esc(s.unit || "")} · ${esc(s.note || "")} · 共 ${qids.length} 题（选择 ${mcN} · 主观 ${freeN}）</p>
      ${P.TPL}
      <div id="ebox"></div>
      <div class="stickybar"><span>已作答 <b id="es">0</b> / ${qids.length}</span>
        <span class="timer" id="etimer"></span><button class="btn" id="esub">交卷</button></div>`);
    const box = P.$("#ebox", root);
    const answered = new Set();
    const wrongIds = [];

    s.sections.forEach((sec) => {
      const h = document.createElement("h3");
      h.textContent = sec.title;
      box.appendChild(h);
      sec.items.forEach((it) => {
        const q = typeof it === "string" ? P.q(it) : null;
        const el = P.itemEl(q || it, {
          selfEval: !!q && !(q.options || []).length,
          onAnswer: (ok, qq) => { answered.add(qq.id); if (!ok) wrongIds.push(qq.id); upd(); },
          onSelf: (ok, qq) => { answered.add(qq.id); if (!ok) wrongIds.push(qq.id); upd(); },
        });
        box.appendChild(el);
      });
    });

    function upd() { P.$("#es", root).textContent = answered.size; }
    const timerEl = P.$("#etimer", root);
    const fmt = (n) => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
    timerEl.textContent = "⏱ " + fmt(left);
    const iv = setInterval(() => {
      left -= 1;
      timerEl.textContent = "⏱ " + fmt(Math.max(left, 0));
      if (left <= 0) submit(true);
    }, 1000);

    function submit(auto) {
      clearInterval(iv);
      let score = 0, total = 0;
      qids.forEach((qid) => {
        const q = P.q(qid);
        if (!q || !(q.options || []).length) return;
        total += 1;
        if (answered.has(qid) && !wrongIds.includes(qid)) score += 1;
      });
      const uniq = [...new Set(wrongIds)];
      P.state.mock[s.id] = { score: score, total: total, at: Date.now(), wrongIds: uniq };
      P.save();
      const pct = total ? Math.round(score * 100 / total) : 0;
      P.$(".stickybar", root).innerHTML = `<span>${auto ? "⏱ 时间到，已自动交卷" : "已交卷"} · 客观题 <b>${score}/${total}</b>（${pct}%）· 错题 ${uniq.length} 题已进错题本</span>
        <a class="btn" href="#/exam/wrong">看错题本</a> <a class="btn-s" href="#/exam">回套卷</a>`;
    }
    P.$("#esub", root).onclick = () => submit(false);
    upd();
    return root;
  };

  /* ---------- 题库 ---------- */
  const MODES = { mc: "期末 100 选择", subj: "期末 42 主观", drill: "一课一练随机" };
  P.views.examPool = function (mode) {
    if (!MODES[mode]) mode = "mc";
    const B = P.book;
    let ids = [];
    if (mode === "mc") ids = B.pool.mc.slice();
    else if (mode === "subj") ids = B.pool.subj.slice();
    else Object.values(B.drills).forEach((d) => d.sections.forEach((sec) => sec.items.forEach((it) => { if (typeof it === "string") ids.push(it); })));
    const root = P.page("exam", `<h2>题库 · ${MODES[mode]}</h2>${tabs("#/exam/pool/" + mode)}
      <div class="tabs">${Object.keys(MODES).map((k) => `<button class="tab ${k === mode ? "on" : ""}" data-m="${k}">${MODES[k]}</button>`).join("")}</div>
      <div id="qbox"></div>`);
    P.$$(".tabs .tab", root).forEach((b) => (b.onclick = () => { location.hash = "#/exam/pool/" + b.dataset.m; }));
    const box = P.$("#qbox", root);
    const arr = P.shuffle(ids.slice());
    const per = 5;
    let pi = 0, right = 0;
    function draw() {
      box.innerHTML = "";
      const meta = document.createElement("div");
      meta.className = "qmeta";
      meta.innerHTML = `<span>共 ${arr.length} 题 · 每轮 ${per} 题 · 本轮答对 <b>${right}</b> · 答错自动进错题本</span>
        <span><button class="btn-s" id="qnext">换一批</button></span>`;
      box.appendChild(meta);
      P.$("#qnext", meta).onclick = () => { pi = (pi + 1) % Math.max(1, Math.ceil(arr.length / per)); draw(); };
      arr.slice(pi * per, (pi + 1) * per).forEach((qid) => {
        const q = P.q(qid);
        if (!q) return;
        box.appendChild(P.itemEl(q, {
          selfEval: !(q.options || []).length,
          onAnswer: (ok) => { if (ok) right += 1; },
          onSelf: (ok) => { if (ok) right += 1; },
        }));
      });
    }
    draw();
    return root;
  };

  /* ---------- 错题本 ---------- */
  P.views.examWrong = function () {
    const ids = P.wrongIds();
    const groups = {};
    ids.forEach((id) => { const bid = String(id).split(".")[0]; (groups[bid] = groups[bid] || []).push(id); });
    const books = Object.keys(groups).sort((a, b) => (a === P.meta.id ? -1 : b === P.meta.id ? 1 : a.localeCompare(b)));
    const known = ids.map((id) => P.q(id)).filter(Boolean);
    const byType = {};
    known.forEach((q) => { byType[q.type] = (byType[q.type] || 0) + 1; });
    const weak = Object.entries(known.reduce((m, q) => { const k = P.ABILITY[q.ability] || "未标注"; m[k] = (m[k] || 0) + 1; return m; }, {}))
      .sort((a, b) => b[1] - a[1])[0];
    const diag = ids.length
      ? `待回收 <b>${ids.length}</b> 题${weak ? ` · 最弱维度：<b>${weak[0]}</b>（${weak[1]} 题）` : ""}${Object.keys(byType).length ? " · " + Object.entries(byType).map(([k, v]) => `${P.TYPES[k] || k} ${v}`).join(" / ") : ""}`
      : "错题本是空的——先去刷题或做一套卷。";
    const root = P.page("exam", `<h2>错题本</h2>${tabs("#/exam/wrong")}
      <div class="tipbox">${diag}<br><span class="dim">规则：答错入本；重做答对连对 2 次自动消错。多册时按册分组，当前册默认展开。</span></div>
      <div id="wlist"></div>`);
    const list = P.$("#wlist", root);
    if (!ids.length) { list.innerHTML = `<p class="dim">暂无错题。</p>`; return root; }

    books.forEach((bid) => {
      const meta = P.booksMeta().find((m) => m.id === bid) || { title: bid };
      const d = document.createElement("details");
      d.className = "wbook";
      if (bid === P.meta.id) d.open = true;
      d.innerHTML = `<summary>${esc(meta.title || bid)}<span class="dim">${groups[bid].length} 题</span></summary>`;
      const body = document.createElement("div");
      d.appendChild(body);
      if (P.isLoaded(bid)) {
        groups[bid].slice(0, 30).forEach((qid) => {
          const q = P.q(qid);
          if (!q) return;
          const w = P.state.wrong[q.id] || { n: 1, streak: 0 };
          const head = document.createElement("div");
          head.className = "wmeta";
          head.innerHTML = `<span class="tag">${P.TYPES[q.type] || q.type}</span><span class="tag ab">${P.ABILITY[q.ability] || ""}</span>
            <span class="dim">错 ${w.n} 次 · 连对 ${w.streak}/2${q.loc ? " · " + esc(q.loc) : ""}</span>`;
          body.appendChild(head);
          body.appendChild(P.itemEl(q, { selfEval: !(q.options || []).length }));
        });
      } else {
        const btn = document.createElement("button");
        btn.className = "btn-s";
        btn.textContent = `加载「${meta.title || bid}」的错题`;
        btn.onclick = () => P.ensureBook(bid, (err) => { if (!err) P.render(); });
        body.appendChild(btn);
      }
      list.appendChild(d);
    });
    return root;
  };

  /* ---------- 模板 ---------- */
  const TPL_TABS = [["how", "答题方法"], ["traps", "易错易混"], ["quotes", "名言警句"]];

  /* 结构化答题模板：分组卡片 + 关键词筛选 */
  function tplHay(c) {
    const parts = [c.title, c.when, c.tip];
    (c.steps || []).forEach((s) => {
      if (typeof s === "string") parts.push(s);
      else parts.push(s.t, s.d);
    });
    (c.formula || []).forEach((f) => parts.push(f));
    return parts.filter(Boolean).join(" ").toLowerCase();
  }

  function tplCard(c, i) {
    const steps = (c.steps || []).map((s) => typeof s === "string"
      ? `<li><span>${esc(s)}</span></li>`
      : `<li>${s.t ? `<b>${esc(s.t)}</b>` : ""}${s.d ? `<span>${esc(s.d)}</span>` : ""}</li>`).join("");
    const fs = (c.formula || []).filter(Boolean);
    return `<article class="tplc">
      <div class="tplc-h"><span class="tplc-no">${i + 1}</span><h4>${esc(c.title)}</h4></div>
      ${c.when ? `<p class="tplc-when"><em>认题</em>${esc(c.when)}</p>` : ""}
      ${steps ? `<ol class="tplc-steps">${steps}</ol>` : ""}
      ${fs.length ? `<div class="tplc-f"><em>套用句式</em><div>${fs.map((f) => `<p>${esc(f)}</p>`).join("")}</div></div>` : ""}
      ${c.tip ? `<p class="tplc-tip"><em>注意</em>${esc(c.tip)}</p>` : ""}
    </article>`;
  }

  function renderTplHow(box) {
    const tpl = P.book.tpl;
    const groups = (tpl && Array.isArray(tpl.groups)) ? tpl.groups : [];
    if (!groups.length) { box.innerHTML = `<p class="dim">暂无模板。</p>`; return; }
    const total = groups.reduce((a, g) => a + (g.cards || []).length, 0);
    let curG = "all", curQ = "";
    box.innerHTML = `<p class="dim tpl-intro">${esc(tpl.intro || "")}</p>
      <div class="tpl-tools">
        <input id="tplq" class="tpl-q" type="search" placeholder="搜题型或关键词：评析、启示、图表、怎么办、倡议书…" aria-label="搜索答题模板">
        <div class="tpl-chips" id="tplchips">
          <button class="tpl-chip on" data-g="all">全部 ${total}</button>
          ${groups.map((g) => `<button class="tpl-chip" data-g="${esc(g.id)}">${esc(g.title)} ${(g.cards || []).length}</button>`).join("")}
        </div>
      </div>
      <div id="tplout"></div>`;
    const out = P.$("#tplout", box);
    const inp = P.$("#tplq", box);
    const hay = new Map();
    groups.forEach((g) => (g.cards || []).forEach((c) => hay.set(c, tplHay(c))));
    function draw() {
      const toks = curQ.trim().toLowerCase().split(/\s+/).filter(Boolean);
      let html = "";
      groups.forEach((g) => {
        if (curG !== "all" && g.id !== curG) return;
        const cards = (g.cards || []).filter((c) => !toks.length || toks.every((t) => hay.get(c).includes(t)));
        if (!cards.length) return;
        html += `<section class="tpl-grp">
          <div class="tpl-gh"><h3>${esc(g.title)}</h3>${g.sub ? `<span class="dim">${esc(g.sub)}</span>` : ""}</div>
          <div class="tpl-list">${cards.map((c) => tplCard(c, (g.cards || []).indexOf(c))).join("")}</div></section>`;
      });
      out.innerHTML = html || `<p class="dim tpl-empty">没有匹配的模板，换个关键词（如「评析」「怎么办」「图表」）试试。</p>`;
    }
    if (inp) inp.oninput = () => { curQ = inp.value || ""; draw(); };
    P.$$(".tpl-chip", box).forEach((b) => (b.onclick = () => {
      curG = b.dataset.g;
      P.$$(".tpl-chip", box).forEach((x) => x.classList.toggle("on", x === b));
      draw();
    }));
    draw();
  }

  P.views.examTpl = function (tab) {
    tab = TPL_TABS.some((t) => t[0] === tab) ? tab : "how";
    const B = P.book;
    const root = P.page("exam", `<h2>模板 · 找到原文之后怎么写</h2>${tabs("#/exam/tpl/" + tab)}
      <div class="tabs">${TPL_TABS.map(([k, t]) => `<button class="tab ${k === tab ? "on" : ""}" data-t="${k}">${t}</button>`).join("")}</div>
      <div id="tbody"></div>`);
    P.$$(".tabs .tab", root).forEach((b) => (b.onclick = () => { location.hash = "#/exam/tpl/" + b.dataset.t; }));
    const box = P.$("#tbody", root);
    if (tab === "how") {
      renderTplHow(box);
    } else if (tab === "traps") {
      box.innerHTML = `<div class="fcards">${(B.traps || []).map((e) => `<div class="fcard ${e.verdict === "×" ? "bad" : "good"}">
        <div class="fcard-t">${e.verdict === "×" ? "❌" : "✅"} ${esc(e.stmt)}</div>
        <div class="tip">${esc(e.exp || "")}</div>
        <div class="fcard-s">${P.lessonLabel(e.lesson)}</div></div>`).join("")}</div>`;
    } else {
      box.innerHTML = `<div class="fcards">${(B.quotes || []).map((q) => `<div class="fcard">
        <div class="fcard-t">“${esc(q.q)}”</div><div class="fix">${esc(q.a || "")}</div>
        <div class="fcard-s">${P.lessonLabel(q.lesson)}</div></div>`).join("")}</div>`;
    }
    return root;
  };
})();
