/* 教材：单元 / 课（考点 · 一课一练 · 导图）/ 资源库 */
(function () {
  "use strict";
  const P = window.POL;
  const esc = P.esc;

  const pct = (id) => Math.round((P.lessonRate(id) || 0) * 100);
  const unitPct = (u) => {
    const ls = u.lessons.filter((l) => !l.removed);
    if (!ls.length) return 0;
    return Math.round(ls.reduce((a, l) => a + (P.lessonRate(l.id) || 0), 0) * 100 / ls.length);
  };
  const bar = (v) => `<span class="bar"><i style="width:${v}%"></i></span>`;
  P.pct = pct;
  P.unitPct = unitPct;
  P.bar = bar;

  P.views.bookHome = function () {
    const B = P.book;
    const nLesson = B.units.reduce((a, u) => a + u.lessons.filter((l) => !l.removed).length, 0);
    return P.page("book", `<h2>教材 · ${esc(P.meta.title)}</h2>
      <p class="dim">${B.units.length} 单元 ${nLesson} 课 · 每条考点都带教材页码，点「P原文」直接跳转。</p>
      <div class="units">${B.units.map((u) => `<a class="unit" href="#/book/u/${u.no}">
        <div class="u-h"><span class="u-no">第${P.UNITS[u.no - 1]}单元</span><span class="u-t">${esc(u.title)}</span><span class="u-c">${u.lessons.filter((l) => !l.removed).length} 课</span></div>
        <div class="u-s">${esc((u.intro || "").slice(0, 48))}…</div>
        <div class="u-m">掌握度 ${bar(unitPct(u))}<span class="dim"> ${unitPct(u)}%</span></div>
      </a>`).join("")}</div>
      <p class="dim"><a class="btn-s" href="#/book/lib">资源库（6 份 PDF）→</a></p>`);
  };

  P.views.bookUnit = function (no) {
    const u = P.book.units[no - 1];
    if (!u) return P.page("book", `<p class="dim">单元不存在</p>`);
    return P.page("book", `<a class="back" href="#/book">← 全部单元</a>
      <h2>第${P.UNITS[no - 1]}单元 · ${esc(u.title)}</h2>
      <p class="dim">${esc(u.intro || "")}</p>
      <div class="lessons">${u.lessons.map((l) => `<a class="lesson ${l.removed ? "off" : ""}" href="#/book/lesson/${l.id}">
        <div class="l-h"><span class="l-no">第${l.no}课</span><span class="l-t">${esc(l.title)}</span>
        ${l.removed ? '<span class="badge warn">已剔除</span>' : `<span class="badge">P${l.pages[0]}-${l.pages[1]}</span>`}</div>
        ${l.removed ? "" : `<div class="u-m">${bar(pct(l.id))}<span class="dim"> ${P.MASTERY_T[P.mastery(l.id)]}</span></div>`}
      </a>`).join("")}</div>`);
  };

  P.views.bookLesson = function (id) {
    const l = P.lesson(id);
    if (!l) return P.page("book", `<p class="dim">课不存在：${esc(id)}</p>`);
    const drill = P.book.drills[id];
    const nDrill = drill ? drill.sections.reduce((a, s) => a + s.items.filter((i) => typeof i === "string").length, 0) : 0;
    const root = P.page("book", `<a class="back" href="#/book/u/${l.unit}">← 第${l.unit}单元</a>
      <h2>第${l.no}课 · ${esc(l.title)}</h2>
      <p class="dim">教材 P${l.pages[0]}-${l.pages[1]} ·
        <a class="btn-s" href="assets/pdfs/textbook.pdf#page=${l.pages[0]}" target="_blank">打开教材 PDF ↗</a>
        ${nDrill ? ` · 一课一练 ${nDrill} 题` : ""}</p>
      ${P.TPL}
      <div class="tabs" id="lt">
        ${l.removed ? `<button class="tab on" data-t="kno">已剔除</button>` : `
        <button class="tab on" data-t="kno">考点 ${(l.sections || []).length}</button>
        <button class="tab" data-t="drill">${drill ? "一课一练" : "练习（无）"}</button>
        <button class="tab" data-t="map">思维导图</button>`}
      </div>
      <div id="lbody"></div>`);
    const body = P.$("#lbody", root);

    function render(t) {
      body.innerHTML = "";
      if (t === "kno") {
        if (l.removed) { body.innerHTML = `<div class="tipbox">本课已按要求剔除，不进入练习与统计。</div>`; return; }
        const wrap = document.createElement("div");
        wrap.innerHTML = (l.sections || []).map((s) => `<div class="ksec"><h3>${esc(s.section || "")}</h3>
          <div class="qa"><div class="qa-q">${esc(s.q)}${s.key ? '<span class="badge warn">★重点</span>' : ""}
            ${P.pg(s.q) ? `<a class="btn-s" href="assets/pdfs/textbook.pdf#page=${P.pg(s.q)}" target="_blank">P${P.pg(s.q)} 原文</a>` : ""}</div>
            <div class="qa-a">${esc(s.a).replace(/\n/g, "<br>")}</div></div></div>`).join("");
        body.appendChild(wrap);
        return;
      }
      if (t === "drill") {
        if (!drill) { body.innerHTML = `<div class="tipbox">本课暂无练习。</div>`; return; }
        drill.sections.forEach((sec) => {
          const h = document.createElement("h3");
          h.textContent = sec.title;
          body.appendChild(h);
          sec.items.forEach((it) => body.appendChild(P.itemEl(it)));
        });
        return;
      }
      body.innerHTML = `<iframe class="pdf" src="${esc(l.map)}"></iframe>`;
    }

    P.$$("#lt .tab", root).forEach((b) => (b.onclick = () => {
      P.$$("#lt .tab", root).forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      render(b.dataset.t);
    }));
    render("kno");
    return root;
  };

  const LIB = [
    ["assets/pdfs/textbook.pdf", "电子教材（人教七上 114 页）", "开卷主角：支持 PDF 页码跳转（P16 → 第2课）"],
    ["assets/pdfs/map-1.pdf", "第一单元思维导图", "图片版"],
    ["assets/pdfs/map-2.pdf", "第二单元思维导图", "图片版"],
    ["assets/pdfs/map-3.pdf", "第三单元思维导图", "图片版"],
    ["assets/pdfs/map-4.pdf", "第四单元思维导图", "图片版"],
    ["assets/pdfs/answers-7a.pdf", "道法 7A 答案汇编", "图片版"],
  ];

  P.views.bookLib = function () {
    return P.page("book", `<h2>资源库 · PDF 原件</h2>
      <p class="dim">其余资料已全部提取为网页交互。开卷考试的核心工具是<b>电子教材</b>——所有考点卡片都能跳到对应页码。</p>
      <div class="lib">${LIB.map(([p, t, s]) => `<details class="lib-item"><summary>${t} <span class="dim">${s}</span></summary><iframe class="pdf" src="${p}"></iframe></details>`).join("")}</div>`);
  };
})();
