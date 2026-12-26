/* 三反射：情境→考点 / 考点→页码 / 考点→句式 */
(function () {
  "use strict";
  const P = window.POL;
  const esc = P.esc;

  const TABS = [
    ["locate", "① 情境→考点"],
    ["page", "② 考点→页码"],
    ["tpl", "③ 考点→句式"],
  ];

  P.views.drill = function (kind, arg) {
    kind = TABS.some((t) => t[0] === kind) ? kind : "locate";
    const root = P.page("drill", `<h2>三反射</h2>
      <p class="dim">开卷考拼的是反射速度：看到材料 3 秒知道考哪课 → 5 秒翻到那一页 → 知道该答哪几条。</p>
      <div class="tabs">${TABS.map(([id, t]) => `<button class="tab ${id === kind ? "on" : ""}" data-k="${id}">${t}</button>`).join("")}</div>
      <div id="dbody"></div>`);
    P.$$(".tabs .tab", root).forEach((b) => (b.onclick = () => { location.hash = "#/drill/" + b.dataset.k; }));
    const body = P.$("#dbody", root);
    if (kind === "locate") locate(body, arg || "");
    else if (kind === "page") pageDrill(body);
    else tplDrill(body);
    return root;
  };

  /* ---------- ① 情境 → 考点 ---------- */
  const HOT = ["梦想", "学习", "认识自己", "他人评价", "家", "亲情", "老师", "友谊", "集体", "生命", "安全", "规则", "责任", "价值", "理想"];

  function locate(body, q0) {
    body.innerHTML = `<div class="findbox"><svg class="i"><use href="#i-search"/></svg>
        <input id="fq" placeholder="粘贴题干关键词，如：家风 / 竞争 / 心肺复苏…" value="${esc(q0)}"></div>
      <div class="hot">${HOT.map((h) => `<button class="tab" data-h="${h}">${h}</button>`).join("")}</div>
      <div id="fres"></div>
      <div id="stest"></div>`;
    const inp = P.$("#fq", body), res = P.$("#fres", body);

    function search(q) {
      q = (q || "").trim();
      if (!q) { res.innerHTML = `<p class="dim">试试上面的热门词，或粘贴题干。</p>`; return; }
      const hits = P.search(q);
      const top = hits.slice(0, 30);
      res.innerHTML = top.length
        ? `<p class="dim">命中 ${hits.length} 条，显示前 ${top.length}：</p>` + top.map(({ e, i }) => {
          const snip = esc(e.text.slice(Math.max(0, i - 10), i)) + "<mark>" + esc(e.text.slice(i, i + q.length)) + "</mark>" +
            esc(e.text.slice(i + q.length, i + q.length + 70));
          const kindT = { kno: "教材考点", must: "必背", trap: "易错", quote: "名言", q: "真题" }[e.kind] || "条目";
          const loc = `${e.unit ? "第" + P.UNITS[e.unit - 1] + "单元 · " : ""}${e.lesson ? P.lessonLabel(e.lesson) : ""}${e.page ? " · P" + e.page : ""}`;
          const links = [
            e.lesson && e.kind !== "q" ? `<a class="btn-s" href="#/book/lesson/${e.lesson}">去复习</a>` : "",
            e.page ? `<a class="btn-s" href="assets/pdfs/textbook.pdf#page=${e.page}" target="_blank">教材 P${e.page} ↗</a>` : "",
          ].join("");
          return `<div class="fres-item"><div class="fr-h"><span class="tag">${kindT}</span><b>${loc}</b><span class="dim">${esc(e.sub || "")}</span></div>
            <div class="fr-t">…${snip}…</div><div class="fr-l">${links}</div></div>`;
        }).join("")
        : `<p class="dim">没找到「${esc(q)}」——换一个教材常用词试试。</p>`;
    }
    inp.addEventListener("input", () => search(inp.value));
    P.$$(".hot .tab", body).forEach((b) => (b.onclick = () => { inp.value = b.dataset.h; search(b.dataset.h); }));
    search(q0);

    /* 自测：给情境题干，4 选 1 定位到课，5 秒 */
    const pool = P.IDX().filter((e) => (e.kind === "kno" || e.kind === "must") && e.lesson);
    const box = P.$("#stest", body);
    function next() {
      if (!pool.length) return;
      const e = pool[Math.floor(Math.random() * pool.length)];
      const others = P.lessons.filter((l) => !l.removed && l.id !== e.lesson);
      const cands = P.shuffle([P.lesson(e.lesson)].concat(P.shuffle(others).slice(0, 3)).filter(Boolean));
      const t0 = Date.now();
      let done = false;
      box.innerHTML = `<div class="quizbox">
        <div class="qmeta"><span>情境→考点 · 5 秒内点出考哪一课</span><span id="tick">⏱ 5</span></div>
        <div class="stem">${esc(e.title)}</div>
        <div class="opts">${cands.map((l) => `<button class="opt" data-id="${l.id}"><b>${l.no}</b><span>${esc(l.title)}</span></button>`).join("")}</div>
        <div class="sres dim"></div></div>`;
      const tick = P.$("#tick", box), sres = P.$(".sres", box);
      let left = 5;
      const iv = setInterval(() => { left -= 1; tick.textContent = "⏱ " + left; if (left <= 0) finish(null); }, 1000);
      function finish(pick) {
        if (done) return;
        done = true;
        clearInterval(iv);
        const ok = pick === e.lesson;
        const ms = Date.now() - t0;
        P.recordDrill("locate", e.lesson, ok, ms);
        P.$$(".opt", box).forEach((b) => {
          b.disabled = true;
          if (b.dataset.id === e.lesson) b.classList.add("ok");
          else if (b.dataset.id === pick) b.classList.add("no");
        });
        sres.innerHTML = (ok ? "✅ 对了" : "❌ 错了") + ` · 用时 ${(ms / 1000).toFixed(1)}s · 答案：${P.lessonLabel(e.lesson)} ${esc(P.lesson(e.lesson).title)}` +
          (e.page ? ` · <a class="btn-s" href="assets/pdfs/textbook.pdf#page=${e.page}" target="_blank">P${e.page} 原文 ↗</a>` : "") +
          ` <button class="btn-s" id="snext">下一题</button>`;
        P.$("#snext", sres).onclick = next;
      }
      P.$$(".opt", box).forEach((b) => (b.onclick = () => finish(b.dataset.id)));
      tick.textContent = "⏱ 5";
    }
    next();
  }

  /* ---------- ② 考点 → 页码 ---------- */
  function pageDrill(body) {
    const pool = [];
    P.book.units.forEach((u) => u.lessons.forEach((l) => {
      if (l.removed) return;
      (l.sections || []).forEach((s) => {
        const p = P.pg(s.q);
        if (p) pool.push({ q: s.q.replace(/（P[^）]*）/g, "").trim(), page: p, lesson: l.id });
      });
    }));
    body.innerHTML = `<div class="tipbox">练法：看问题 → 用纸质教材（或 PDF）找到页码 → 填数字。15 秒一题，练到「知道大概在哪一页」。</div>
      <div id="pbox"></div>`;
    const box = P.$("#pbox", body);
    function next() {
      if (!pool.length) { box.innerHTML = `<p class="dim">暂无可用考点。</p>`; return; }
      const it = pool[Math.floor(Math.random() * pool.length)];
      const t0 = Date.now();
      let done = false;
      box.innerHTML = `<div class="quizbox">
        <div class="qmeta"><span>考点→页码 · 15 秒</span><span id="tick">⏱ 15</span></div>
        <div class="stem">${esc(it.q)}</div>
        <div class="pin"><input id="pnum" type="number" inputmode="numeric" placeholder="教材第几页"><button class="btn" id="psub">确认</button></div>
        <div class="sres dim"></div></div>`;
      const tick = P.$("#tick", box), sres = P.$(".sres", box), inp = P.$("#pnum", box);
      let left = 15;
      const iv = setInterval(() => { left -= 1; tick.textContent = "⏱ " + left; if (left <= 0) finish(null); }, 1000);
      function finish(v) {
        if (done) return;
        done = true;
        clearInterval(iv);
        const ok = v !== null && +v === it.page;
        P.recordDrill("page", it.lesson, ok, Date.now() - t0);
        sres.innerHTML = (ok ? "✅ 对了" : "❌ 错了") + ` · 正确页码 P${it.page}（${P.lessonLabel(it.lesson)}）` +
          ` · <a class="btn-s" href="assets/pdfs/textbook.pdf#page=${it.page}" target="_blank">P${it.page} 原文 ↗</a>` +
          ` <button class="btn-s" id="pnext">下一题</button>`;
        P.$("#pnext", sres).onclick = next;
      }
      P.$("#psub", box).onclick = () => finish(inp.value === "" ? null : inp.value);
      inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") finish(inp.value === "" ? null : inp.value); });
    }
    next();
  }

  /* ---------- ③ 考点 → 句式 ---------- */
  function splitPoints(a) {
    const s = String(a || "").trim();
    const p1 = s.split(/(?=[①②③④⑤⑥⑦⑧⑨⑩])/).map((x) => x.trim()).filter(Boolean);
    if (p1.length >= 2) return p1;
    const p2 = s.split(/(?=（\d+）)/).map((x) => x.trim()).filter(Boolean);
    return p2.length >= 2 ? p2 : [s];
  }

  function tplDrill(body) {
    body.innerHTML = `<div class="tpl-card"><b>评析题句式</b>：判断表态（对/错/片面）→ 教材依据（第几课哪条）→ 材料分析（结合题干）→ 结论做法。</div>
      <div class="tabs" id="tt">
        <button class="tab on" data-t="points">要点自评</button>
        <button class="tab" data-t="recite">背诵抽问</button>
      </div>
      <div id="tbody"></div>`;
    const box = P.$("#tbody", body);
    P.$$("#tt .tab", body).forEach((b) => (b.onclick = () => {
      P.$$("#tt .tab", body).forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      b.dataset.t === "points" ? points() : recite();
    }));
    points();

    function points() {
      const pool = [];
      P.book.units.forEach((u) => u.lessons.forEach((l) => {
        if (l.removed) return;
        (l.sections || []).forEach((s) => pool.push({ q: s.q, a: s.a, lesson: l.id, no: l.no, page: P.pg(s.q) }));
      }));
      if (!pool.length) { box.innerHTML = `<p class="dim">暂无考点。</p>`; return; }
      const it = pool[Math.floor(Math.random() * pool.length)];
      const pts = splitPoints(it.a);
      box.innerHTML = `<div class="quizbox">
        <div class="qmeta"><span>看到问题 → 先在脑中组织答案 → 再逐条核对</span></div>
        <div class="stem">${esc(it.q)}</div>
        <div class="pbtn"><button class="btn" id="revealP">对答案</button></div>
        <div id="plist" class="hidden">${pts.map((p, i) => `<div class="pt" data-i="${i}">
          <div class="pt-t">${esc(p)}</div>
          <div class="pt-b"><button class="btn-s hit">说到了</button><button class="btn-s miss">漏了</button></div></div>`).join("")}
          <div class="dim">${P.lessonLabel(it.lesson)}${it.page ? ` · <a class="btn-s" href="assets/pdfs/textbook.pdf#page=${it.page}" target="_blank">P${it.page} 原文 ↗</a>` : ""}
          <button class="btn-s" id="tnext">换一题</button></div>
        </div></div>`;
      P.$("#revealP", box).onclick = () => P.$("#plist", box).classList.remove("hidden");
      P.$$(".pt", box).forEach((row) => {
        const qid = `${P.book.book}.tpl.${it.no}.${+row.dataset.i + 1}`;
        P.$(".hit", row).onclick = () => { P.markRight(qid); row.classList.add("ok"); };
        P.$(".miss", row).onclick = () => { P.markWrong(qid); row.classList.add("no"); };
      });
      const tnext = P.$("#tnext", box);
      if (tnext) tnext.onclick = points;
    }

    function recite() {
      const groups = P.book.recite || {};
      const keys = Object.keys(groups).filter((k) => (groups[k] || []).length);
      const label = { early: "早背晚默", outline: "背诵提纲", sticker: "课课贴" };
      if (!keys.length) { box.innerHTML = `<p class="dim">暂无背诵数据。</p>`; return; }
      const all = [];
      keys.forEach((k) => groups[k].forEach((sec) => (sec.items || []).forEach((it) => all.push({ g: k, sec: sec.title, it }))));
      const pick = all[Math.floor(Math.random() * all.length)];
      box.innerHTML = `<div class="quizbox">
        <div class="qmeta"><span>背诵抽问 · ${label[pick.g] || pick.g} · ${esc(pick.sec)}</span></div>
        <div class="stem">${esc(pick.it.q)}</div>
        <div class="pbtn"><button class="btn" id="rshow">看答案</button></div>
        <div class="ans hidden" id="rans"><div class="ans-a">${esc(pick.it.a || "（暂无答案文本）")}</div>
          <div class="self"><button class="btn-s" id="rnext">换一题</button></div></div></div>`;
      P.$("#rshow", box).onclick = () => P.$("#rans", box).classList.remove("hidden");
      P.$("#rnext", box).onclick = recite;
    }
  }
})();
