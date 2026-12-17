/* 道法期末复习 · 人教七上 —— app.js (v3: drills / exams / memorization / how) */
(function () {
  "use strict";
  const D = window.DATA;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- storage ---------- */
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  };
  const done = store.get("df7a.done", { kno: {}, flash: {}, quiz: {}, mock: {} });
  const saveDone = () => store.set("df7a.done", done);

  /* ---------- nav ---------- */
  const NAV = [
    ["", "教材知识", "book-open"],
    ["flash", "速记卡片", "layers"],
    ["quiz", "刷题", "target"],
    ["exams", "模拟考", "file-check"],
    ["mem", "背诵", "clock"],
    ["tips", "技巧", "lightbulb"],
    ["lib", "资源库", "folder"],
  ];
  function navHtml(active) {
    return '<nav class="nav">' + NAV.map(([r, t, ic]) =>
      `<a class="nav-a ${active === r ? "on" : ""}" href="#/${r}"><svg class="i"><use href="#i-${ic}"/></svg><span>${t}</span></a>`).join("") + "</nav>";
  }
  const SPRITE = `<svg style="display:none"><symbol id="i-book-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></symbol><symbol id="i-layers" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 2 7l10 5 10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></symbol><symbol id="i-target" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></symbol><symbol id="i-file-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/></symbol><symbol id="i-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></symbol><symbol id="i-lightbulb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z"/></symbol><symbol id="i-folder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></symbol></svg>`;
  const page = (active, inner) => {
    const el = document.createElement("div");
    el.innerHTML = `${SPRITE}<div class="wrap">${navHtml(active)}<main class="content">${inner}</main></div>`;
    return el;
  };

  /* ---------- shared bits ---------- */
  const prog = (arr, total) => {
    const n = arr.length;
    return `<div class="bar"><i style="width:${total ? (100 * n / total) : 0}%"></i></div><div class="bar-num">${n} / ${total}</div>`;
  };
  const MC_LETTERS = ["A", "B", "C", "D"];
  function optHtml(opt, key) {
    return `<button class="opt" data-o="${key}"><b>${MC_LETTERS[key]}</b><span>${esc(opt)}</span></button>`;
  }
  // MC / free / text item renderer with reveal (used by quiz & exam)
  function itemEl(it, showAns) {
    if (it.type === "text") return `<div class="q text-block">${esc(it.text).replace(/\n/g, "<br>")}</div>`;
    let h = `<div class="q ${it.type}"><div class="q-top"><span class="q-n">Q${it.n != null ? it.n : ""}</span><span class="tag ${it.type}">${it.type === "mc" ? "选择" : "主观"}</span>${it.answer || it.analysis ? `<button class="btn reveal">看答案</button>` : ""}</div><div class="stem">${esc(it.text)}</div>`;
    if (it.options) h += `<div class="opts">${it.options.map((o, i) => o ? optHtml(o, i) : "").join("")}</div>`;
    if (it.answer || it.analysis) h += `<div class="ans hidden"><div class="ans-a"><b>参考答案</b>${esc(it.answer)}</div>${it.analysis ? `<div class="ans-x"><b>解析</b>${esc(it.analysis)}</div>` : ""}</div>`;
    h += "</div>";
    const el = document.createElement("div");
    el.innerHTML = h;
    const box = el.firstChild;
    const rev = $(".reveal", box);
    const ans = $(".ans", box);
    if (rev && ans) rev.onclick = () => ans.classList.toggle("hidden");
    if (showAns) ans && ans.classList.remove("hidden");
    if (it.type === "mc") $$(".opt", box).forEach((b) => (b.onclick = () => {
      $$(".opt", box).forEach((x) => x.classList.remove("pick"));
      b.classList.add("pick");
    }));
    return box;
  }

  /* ================= HOME ================= */
  function vHome() {
    const nKno = done.kno ? Object.keys(done.kno).length : 0;
    const nFlash = (done.flash ? Object.values(done.flash).flat() : []).filter(Boolean).length;
    const nQuiz = (done.quiz ? Object.values(done.quiz).flat() : []).filter(Boolean).length;
    const nMock = done.mock ? Object.keys(done.mock).length : 0;
    const totalFlash = D.must52.length + D.easy29.length + D.quotes.length;
    const cards = [
      ["u", "教材知识", "12 课 · 74 个考点", `${nKno} / 12 课已梳理`, "good"],
      ["flash", "速记卡片", "52 必背 + 易错 + 名言", `${nFlash} / ${totalFlash} 已掌握`, "good"],
      ["quiz", "刷题", "156 课后题 + 178 专项", `${nQuiz} 题已做`, "warn"],
      ["exams", "模拟考", "12 套完整卷子", `${nMock} / 12 套完成`, "warn"],
      ["mem", "背诵", "早背晚默 · 提纲 · 课课贴", "打卡式记忆", "info"],
      ["tips", "技巧", "易错易混 + 答题模板", "28 易错 + 模板", "info"],
      ["lib", "资源库", "导图 / 答案 PDF", "6 份原件", "info"],
    ];
    const inner = `
    <header class="hero">
      <div>
        <h1>道德与法治 · 期末复习</h1>
        <p class="sub">人教部编版 七年级上册 · 第 2-13 课（已按要求剔除第一单元第一课）</p>
      </div>
      <button class="btn btn-s" id="resetBtn">重置进度</button>
    </header>
    <div class="grid">${cards.map(([r, t, s2, doneTxt, tone]) => `
      <a class="card" href="#/${r}">
        <div class="card-t">${t}</div>
        <div class="card-s">${s2}</div>
        <div class="badge ${tone}">${doneTxt}</div>
      </a>`).join("")}
    </div>
    <section class="tipbox">
      <b>复习路线建议：</b>教材知识（第2-3课→第13课）→ 速记卡片 → 一课一练 → 模拟考（先月考01/02，再期中+月三）→ 刷题（期中70/期末100）→ 背诵打卡。
    </section>`;
    const root = page("", inner);
    $("#resetBtn", root).onclick = () => {
      if (confirm("确定清空全部学习进度？")) {
        Object.keys(done).forEach((k) => (done[k] = {}));
        saveDone(); location.hash = "#/"; location.reload();
      }
    };
    return root;
  }

  /* ================= UNITS / LESSON ================= */
  function vUnits() {
    const inner = `<h2>教材知识 · 四单元</h2>
      <div class="units">${D.units.map((u) => {
        const ls = u.lessons;
        const doneN = ls.filter((l) => done.kno["L" + l.no]).length;
        return `<a class="unit" href="#/u/${u.no}">
          <div class="u-h"><span class="u-no">第${["一","二","三","四"][u.no-1]}单元</span><span class="u-t">${u.title}</span><span class="u-c">${doneN}/${ls.length}</span></div>
          ${u.intro}
          <div class="u-bar"><i style="width:${ls.length ? 100 * doneN / ls.length : 0}%"></i></div>
        </a>`;
      }).join("")}</div>`;
    return page("", inner);
  }

  function vUnit(uNo) {
    const u = D.units[uNo - 1];
    if (!u) return page("", `<p>不存在</p>`);
    const inner = `<a class="back" href="#/">← 全部单元</a><h2>第${["一","二","三","四"][uNo-1]}单元 · ${u.title}</h2>
      <p class="dim">${u.intro}</p>
      <div class="lessons">${u.lessons.map((l) => {
        const isL1 = l.no === 1;
        return `<a class="lesson ${isL1 ? "off" : ""}" href="#/lesson/${l.no}">
          <div class="l-h"><span class="l-no">第${l.no}课</span><span class="l-t">${l.title}</span>${isL1 ? '<span class="badge warn">已按你的要求剔除</span>' : done.kno["L" + l.no] ? '<span class="badge good">✓ 已掌握</span>' : '<span class="badge">待复习</span>'}</div>
          <div class="l-s">P${l.pages[0]}-${l.pages[1]} · ${isL1 ? "" : l.sections.length + " 个知识框架 · " + (D.drills[l.no] ? "含一课一练" : "")}</div>
        </a>`;
      }).join("")}</div>`;
    return page("", inner);
  }

  function vLesson(no) {
    const u = D.units.find((x) => x.lessons.some((l) => l.no === no));
    const l = u && u.lessons.find((x) => x.no === no);
    if (!l) return page("", `<p>不存在</p>`);
    const isL1 = no === 1;
    const drill = D.drills[no];
    const knoCount = l.sections.reduce((a, s) => a + s.points.length, 0);
    const inner = `<a class="back" href="#/u/${u.no}">← 第${u.no}单元</a>
      <h2>第${l.no}课 · ${l.title}</h2>
      <p class="dim">教材 P${l.pages[0]}-${l.pages[1]}${isL1 ? " · 已剔除复习内容（仅占位）" : ` · ${knoCount} 个知识点`}</p>
      <div class="tabs" id="lt">
        ${!isL1 ? `<button class="tab on" data-t="kno">教材知识</button>
        <button class="tab" data-t="drill">${drill ? "一课一练" : "练习(无)"}</button>
        <button class="tab" data-t="map">思维导图 PDF</button>` : `<button class="tab on" data-t="kno">（已剔除）</button>`}
      </div>
      <div id="lbody"></div>`;
    const root = page("", inner);
    const body = $("#lbody", root);
    const tabs = {
      kno: () => isL1
        ? `<div class="tipbox warn">本课（第一课 开启初中生活）已按你的要求剔除，不再纳入复习范围。</div>`
        : l.sections.map((s) => `
          <div class="ksec"><h3>${s.title}</h3>
            ${s.points.map((p) => `<div class="pt" data-id="${no}-${s.title}-${p.k}"><b>${p.k}</b><div class="pt-t">${p.t}</div>${p.page ? `<span class="pg">P${p.page}</span>` : ""}</div>`).join("")}
          </div>`).join(""),
      drill: () => drill
        ? drill.sections.map((s) => `
           <div class="ksec"><h3>${esc(s.title)}</h3>
             ${s.items.map((it) => "<div class="qwrap"></div>").join("")}
           </div>`).join("") + `<p class="dim">共 ${drill.sections.reduce((a, s) => a + s.items.length, 0)} 题 · 点「看答案」查看解析</p>`
        : `<div class="tipbox warn">本课暂无练习数据。</div>`,
      map: () => `<iframe class="pdf" src="${l.map}"></iframe>`,
    };
    let cur = isL1 ? "kno" : "kno";
    const render = (t) => {
      cur = t;
      body.innerHTML = tabs[t]();
      if (t === "drill") {
        $$("h3", body).forEach((h) => {
          const sec = drill.sections.find((s) => s.title === h.textContent);
          if (!sec) return;
          const box = h.parentElement;
          $$(".qwrap", box).forEach((w, i) => {
            w.appendChild(itemEl(sec.items[i], false));
          });
        });
      }
    };
    render(cur);
    $$("#lt .tab", root).forEach((b) => (b.onclick = () => {
      $$("#lt .tab", root).forEach((x) => x.classList.remove("on"));
      b.classList.add("on"); render(b.dataset.t);
    }));
    // mark done when all points seen
    root.onclick = (e) => {
      const pt = e.target.closest(".pt");
      if (!pt) return;
      const seen = store.get("df7a.seen", {});
      seen[pt.dataset.id] = 1;
      store.set("df7a.seen", seen);
      pt.classList.add("seen");
    };
    return root;
  }

  /* ================= FLASH ================= */
  const FG = [
    ["must", "52必背"], ["easy", "易错易混"], ["quotes", "名言警句"], ["flash", "教材速记"],
  ];
  const poolOf = (g) => g === "must" ? D.must52 : g === "easy" ? D.easy29 : g === "quotes" ? D.quotes : flashPool();
  function flashPool() {
    const out = [];
    D.units.forEach((u) => u.lessons.forEach((l) => {
      if (l.no === 1) return;
      l.sections.forEach((s) => s.points.forEach((p) => {
        if (p.t.length > 26) out.push({ k: `${l.no}·${p.k}`, t: p.k ? `${p.k}｜${p.t}` : p.t, sub: `第${l.no}课 ${l.title} / ${s.title}`, star: false });
      }));
    }));
    return out;
  }
  const flashCount = FG.reduce((a, [g]) => a + (g === "flash" ? flashPool().length : poolOf(g).length), 0);

  function vFlash(g) {
    g = g || "must";
    const items = poolOf(g);
    const key = (it, i) => (it.k || (it.t || "").slice(0, 14) + i);
    const doneArr = done.flash[g] || [];
    const inner = `<h2>速记卡片</h2>
      <div class="tabs">${FG.map(([id, t]) => `<a class="tab ${g === id ? "on" : ""}" href="#/flash/${id}">${t} <span class="dim">${poolOf(id).length}</span></a>`).join("")}</div>
      <div class="bar"><i style="width:${items.length ? 100 * doneArr.length / items.length : 0}%"></i></div>
      <div class="fbar">
        <span>已掌握 ${doneArr.length} / ${items.length}</span>
        <span>
          <button class="btn btn-s" id="fAll">全部标记</button>
          <button class="btn btn-s" id="fNone">清零</button>
        </span>
      </div>
      <div class="fcards">${items.map((it, i) => {
        const k = key(it, i);
        const od = doneArr.includes(k);
        return `<div class="fcard ${od ? "done" : ""}" data-k="${esc(k)}">
          <div class="fcard-t">${esc(it.k || it.t || "")}</div>
          ${it.sub ? `<div class="fcard-s">${esc(it.sub)}</div>` : ""}
          ${it.star ? '<span class="star">★</span>' : ""}
          <button class="btn btn-s fmark">${od ? "✓ 已掌握" : "标记掌握"}</button>
        </div>`;
      }).join("")}</div>`;
    const root = page("flash", inner);
    const toggle = (k, v) => {
      const a = done.flash[g] || [];
      const i2 = a.indexOf(k);
      if (v && i2 < 0) a.push(k);
      if (!v && i2 >= 0) a.splice(i2, 1);
      done.flash[g] = a; saveDone();
    };
    $$(".fcard", root).forEach((c) => {
      c.querySelector(".fmark").onclick = () => {
        const od = c.classList.contains("done");
        toggle(c.dataset.k, !od);
        c.classList.toggle("done");
        c.querySelector(".fmark").textContent = od ? "标记掌握" : "✓ 已掌握";
      };
    });
    $("#fAll", root).onclick = () => { done.flash[g] = items.map((it, i) => key(it, i)); saveDone(); location.reload(); };
    $("#fNone", root).onclick = () => { done.flash[g] = []; saveDone(); location.reload(); };
    return root;
  }

  /* ================= QUIZ ================= */
  const QMODES = [
    ["rand", "一课一练(随机)", () => D.drills ? Object.values(D.drills).flatMap((d) => d.sections.flatMap((s) => s.items.filter((i) => i.type !== "text"))).map((i) => ({ ...i, src: "一课一练" })) : []],
    ["mm70", "期中70题", () => (D.exams.find((e) => e.id === "mm70") || { sections: [] }).sections.flatMap((s) => s.items.filter((i) => i.type === "mc"))],
    ["mc", "期末100题", () => D.mc.map((m) => ({ n: m.n, type: "mc", text: m.q, options: m.options, answer: m.a, analysis: m.x, src: "期末100" }))],
    ["subj", "期末42主观", () => D.subj.map((s) => ({ n: s.n, type: "free", text: s.q, answer: s.a, analysis: "", src: "期末42" }))],
  ];
  function vQuiz(mode) {
    mode = mode || "rand";
    const m = QMODES.find((x) => x[0] === mode) || QMODES[0];
    const pool = m[2]();
    const inner = `<h2>刷题</h2>
      <div class="tabs">${QMODES.map(([id, t]) => `<button class="tab ${m[0] === id ? "on" : ""}" data-m="${id}">${t} <span class="dim">${poolOfCount(id, m[0])}</span></button>`).join("")}</div>
      <div id="qbox"></div>`;
    const root = page("quiz", inner);
    $$(".tabs .tab", root).forEach((b) => (b.onclick = () => { location.hash = "#/quiz/" + b.dataset.m; }));
    renderQuiz(root, m[0], pool);
    return root;
  }
  function poolOfCount(id, cur) {
    const mm = QMODES.find((x) => x[0] === id);
    return mm && mm[0] === cur ? "(本组)" : mm[2]().length;
  }
  function renderQuiz(root, mode, pool) {
    const box = $("#qbox", root);
    const arr = shuffle(pool.slice());
    const per = 5;
    let pageI = 0, score = 0, answered = 0;
    const doneKey = "q:" + mode;
    function draw() {
      const chunk = arr.slice(pageI * per, (pageI + 1) * per);
      box.innerHTML = `<div class="qmeta"><span>共 ${arr.length} 题 · 每轮 ${per} 题 · 已对 <b id="qs">${score}</b></span>
        <div><button class="btn btn-s" id="qnext">下一轮</button> <button class="btn" id="qgo">完成本轮</button></div></div>`;
      const list = document.createElement("div");
      chunk.forEach((it, i) => {
        const el = itemEl(it, false);
        if (it.type === "mc") {
          $$(".opt", el).forEach((b) => (b.onclick = () => {
            $$(".opt", el).forEach((x) => x.classList.remove("pick"));
            b.classList.add("pick");
            const ok = it.answer && it.answer.includes(b.dataset.o);
            b.classList.add(ok ? "ok" : "no");
            $(".ans", el) && $(".ans", el).classList.remove("hidden");
            if (ok) score++;
            $("#qs").textContent = score;
            $$(".opt", el).forEach((x) => (x.onclick = null));
            doneQuiz(doneKey);
          }));
        }
        list.appendChild(el);
      });
      box.appendChild(list);
      $("#qnext", box).onclick = () => {
        pageI = (pageI + 1) % Math.max(1, Math.ceil(arr.length / per));
        draw();
      };
      $("#qgo", box).onclick = () => { doneQuiz(doneKey); pageI = 0; draw(); };
    }
    function doneQuiz(k) {
      const a = done.quiz[k] || 0;
      done.quiz[k] = a + 1;
      saveDone();
    }
    draw();
  }

  /* ================= EXAMS ================= */
  function vExams() {
    const inner = `<h2>模拟考 · ${D.exams.length} 套</h2>
      <p class="dim">完整卷：选择题直接点选判分，主观题可展开参考答案。</p>
      <div class="units">${D.exams.map((e) => {
        const n = e.sections.reduce((a, s) => a + s.items.length, 0);
        const od = done.mock[e.id];
        return `<a class="unit" href="#/exam/${e.id}">
          <div class="u-h"><span class="u-no">${esc(e.unit)}</span><span class="u-t">${esc(e.title)}</span>${od ? '<span class="badge good">✓ 已完成</span>' : '<span class="badge">未做</span>'}</div>
          <div class="u-s">${esc(e.note || "")} · ${n} 题</div>
        </a>`;
      }).join("")}</div>`;
    return page("exams", inner);
  }

  function vExam(id) {
    const e = D.exams.find((x) => x.id === id);
    if (!e) return page("exams", `<p>不存在</p>`);
    const total = e.sections.reduce((a, s) => a + s.items.length, 0);
    const inner = `<a class="back" href="#/exams">← 模拟考列表</a>
      <h2>${esc(e.title)}</h2>
      <p class="dim">${esc(e.unit)} · ${esc(e.note || "")} · 共 ${total} 题</p>
      <div id="ebox"></div>
      <div class="stickybar">
        <span id="escore">已作答 <b>0</b> / ${total}</span>
        <button class="btn" id="esub">交卷</button>
      </div>`;
    const root = page("exams", inner);
    const box = $("#ebox", root);
    let answeredN = 0;
    e.sections.forEach((s) => {
      const sec = document.createElement("section");
      sec.className = "ksec";
      sec.innerHTML = `<h3>${esc(s.title)}</h3>`;
      s.items.forEach((it) => {
        const el = itemEl(it, false);
        if (it.type === "mc") {
          $$(".opt", el).forEach((b) => (b.onclick = () => {
            $$(".opt", el).forEach((x) => x.classList.remove("pick"));
            b.classList.add("pick");
            const ok = it.answer && it.answer.includes(b.dataset.o);
            b.classList.add(ok ? "ok" : "no");
            const a = $(".ans", el); a && a.classList.remove("hidden");
            touch();
          }));
        } else {
          const rev = $(".reveal", el);
          if (rev) rev.onclick = () => { $(".ans", el).classList.toggle("hidden"); touch(); };
        }
        sec.appendChild(el);
      });
      box.appendChild(sec);
    });
    function touch() {
      answeredN = new Set($$(".q", box).filter((q) => $(".opt.pick", q) || (q.querySelector(".ans") && !q.querySelector(".ans").classList.contains("hidden"))).map((q) => $(".q-n", q)?.textContent)).size;
      $("#escore", root).innerHTML = `已作答 <b>${answeredN}</b> / ${total}`;
    }
    $("#esub", root).onclick = () => {
      done.mock[id] = { at: Date.now() };
      saveDone();
      alert(`完成！已作答 ${answeredN} / ${total} 题。主观题请对照参考答案自查。`);
      done.mock[id] = null;
      location.hash = "#/exams";
    };
    return root;
  }

  /* ================= MEM (Q&A packs) ================= */
  const MG = [["early", "早背晚默"], ["outline", "背诵提纲"], ["sticker", "课课贴"]];
  function vMem(g) {
    g = g || "early";
    const [label] = MG.find((x) => x[0] === g) || MG[0];
    const secs = (g === "early" ? D.early : g === "outline" ? D.outline : D.sticker) || [];
    const total = secs.reduce((a, s) => a + s.items.length, 0);
    const inner = `<h2>背诵 · ${label}</h2>
      <div class="tabs">${MG.map(([id, t]) => `<button class="tab ${g === id ? "on" : ""}" data-g="${id}">${t}</button>`).join("")}</div>
      <p class="dim">${secs.length} 组 · 共 ${total} 条 · 先自己背，再点「显示」对照</p>
      <div id="mbox"></div>`;
    const root = page("mem", inner);
    $$(".tabs .tab", root).forEach((b) => (b.onclick = () => { location.hash = "#/mem/" + b.dataset.g; }));
    const box = $("#mbox", root);
    secs.forEach((s) => {
      const sec = document.createElement("section");
      sec.className = "ksec";
      sec.innerHTML = `<h3>${esc(s.title)}</h3>`;
      s.items.forEach((it) => {
        const div = document.createElement("div");
        div.className = "qa";
        div.innerHTML = `<div class="qa-q"><span class="q-n">Q${it.n}</span> ${esc(it.q)} <button class="btn btn-s">显示</button></div>
          <div class="qa-a hidden">${esc(it.a || "（暂无答案文本）")}</div>`;
        div.querySelector(".btn").onclick = () => div.querySelector(".qa-a").classList.toggle("hidden");
        sec.appendChild(div);
      });
      box.appendChild(sec);
    });
    return root;
  }

  /* ================= TIPS / HOW ================= */
  function vTips(tab) {
    tab = tab || "easy";
    const inner = `<h2>技巧</h2>
      <div class="tabs">
        <button class="tab ${tab === "easy" ? "on" : ""}" data-t="easy">易错易混 ${D.easy29.length}</button>
        <button class="tab ${tab === "quotes" ? "on" : ""}" data-t="quotes">名言警句 ${D.quotes.length}</button>
        <button class="tab ${tab === "how" ? "on" : ""}" data-t="how">答题方法</button>
      </div>
      <div id="tbody"></div>`;
    const root = page("tips", inner);
    $$(".tabs .tab", root).forEach((b) => (b.onclick = () => {
      $$(".tabs .tab", root).forEach((x) => x.classList.remove("on"));
      b.classList.add("on"); render(b.dataset.t);
    }));
    function render(t) {
      const box = $("#tbody", root);
      if (t === "easy") {
        box.innerHTML = `<div class="fcards">${D.easy29.map((e) => `
          <div class="fcard"><div class="fcard-t">${esc(e.t || "")}</div>
          ${e.sub ? `<div class="fcard-s">${esc(e.sub)}</div>` : ""}
          ${e.fix ? `<div class="fix">✔ ${esc(e.fix)}</div>` : ""}
          ${e.tip ? `<div class="tip">⚠ ${esc(e.tip)}</div>` : ""}</div>`).join("")}</div>`;
      } else if (t === "quotes") {
        box.innerHTML = `<div class="fcards">${D.quotes.map((q) => `
          <div class="fcard"><div class="fcard-t">“${esc(q.q)}”</div>
          ${q.sub ? `<div class="fcard-s">${esc(q.sub)}</div>` : ""}
          ${q.t ? `<div class="fix">📖 ${esc(q.t)}</div>` : ""}</div>`).join("")}</div>`;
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

  /* ================= LIB ================= */
  const LIB = [
    ["assets/pdfs/map-1.pdf", "第一单元思维导图", "图片版，无文本层"],
    ["assets/pdfs/map-2.pdf", "第二单元思维导图", "图片版，无文本层"],
    ["assets/pdfs/map-3.pdf", "第三单元思维导图", "图片版，无文本层"],
    ["assets/pdfs/map-4.pdf", "第四单元思维导图", "图片版，无文本层"],
    ["assets/pdfs/answers-7a.pdf", "道法7A 答案汇编", "图片版，无文本层"],
    ["assets/pdfs/textbook.pdf", "电子教材（人教七上）", "原始 PDF，供对照课文"],
  ];
  function vLib() {
    const inner = `<h2>资源库 · 仅存 PDF 原件</h2>
      <p class="dim">原 42 份资料中，36 份已提取为网页交互（教材知识 / 速记 / 刷题 / 模拟考 / 背诵 / 技巧），仅存 6 份 PDF 原件（5 份纯图片思维导图/答案 + 电子教材）。</p>
      <div class="lib">${LIB.map(([p, t, s2]) => `
        <details class="lib-item"><summary>${t} <span class="dim">${s2}</span></summary>
        <iframe class="pdf" src="${p}"></iframe></details>`).join("")}</div>`;
    return page("lib", inner);
  }

  /* ================= router ================= */
  function render() {
    const h = location.hash.replace(/^#\/?/, "");
    const [s0, a1] = h.split("/").filter((x) => x !== undefined);
    let v;
    switch (s0) {
      case "": v = vHome(); break;
      case "u": v = vUnit(parseInt(a1) || 1); break;
      case "lesson": v = vLesson(parseInt(a1) || 2); break;
      case "flash": v = vFlash(a1); break;
      case "quiz": v = vQuiz(a1); break;
      case "exams": v = vExams(); break;
      case "exam": v = vExam(a1); break;
      case "mem": v = vMem(a1); break;
      case "tips": v = vTips(a1); break;
      case "lib": v = vLib(); break;
      default: v = vHome();
    }
    document.body.innerHTML = v.outerHTML;
    document.title = "道法期末复习 · 人教七上";
  }
  window.addEventListener("hashchange", render);
  window.addEventListener("DOMContentLoaded", () => { if (!location.hash) location.hash = "#/"; render(); });
})();
