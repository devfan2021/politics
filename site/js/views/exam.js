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

  /* 长文档结构化：分节可折叠 + 条目化（PDF 抽取出来是一整段几千字） */
  const DOC_MARK = /(?=“[^”]{1,12}”型(?:题目|简答题|题))|(?=【[^】]{2,10}】)|(?=\d{1,2}[.、]\s?[^\d])|(?=（\d+）)|(?=[①②③④⑤⑥⑦⑧⑨⑩])/g;

  function splitLong(x) {
    return x.split(DOC_MARK).map((s) => s.trim()).filter(Boolean);
  }

  function liHtml(s) {
    const m = /^(【[^】]{1,12}】)([\s\S]*)$/.exec(s);
    return m ? `<li><b class="doc-tag">${esc(m[1])}</b>${esc(m[2])}</li>` : `<li>${esc(s)}</li>`;
  }

  function paraHtml(x) {
    const segs = splitLong(x);
    if (segs.length < 2) return `<p class="doc-p">${esc(x)}</p>`;
    return `<ul class="bul">${segs.map(liHtml).join("")}</ul>`;
  }

  /* 单段长文 → 按 "01/02/03/04" 切成 h2 + 正文 */
  function normalizeDoc(doc) {
    const bs = doc.blocks || [];
    if (bs.length === 1 && bs[0].t === "p" && bs[0].x.length > 600) {
      const secs = bs[0].x.split(/(?=(?:^|\s)\d{2}\s+[^\d])/).map((s) => s.trim()).filter(Boolean);
      const out = [];
      secs.forEach((s) => {
        const m = /^(\d{2})\s+([^\s\d“【：]{2,20})\s*([\s\S]*)$/.exec(s);
        if (m) {
          out.push({ t: "h2", x: `${m[1]} ${m[2].trim()}` });
          if (m[3].trim()) out.push({ t: "p", x: m[3].trim() });
        } else out.push({ t: "p", x: s });
      });
      return out;
    }
    return bs;
  }

  function renderDoc(doc) {
    const bs = normalizeDoc(doc);
    let html = `<div class="ksec doc"><h3>${esc(doc.title)}</h3>`;
    let opened = false, first = true;
    bs.forEach((b) => {
      if (b.t === "h2") {
        if (opened) html += "</details>";
        html += `<details class="doc-sec"${first ? " open" : ""}><summary>${esc(b.x)}</summary>`;
        opened = true; first = false;
      } else if (b.t === "h3") {
        html += `<h4 class="doc-h">${esc(b.x)}</h4>`;
      } else {
        html += paraHtml(b.x);
      }
    });
    if (opened) html += "</details>";
    return html + "</div>";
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
      box.innerHTML = (B.tpl || []).map(renderDoc).join("");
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
