/* 七上道法期末复习站 — SPA */
"use strict";
const D = window.DATA;

/* ---------- storage ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const S = {
  done: store.get("df7a.done", {}),        // lessonNo -> true (标记掌握)
  seen: store.get("df7a.seen", {}),        // lessonNo -> true (已学知识点)
  flash: store.get("df7a.flash", {}),      // {must:[idx], easy:[idx], quotes:[idx]}
  best: store.get("df7a.best", {}),        // {mc10: {s,t} ...}
};
function save() {
  store.set("df7a.done", S.done); store.set("df7a.seen", S.seen);
  store.set("df7a.flash", S.flash); store.set("df7a.best", S.best);
  paintTopProgress();
}

/* ---------- helpers ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtA = a => esc(a).replace(/(\n)/g, "<br>");
const UNAME = { 1: "第一单元", 2: "第二单元", 3: "第三单元", 4: "第四单元" };
const ULESSON = {};
D.units.forEach(u => u.lessons.forEach(l => ULESSON[l.no] = u.no));
const LESSON_TITLES = {};
D.units.forEach(u => u.lessons.forEach(l => LESSON_TITLES[l.no] = l.title));
function lessonOf(no) { for (const u of D.units) for (const l of u.lessons) if (l.no === no) return l; return null; }
function unitOf(no) { return no && D.units.find(u => u.lessons.some(l => l.no === no)); }
const ALL_LESSONS = D.units.flatMap(u => u.lessons.map(l => l.no));

function paintTopProgress() {
  const els = document.querySelectorAll("#topProgress .ring");
  const p = overallPct();
  els.forEach(e => { e.style.setProperty("--p", p); e.dataset.t = Math.round(p) + "%"; });
}
function overallPct() {
  const done = ALL_LESSONS.filter(n => S.done[n]).length;
  const flashTotal = D.must52.length + D.easy29.length + D.quotes.length;
  const flashKnown = (S.flash.must?.length || 0) + (S.flash.easy?.length || 0) + (S.flash.quotes?.length || 0);
  const mc = S.best.mc100 || S.best.mc50 || S.best.mc20 || S.best.mc10;
  const v = (done / 12) * 0.5 + (flashKnown / flashTotal) * 0.3 + (mc ? (mc.s / mc.t) * 100 : 0) * 0.2;
  return v;
}

/* ---------- pdf modal ---------- */
const modal = document.getElementById("pdfModal");
function openPdf(title, src, page) {
  document.getElementById("pdfModalTitle").textContent = title;
  document.getElementById("pdfFrame").src = src + (page ? "#page=" + page : "");
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}
function closePdf() { modal.hidden = true; document.getElementById("pdfFrame").src = ""; document.body.style.overflow = ""; }
document.getElementById("pdfModalClose").onclick = closePdf;
modal.addEventListener("click", e => { if (e.target === modal) closePdf(); });
addEventListener("keydown", e => { if (e.key === "Escape") closePdf(); });

/* ========================================================= home */
function viewHome() {
  const done = ALL_LESSONS.filter(n => S.done[n]).length;
  const flashTotal = D.must52.length + D.easy29.length + D.quotes.length;
  const flashKnown = (S.flash.must?.length || 0) + (S.flash.easy?.length || 0) + (S.flash.quotes?.length || 0);
  const best = S.best.mc100 || S.best.mc20 || S.best.mc10 || S.best.mc50;
  return `
  <div class="hero card">
    <h1>📖 七年级上册道德与法治 · 期末复习</h1>
    <div class="muted">核心依据：人教部编版电子教材（第2课～第13课） · 辅助：知识梳理 / 必背重点 / 易错易混 / 名言 / 专项练习 / 试卷</div>
    <div class="note">⚠️ 按要求已<b>剔除第一单元第一课《开启初中生活》</b>：教材知识、速记卡片、刷题范围均不包含该课。</div>
    <div class="stat-row">
      <div class="stat"><div class="v" style="color:var(--brand)">${done}/12</div><div class="k">课程已掌握</div></div>
      <div class="stat"><div class="v" style="color:var(--good)">${flashKnown}/${flashTotal}</div><div class="k">速记卡片已会</div></div>
      <div class="stat"><div class="v" style="color:var(--warn)">${best ? Math.round(best.s / best.t * 100) + "%" : "—"}</div><div class="k">选择题最高得分率${best ? "（" + best.t + "题）" : ""}</div></div>
      <div class="stat"><div class="v" style="color:var(--u4)">${Math.round(overallPct())}%</div><div class="k">总体复习进度</div></div>
    </div>
  </div>
  <div class="grid grid-2" id="homeUnits"></div>
  <div class="card" style="margin-top:14px">
    <h2>🗺️ 推荐复习路线</h2>
    <div class="steps">
      <div class="step"><span class="n"></span><div><b>① 教材知识</b>：按课学习第2~13课知识点（★为重点必背），可对照教材原文与思维导图。<a class="btn sm" href="#/kno">进入 →</a></div></div>
      <div class="step"><span class="n"></span><div><b>② 速记卡片</b>：必背重点 49 条、易错易混 28 条、名言警句 24 条，翻卡记忆并标记「已会」。<a class="btn sm" href="#/flash">进入 →</a></div></div>
      <div class="step"><span class="n"></span><div><b>③ 刷题</b>：期末选择题 100 题（带解析）、主观题 42 题（含参考答案），按单元过滤。<a class="btn sm" href="#/quiz">进入 →</a></div></div>
      <div class="step"><span class="n"></span><div><b>④ 方法+实战</b>：熟读答题模板，用第三次月考卷 / 期中讲义模拟实战，全部 PDF 在资料库。<a class="btn sm" href="#/tips">模板 →</a> <a class="btn sm" href="#/lib">资料库 →</a></div></div>
    </div>
  </div>`;
}
function renderHomeUnits() {
  const el = document.getElementById("homeUnits");
  el.innerHTML = D.units.map(u => `
    <div class="card unit-card u${u.no}">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="unit-title">${UNAME[u.no]} ${u.title}</span>
        <span class="badge u${u.no}">${u.lessons.filter(l => S.done[l.no]).length}/${u.lessons.length} 已掌握</span>
      </div>
      ${u.lessons.map(l => `
        <div class="lesson-row" onclick="go('#/kno/${u.no}/${l.no}')">
          <span style="color:var(--uc)">第${l.no}课</span>
          <span class="lt">${l.title}</span>
          ${S.seen[l.no] ? '<span class="muted" style="font-size:11px">已学</span>' : ""}
          <a class="btn sm ${S.done[l.no] ? "good" : ""}" href="javascript:" onclick="event.stopPropagation();toggleDone(${l.no})">${S.done[l.no] ? "✓ 已掌握" : "标掌握"}</a>
        </div>`).join("")}
    </div>`).join("");
}
function toggleDone(no) { S.done[no] = !S.done[no]; save(); router(); }

/* ========================================================= kno */
function knoSidebar(uNo) {
  return `<div class="side"><div class="card" style="padding:10px">
    ${D.units.map(u => `
      <div class="unit-block u${u.no}">
        <a class="item ${u.no === uNo && !state.knoLesson ? "active" : ""}" style="font-weight:800" href="#/kno/${u.no}">${UNAME[u.no]} ${u.title}</a>
        ${u.no === 1 ? `<a class="item removed" title="按要求剔除">第1课 开启初中生活</a>` : ""}
        ${u.lessons.map(l => `
          <a class="item ${l.no === state.knoLesson ? "active" : ""}" href="#/kno/${u.no}/${l.no}">
            第${l.no}课 ${l.title}
            ${S.done[l.no] ? '<span style="color:var(--good)">✓</span>' : ""}
          </a>`).join("")}
      </div>`).join("")}
  </div></div>`;
}

function viewKno() {
  const uNo = state.knoUnit || 1;
  const u = D.units.find(x => x.no === uNo) || D.units[0];
  if (state.knoLesson) return knoLesson(u, state.knoLesson);
  const l1 = `<div class="lesson-row disabled u1"><span style="color:var(--uc)">第1课</span><span class="lt">开启初中生活</span><span class="badge gray">已按要求剔除</span></div>`;
  return `<div class="kno-layout">
    ${knoSidebar(u.no)}
    <div class="u${u.no}">
      <div class="card">
        <div class="page-head">
          <span class="crumb">教材知识 / ${UNAME[u.no]}</span>
          <h1>${u.title}</h1>
        </div>
        <p style="white-space:pre-wrap;margin:8px 0">${esc(u.intro)}</p>
        <div class="tabs" style="margin-bottom:8px">
          <span class="tab active" onclick="openPdf('思维导图 · ${UNAME[u.no]} ${u.title}', '${u.map}')">🗺️ 单元思维导图（PDF）</span>
          <span class="tab" onclick="openPdf('电子教材', 'assets/pdfs/textbook.pdf', [8,32,66,90][${u.no - 1}])">📕 电子教材原文（单元开篇）</span>
        </div>
        <h3>单元思考与行动（教材）</h3>
        ${u.activity.map(a => `<div class="act-card"><div class="t">${esc(a.t)}</div><div class="d">${esc(a.d)}</div></div>`).join("")}
        <h3>本单元课程</h3>
        ${l1}
        ${u.lessons.map(l => `
          <div class="lesson-row" onclick="go('#/kno/${u.no}/${l.no}')">
            <span style="color:var(--uc)">第${l.no}课</span><span class="lt">${l.title}</span>
            <span class="muted" style="font-size:12px">${l.sections.length} 个知识点</span>
            ${S.done[l.no] ? '<span class="done">✓ 已掌握</span>' : ""}
          </div>`).join("")}
      </div>
    </div>
  </div>`;
}

function knoLesson(u, lNo) {
  const l = lessonOf(lNo);
  if (!l) return viewKno();
  S.seen[lNo] = true; save();
  const tab = state.knoTab || "kp";
  const sections = {};
  l.sections.forEach(s => { (sections[s.section || "核心要点"] = sections[s.section || "核心要点"] || []).push(s); });
  const kpHtml = Object.entries(sections).map(([sec, items]) => `
    <div class="section-head">▍${esc(sec)}</div>
    ${items.map(it => `
      <div class="kp ${it.key ? "key" : ""}">
        <div class="q">${it.key ? '<span class="badge key">★重点</span> ' : ""}${esc(it.q)}${it.pg ? `<span class="pg">${esc(it.pg)}</span>` : ""}</div>
        <div class="a">${fmtA(it.a)}</div>
        ${(it.tips || []).map(t => `<div class="tip">💡 ${esc(t)}</div>`).join("")}
      </div>`).join("")}`).join("");
  const [p1, p2] = l.pages;
  return `<div class="kno-layout">
    ${knoSidebar(u.no)}
    <div class="u${u.no}">
      <div class="card">
        <div class="page-head">
          <span class="crumb">教材知识 / ${UNAME[u.no]} ${u.title}</span>
          <h1>第${l.no}课 ${l.title}</h1>
          ${S.done[l.no] ? '<span class="badge" style="background:var(--good-soft);color:var(--good)">✓ 已掌握</span>' : ""}
        </div>
        <div class="muted">共 ${l.sections.length} 个考点 · 教材 P${p1}~P${p2} · <a href="javascript:" onclick="toggleDone(${l.no})">${S.done[l.no] ? "取消" : "标记"}「已掌握」</a></div>
        <div class="tabs">
          <span class="tab ${tab === "kp" ? "active" : ""}" onclick="setKnoTab(${u.no},${l.no},'kp')">📚 知识点梳理</span>
          <span class="tab ${tab === "map" ? "active" : ""}" onclick="setKnoTab(${u.no},${l.no},'map')">🗺️ 单元思维导图</span>
          <span class="tab ${tab === "drill" ? "active" : ""}" onclick="setKnoTab(${u.no},${l.no},'drill')">✏️ 一课一练</span>
          <span class="tab ${tab === "tex" ? "active" : ""}" onclick="setKnoTab(${u.no},${l.no},'tex')">📕 教材原文（P${p1}）</span>
        </div>
        ${tab === "kp" ? kpHtml : `
          ${tab === "map" ? `<iframe class="pdf-frame" src="${u.map}" title="思维导图"></iframe>` :
           tab === "drill" ? `<iframe class="pdf-frame" src="${l.drill}" title="一课一练"></iframe>` :
           `<iframe class="pdf-frame" src="assets/pdfs/textbook.pdf#page=${p1}" title="教材原文"></iframe>`}
          <div class="muted" style="margin-top:8px">提示：PDF 内可用浏览器工具栏的页码框跳转；${tab === "tex" ? `本课文献页码 P${p1}~P${p2}。` : "查看完整 PDF 可点击右上方资料库。"}</div>`}
      </div>
    </div>
  </div>`;
}
function setKnoTab(u, l, tab) { state.knoUnit = u; state.knoLesson = l; state.knoTab = tab; render(); }

/* ========================================================= flash */
const FLASH_DECKS = {
  must: { name: "必背重点", total: D.must52.length, get: i => { const it = D.must52[i]; return { tag: `第${it.lesson}课 · ${LESSON_TITLES[it.lesson]}`, front: it.q, back: it.a }; } },
  easy: { name: "易错易混", total: D.easy29.length, get: i => { const it = D.easy29[i]; return { tag: `第${it.lesson}课 · ${LESSON_TITLES[it.lesson]}`, front: it.stmt, back: `${it.verdict === "√" ? "✔ 正确" : "✘ 错误"}\n\n解析：${it.exp}` }; } },
  quotes: { name: "名言警句", total: D.quotes.length, get: i => { const it = D.quotes[i]; return { tag: `第${it.lesson}课 · ${LESSON_TITLES[it.lesson]}`, front: "「" + it.q + "」", back: "蕴含道理：" + it.a }; } },
};
function flashList() { // ordered, known skipped when cycled off
  const d = state.flashDeck || "must";
  const known = new Set(S.flash[d] || []);
  let idxs = [...Array(FLASH_DECKS[d].total).keys()].filter(i => !known.has(i));
  if (!idxs.length) idxs = [...Array(FLASH_DECKS[d].total).keys()];
  if (state.flashShuffle) idxs.sort(() => Math.random() - 0.5);
  return idxs;
}
function viewFlash() {
  const d = state.flashDeck || "must";
  const deck = FLASH_DECKS[d];
  const known = S.flash[d] || [];
  const list = state._flashList || (state._flashList = flashList());
  let pos = list.indexOf(state._flashIdx ?? 0);
  if (pos < 0) pos = 0;
  const i = list[pos] ?? 0;
  const c = deck.get(i);
  const flipped = !!state._flashFlip;
  return `
  <div class="fc-wrap">
    <div class="chips" style="margin-top:0">
      ${Object.entries(FLASH_DECKS).map(([k, dd]) =>
        `<span class="chip ${k === d ? "active" : ""}" onclick="switchDeck('${k}')">${dd.name} ${((S.flash[k] || []).length)}/${dd.total}</span>`).join("")}
    </div>
    <div class="fc-prog">
      <span>${deck.name} · 第 ${pos + 1} / ${list.length} 张（未会）</span>
      <span>已会 ${known.length}/${deck.total} · <a href="javascript:" onclick="reshuffle()">🔀 重新洗牌</a></span>
    </div>
    <div class="fc ${flipped ? "flipped" : ""}" onclick="flipCard()">
      <div class="fc-inner">
        <div class="fc-face"><div class="tag">${esc(c.tag)} · 点击翻面</div><div class="txt">${esc(c.front)}</div></div>
        <div class="fc-face fc-back"><div class="tag" style="color:var(--good)">${esc(c.tag)}</div><div class="txt">${esc(c.back)}</div></div>
      </div>
    </div>
    <div class="fc-ctrl">
      <button class="btn" onclick="flipCard()">🔄 ${flipped ? "翻回问题" : "显示答案"}</button>
      <button class="btn bad" onclick="cardResult(false)">😵 不会</button>
      <button class="btn good" onclick="cardResult(true)">😎 已会</button>
    </div>
    <div class="muted" style="text-align:center;margin-top:10px">「已会」的卡片会在下一轮自动移除；全部都会后自动进入完整循环。</div>
  </div>`;
}
function switchDeck(k) { state.flashDeck = k; state._flashList = flashList(); state._flashIdx = null; state._flashFlip = false; render(); }
function flipCard() { state._flashFlip = !state._flashFlip; render(); }
function cardResult(known) {
  const d = state.flashDeck || "must";
  const list = state._flashList || flashList();
  const i = list[Math.max(0, list.indexOf(state._flashIdx ?? 0))];
  if (known) {
    if (!S.flash[d]) S.flash[d] = [];
    if (!S.flash[d].includes(i)) S.flash[d].push(i);
  } else {
    S.flash[d] = (S.flash[d] || []).filter(x => x !== i);
  }
  save();
  state._flashList = flashList();
  state._flashIdx = state._flashList[0] ?? null;
  state._flashFlip = false;
  render();
}
function reshuffle() { state._flashShuffle = true; state._flashList = flashList(); state._flashIdx = state._flashList[0] ?? null; state._flashFlip = false; render(); }

/* ========================================================= quiz */
let quizRun = null; // {qs, i, score, wrong:[], picked, tag}
function restartMc() { const n = quizRun ? quizRun.qs.length : (state.mcCount || 10); startMc(n, state.mcShuffle !== false, state.mcInc1, state.mcUnit || 0); }
function viewQuiz() {
  if (state.quizSub === "mc" && quizRun) return quizMcRun();
  const sub = state.quizSub || "mc";
  if (state.quizSub === "subj") return quizSubj();
  if (state.quizSub === "papers") return quizPapers();
  // MC setup
  const c = state.mcCount || 10, sh = state.mcShuffle !== false, inc1 = !!state.mcInc1, uf = state.mcUnit || 0;
  const pool = D.mc.filter(m => (!uf || m.unit === uf) && (inc1 || m.lesson !== 1));
  return `
  <div class="card">
    <div class="page-head"><span class="crumb">刷题</span><h1>期末选择题 · 100 题（带解析）</h1></div>
    <div class="muted">来自《七上道法【选择题】期末专练100题》。每题作答后立即判分并显示解析；默认剔除第1课相关题。</div>
    <div class="chips">
      <span class="muted" style="align-self:center">题量：</span>
      ${[10, 20, 50, 100].map(n => `<span class="chip ${n === c ? "active" : ""}" onclick="mcCfg('count',${n})">${n} 题</span>`).join("")}
    </div>
    <div class="chips">
      <span class="muted" style="align-self:center">单元：</span>
      <span class="chip ${uf === 0 ? "active" : ""}" onclick="mcCfg('unit',0)">全部</span>
      ${[1, 2, 3, 4].map(n => `<span class="chip ${uf === n ? "active" : ""}" onclick="mcCfg('unit',${n})">${UNAME[n]}</span>`).join("")}
    </div>
    <div class="chips">
      <span class="muted" style="align-self:center">范围：</span>
      <span class="chip ${!inc1 ? "active" : ""}" onclick="mcCfg('inc1',0)">剔除第1课（推荐）</span>
      <span class="chip ${inc1 ? "active" : ""}" onclick="mcCfg('inc1',1)">含第1课</span>
      <span class="chip ${sh ? "active" : ""}" onclick="mcCfg('shuffle',${sh ? 0 : 1})">🔀 乱序</span>
    </div>
    <div style="margin-top:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <button class="btn primary" onclick="startMc(${c},${sh ? 1 : 0},${inc1 ? 1 : 0},${uf})">▶ 开始刷题（${Math.min(c, pool.length)} 题）</button>
      <a class="btn" href="javascript:" onclick="openPdf('选择题期末专练100题（原卷PDF）','assets/pdfs/mc-final.pdf')">查看原卷 PDF</a>
      <span class="muted">最高得分：${S.best.mc100 ? Math.round(S.best.mc100.s / S.best.mc100.t * 100) + "%" : "暂无记录"}</span>
    </div>
  </div>`;
}
function mcCfg(k, v) { if (k === "count") state.mcCount = v; if (k === "unit") state.mcUnit = v; if (k === "inc1") state.mcInc1 = !!v; if (k === "shuffle") state.mcShuffle = !!v; render(); }
function startMc(count, shuffle, inc1, unit) {
  let pool = D.mc.filter(m => (!unit || m.unit === unit) && (inc1 || m.lesson !== 1));
  if (shuffle) pool = [...pool].sort(() => Math.random() - 0.5);
  quizRun = { qs: pool.slice(0, count), i: 0, score: 0, wrong: [], picked: null, tag: `${count}题${unit ? "/" + UNAME[unit] : ""}${shuffle ? "/乱序" : ""}` };
  state.quizSub = "mc";
  render();
}
function quizMcRun() {
  const r = quizRun;
  if (r.i >= r.qs.length) return quizMcEnd();
  const q = r.qs[r.i];
  const ch = ["A", "B", "C", "D"];
  const answered = r.picked != null;
  return `
  <div class="card">
    <div class="page-head"><span class="crumb">刷题 / 选择题</span><h1>${r.tag}</h1>
      <span class="badge gray">第 ${r.i + 1} / ${r.qs.length} 题</span>
      ${q.lesson ? `<span class="badge u${q.unit}">第${q.lesson}课 ${LESSON_TITLES[q.lesson]}</span>` : `<span class="badge gray">综合</span>`}
    </div>
    <div class="qbox">
      <div style="font-size:15px">${esc(q.text)}</div>
      <div style="margin-top:10px">
        ${q.options.map((o, j) => {
          let cls = "choice";
          if (answered) {
            if (ch[j] === q.answer) cls += " right";
            else if (r.picked === j) cls += " wrong";
          } else if (r.picked === j) cls += " picked";
          return `<button class="${cls}" ${answered ? "disabled" : ""}
            onclick="pickMc(${j})">${ch[j]}. ${esc(o)}</button>`;
        }).join("")}
      </div>
      ${answered ? `
        <div class="analysis">
          ${r.picked === q.answer.charCodeAt(0) - 65 ? "✅ 回答正确！" : `❌ 正确答案是 ${q.answer}`}
          ${q.analysis ? "<br>" + esc(q.analysis) : ""}
        </div>
        <div style="margin-top:12px"><button class="btn primary" onclick="nextMc()">${r.i + 1 === r.qs.length ? "查看成绩 →" : "下一题 →"}</button></div>`
        : `<div class="muted" style="margin-top:10px">点击选项作答</div>`}
    </div>
  </div>`;
}
function pickMc(j) { if (quizRun.picked != null) return; quizRun.picked = j; render(); }
function nextMc() {
  const r = quizRun, q = r.qs[r.i];
  if (r.picked === q.answer.charCodeAt(0) - 65) r.score++;
  else r.wrong.push(q);
  r.i++; r.picked = null; render();
}
function quizMcEnd() {
  const r = quizRun;
  const pct = Math.round(r.score / r.qs.length * 100);
  const key = "mc" + r.qs.length;
  const prev = S.best[key];
  const newBest = !prev || pct > Math.round(prev.s / prev.t * 100);
  if (newBest) S.best[key] = { s: r.score, t: r.qs.length };
  save();
  return `
  <div class="card" style="text-align:center">
    <div class="page-head" style="justify-content:center"><span class="crumb">刷题 / 选择题</span></div>
    <h1>🎉 完成 ${r.tag}</h1>
    <div class="result-num" style="color:${pct >= 80 ? "var(--good)" : pct >= 60 ? "var(--warn)" : "var(--bad)"}">${pct}%</div>
    <div class="muted">答对 ${r.score} / ${r.qs.length} 题 ${newBest ? "· 🏆 新纪录" : ""}</div>
    <div style="margin:14px 0;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
      <button class="btn primary" onclick="restartMc()">↻ 再练一轮</button>
      <button class="btn" onclick="backMcSetup()">← 返回设置</button>
      ${r.wrong.length ? `<button class="btn" onclick="showWrong()">查看错题（${r.wrong.length}）</button>` : ""}
    </div>
    ${r.wrong.length ? `<div id="wrongList">${r.wrong.map(w => `
      <details class="sq" style="text-align:left"><summary><span class="badge u${w.unit || "gray"}">${w.lesson ? "第" + w.lesson + "课" : "综合"}</span> ${esc(w.text.slice(0, 46))}…</summary>
      <div class="body">${esc(w.text)}<br>${w.options.map((o, j) => ["A", "B", "C", "D"][j] + ". " + o).join("<br>")}</div>
      <div class="ans">答案：${w.answer}${w.analysis ? "<br>" + esc(w.analysis) : ""}</div></details>`).join("")}</div>` : ""}
  </div>`;
}
function showWrong() { const el = document.getElementById("wrongList"); if (el) { el.querySelectorAll("details").forEach(d => d.open = true); el.scrollIntoView({ behavior: "smooth" }); } }

function quizSubj() {
  const uf = state.subjUnit || 0;
  const list = D.subj.filter(s => !uf || s.unit === uf);
  return `
  <div class="card">
    <div class="page-head"><span class="crumb">刷题</span><h1>期末主观题 · 42 题（含参考答案）</h1></div>
    <div class="muted">来自《七上道法【主观题】期末专练42题》。先自己写出要点，再点开对照答案。</div>
    <div class="chips">
      <span class="chip ${uf === 0 ? "active" : ""}" onclick="subjUnit(0)">全部（${D.subj.length}）</span>
      ${[1, 2, 3, 4].map(n => { const c = D.subj.filter(s => s.unit === n).length; return c ? `<span class="chip ${uf === n ? "active" : ""}" onclick="subjUnit(${n})">${UNAME[n]}（${c}）</span>` : ""; }).join("")}
      <span class="chip" onclick="openPdf('主观题期末专练42题（原卷PDF）','assets/pdfs/subj-final.pdf')">📄 原卷 PDF</span>
    </div>
    ${list.map(s => `
      <details class="sq" ${state._subjOpen === s.n ? "open" : ""}>
        <summary style="cursor:pointer">
          <span class="badge u${s.unit || "gray"}">${s.lesson ? "第" + s.lesson + "课" : "综合"}</span>
          <span style="flex:1">Q${s.n} ${esc(s.q.replace(/\n/g, " ").slice(0, 64))}…</span>
        </summary>
        <div class="body">${fmtA(s.q)}</div>
        <div class="ans">📝 参考答案：${fmtA(s.a)}</div>
      </details>`).join("")}
  </div>`;
}
function subjUnit(n) { state.subjUnit = n; render(); }
function setQuizSub(sub) { if (sub !== "mc") quizRun = null; state.quizSub = sub; render(); }
function backMcSetup() { state.quizSub = "mc"; quizRun = null; render(); }

function quizPapers() {
  const papers = [
    { t: "第三次月考卷（考试版）", d: "测试范围：第1~3单元，重点第3单元（上海专用）", f: "monthly3-exam.pdf" },
    { t: "第三次月考卷（全解全析）", d: "含完整答案与解析，先考试版再做此卷", f: "monthly3-sol.pdf" },
    { t: "期中复习讲义 · 专题01 少年有梦", d: "五四学制 · 原卷", f: "midterm-1.pdf" },
    { t: "期中复习讲义 · 专题01（解析版）", d: "五四学制 · 含解析", f: "midterm-1-sol.pdf" },
    { t: "期中复习讲义 · 专题02 成长的时空", d: "五四学制 · 原卷", f: "midterm-2.pdf" },
    { t: "期中复习讲义 · 专题02（解析版）", d: "五四学制 · 含解析", f: "midterm-2-sol.pdf" },
  ];
  return `
  <div class="card">
    <div class="page-head"><span class="crumb">刷题</span><h1>模拟试卷（PDF）</h1></div>
    <div class="muted">先合上书本独立作答，再对解析。月考卷覆盖第1~3单元（含第3单元重点），适合考前一轮全真模拟。</div>
    <div class="grid grid-2" style="margin-top:10px">
      ${papers.map(p => `<div class="lib-item" onclick="openPdf('${esc(p.t)}','assets/pdfs/${p.f}')"><span class="ic">PDF</span><div><div class="tt">${esc(p.t)}</div><div class="mm">${esc(p.d)}</div></div><span class="muted">打开 →</span></div>`).join("")}
    </div>
  </div>`;
}

/* ========================================================= tips */
const TIPS = {
  mc: {
    title: "一、选择题解题方法",
    blocks: [
      { h: "一个原则", b: "先审题干，后审题肢，肢干相连，以干求肢。" },
      { h: "四个审查", b: "①审查设问：正向还是逆向选择；②审查题干：抓关键词、限制词；③审查题肢：逐一分析比较；④审查题干与题肢是否相符。" },
      { h: "四个不选", b: "①与教材内容不符的不选；②片面化、绝对化的不选；③与事实不符的不选；④观点正确但与题干无关的不选。" },
      { h: "五个排除", b: "①排除观点本身错误的；②排除观点正确但与题干无关的；③排除正确且相关但不符合题干规定性的；④排除与题干变相重复的；⑤排除因果颠倒的。" },
      { h: "时间管理", b: "认真审题（审题目、审题干、审题肢），把基础知识和易混点掌握到位；单选题基本控制在 30 秒内。" },
    ],
  },
  subj: {
    title: "二、主观题解题流程",
    blocks: [
      { h: "基本流程", b: "读题 → 审题（审设问、审主体、审材料）→ 联想（教材知识、时政知识）→ 撰写提纲 → 答案要点（教材语言+材料语言+时政语言）" },
      { h: "审题“六部曲”", b: "看（看设问范围与角度）→ 抓（抓材料关键词，首尾法/频率法）→ 领（领悟命题意图）→ 联（联系教材术语与时政术语）→ 列（列出答题纲要）→ 思（反思完整性，看分作答）" },
      { h: "答案“六个化”", b: "解题程序化 · 答案要点化（序号排列）· 表述术语化 · 结构逻辑化 · 编写完整化 · 书写整洁化" },
    ],
  },
  types: {
    title: "三、常见题型模板",
    blocks: [
      { h: "“是什么”型", b: "熟悉课本知识点，按题目要求直接作答（含义+表现+特点）。" },
      { h: "“认识 / 启示”型", b: "按“示—理—启”（是什么—为什么—怎么办）：读懂材料中心意思 → 找依据、重要性、必要性、危害 → 提出主体对应的措施（政府/社会/学校/公民/青少年）。" },
      { h: "“评析 / 辨析”型", b: "三步走：①辨别正误（给行为/观点定性）；②分析说明（道德角度+法律角度+心理品质，有理有据）；③总结评价（亮明观点：说明意义或揭露危害）。" },
      { h: "“漫画”型", b: "三步走：①析漫画点本意（看标题→看文字→看画面夸张处）；②连教材觅“结合”（多角联系教材找结合点）；③组答案亮观点（观点+材料结合）。" },
      { h: "“图表”型", b: "三个“三”：三读（读图表、读注文、读设问）；三比（纵向比趋势、横向比差异、表间比联系）；三到（数字→术语、现象→本质、理论→实践）。" },
      { h: "“体现”型", b: "先答材料讲什么问题，再答“通过什么反映了什么”（现象+本质）。定点（确定考点）→ 联系（材料对知识点）→ 梳理作答（先写教材知识点，再用材料关键词印证）。" },
      { h: "“为什么”型", b: "答依据、意义（重要性）、影响、必要性，有时答危害；按由近及远、由小到大、由直接到间接的顺序展开。" },
      { h: "“怎么办 / 建议”型", b: "明确主体（谁）→ 确定角度（思想/行动、国家/社会/公民/青少年）→ 具体可行。常用：理想+品德+心理品质+学习+方法。" },
      { h: "“意义 / 作用”型", b: "从不同层面（个人/家庭/学校/社会/国家）套“有利于… / 促进… / 推动… / 是…的需要”。" },
    ],
  },
  quick: {
    title: "四、高频追问速记",
    blocks: [
      { h: "材料分析题四步", b: "①用课本知识分析说明观点（原因）→ ②结合材料分析 → ③回归提问得出结论 → ④表态（青少年的做法）。" },
      { h: "人物类题公式", b: "给人物定性 + 涉及的课本原理 + 联系材料证明 + 表态怎么办。" },
      { h: "实践题套路", b: "班会：主题、目的、标语、步骤、发言提纲；调查组：目的、内容、方法、对象、建议；宣传组：板报栏目+解说词；策划组：征文/演讲/知识竞赛/图片展。" },
    ],
  },
};
function viewTips() {
  return Object.values(TIPS).map((sec, i) => `
    <div class="card ${i > 0 ? "mt" : ""}">
      <h2>${esc(sec.title)}</h2>
      ${sec.blocks.map(b => `<div class="template-block"><h3>▍${esc(b.h)}</h3><div class="tline">${esc(b.b)}</div></div>`).join("")}
      <div class="muted" style="margin-top:8px">完整版：<a href="javascript:" onclick="openPdf('解题思路和答题模板','assets/pdfs/how-solve.pdf')">《解题思路和答题模板》</a> · <a href="javascript:" onclick="openPdf('主观题万能答题模版','assets/pdfs/how-template.pdf')">《主观题万能答题模版》</a></div>
    </div>`).join("");
}

/* ========================================================= lib */
const LIB = {
  "电子教材与答案": [
    { t: "人教道法七年级上册电子教材", d: "114页 · 全册原文（第1课已按要求剔除复习）", f: "textbook.pdf" },
    { t: "道法7A答案（新教材）", d: "教材课后习题答案", f: "answers-7a.pdf" },
  ],
  "知识梳理（速记卡片同源）": [
    { t: "知识点梳理（详）", d: "13课全考点 · 含页码与易错提示", f: "know-detail.pdf" },
    { t: "52个必背重点", d: "★标记重点", f: "know-52.pdf" },
    { t: "29个易错易混知识点", d: "√× 判断 + 解析", f: "know-29.pdf" },
    { t: "教材名言蕴含的道理", d: "28条名言 → 对应考点", f: "know-quotes.pdf" },
    { t: "知识点背诵提纲", d: "精简背诵版", f: "know-outline.pdf" },
    { t: "早背晚默", d: "晨读晚默清单", f: "know-early.pdf" },
    { t: "课课贴", d: "需自行裁剪，贴桌角随时看", f: "know-stickers.pdf" },
  ],
  "思维导图": [
    { t: "第1单元 少年有梦", d: "", f: "map-1.pdf" },
    { t: "第2单元 成长的时空", d: "", f: "map-2.pdf" },
    { t: "第3单元 珍爱我们的生命", d: "", f: "map-3.pdf" },
    { t: "第4单元 追求美好人生", d: "", f: "map-4.pdf" },
  ],
  "一课一练（第2~13课）": [
    ...ALL_LESSONS.map(no => ({ t: `第${no}课 ${LESSON_TITLES[no]}`, d: "分层练习", f: `drill-${no}.pdf` })),
  ],
  "专项练习": [
    { t: "选择题 · 期末专练100题", d: "本站「刷题」已收录为交互题", f: "mc-final.pdf" },
    { t: "主观题 · 期末专练42题", d: "本站「刷题」已收录为交互题", f: "subj-final.pdf" },
    { t: "选择题 · 期中专练70题", d: "", f: "mc-mid.pdf" },
    { t: "主观题 · 专练36题", d: "", f: "subj-mid.pdf" },
    { t: "简答题 · 期中专项23题", d: "", f: "short-mid.pdf" },
    { t: "【少年有梦】专题练习（第1单元）", d: "", f: "topic-young.pdf" },
    { t: "【成长时空】专题练习（第2单元）", d: "", f: "topic-growth.pdf" },
    { t: "【珍爱我们的生命】专题练习（第3单元）", d: "", f: "topic-life.pdf" },
    { t: "【追求美好人生】专题练习（第4单元）", d: "", f: "topic-value.pdf" },
  ],
  "试卷": [
    { t: "第三次月考卷（考试版）", d: "第1~3单元，重点第3单元 · 上海专用", f: "monthly3-exam.pdf" },
    { t: "第三次月考卷（全解全析）", d: "上海专用", f: "monthly3-sol.pdf" },
    { t: "期中复习讲义 · 专题01 少年有梦", d: "五四学制 · 原卷", f: "midterm-1.pdf" },
    { t: "期中复习讲义 · 专题01（解析版）", d: "五四学制", f: "midterm-1-sol.pdf" },
    { t: "期中复习讲义 · 专题02 成长的时空", d: "五四学制 · 原卷", f: "midterm-2.pdf" },
    { t: "期中复习讲义 · 专题02（解析版）", d: "五四学制", f: "midterm-2-sol.pdf" },
  ],
  "答题方法": [
    { t: "解题思路和答题模板", d: "本站「答题模板」已收录要点", f: "how-solve.pdf" },
    { t: "主观题万能答题模版", d: "题型全覆盖", f: "how-template.pdf" },
  ],
};
function viewLib() {
  return `<div class="card" style="margin-bottom:6px">
    <div class="page-head"><span class="crumb">资料库</span><h1>全部辅助资料（${Object.values(LIB).flat().length} 份 PDF）</h1></div>
    <div class="muted">点击任意条目在线查看（浏览器 PDF 预览）。</div>
  </div>
  ${Object.entries(LIB).map(([cat, items]) => `
    <div class="lib-cat">${esc(cat)}</div>
    <div class="grid grid-2">
      ${items.map(p => `<div class="lib-item" onclick="openPdf('${esc(p.t)}','assets/pdfs/${p.f}')"><span class="ic">PDF</span><div class="tt">${esc(p.t)}${p.d ? `<div class="mm">${esc(p.d)}</div>` : ""}</div><span class="muted">打开 →</span></div>`).join("")}
    </div>`).join("")}`;
}

/* ========================================================= router */
const state = { knoUnit: 1, knoLesson: null, knoTab: "kp", flashDeck: "must", quizSub: "mc", subjUnit: 0, _flashList: null, _flashIdx: null, _flashFlip: false };
Object.assign(window, { state });
function go(h) { location.hash = h.slice(1); }
function parseRoute() {
  const h = location.hash.replace(/^#\/?/, "") || "home";
  const parts = h.split("/");
  state.view = parts[0] || "home";
  state.knoUnit = parts[1] ? +parts[1] || 1 : 1;
  state.knoLesson = parts[2] ? +parts[2] || null : null;
  if (state.knoLesson && !lessonOf(state.knoLesson)) { state.knoLesson = null; state.knoTab = "kp"; }
  state.quizSub = parts[1] === "mc" ? "mc" : parts[1] === "subj" ? "subj" : parts[1] === "papers" ? "papers" : state.quizSub;
  if (parts[0] === "flash") {
    const d = parts[1] && FLASH_DECKS[parts[1]] ? parts[1] : "must";
    if (d !== state.flashDeck) { state.flashDeck = d; state._flashList = flashList(); state._flashIdx = null; state._flashFlip = false; }
  } else state._flashList = null;
  if (parts[0] !== "quiz") quizRun = parts[1] === undefined ? quizRun : null;
  if (parts[0] === "quiz" && parts[1] === "mc" && !quizRun) { /* setup */ }
}
function render() {
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("active", a.dataset.view === state.view));
  const app = document.getElementById("app");
  switch (state.view) {
    case "kno": app.innerHTML = viewKno(); break;
    case "flash": app.innerHTML = `<div class="card" style="padding:14px 18px 18px"><div class="page-head"><span class="crumb">速记卡片</span><h1>翻卡记忆 · 会了的自动进入下一轮</h1></div>${viewFlash()}</div>`; break;
    case "quiz":
      app.innerHTML = `<div class="chips" style="margin:0 0 12px">
        <span class="chip ${state.quizSub === "mc" ? "active" : ""}" onclick="setQuizSub('mc')">选择题 100</span>
        <span class="chip ${state.quizSub === "subj" ? "active" : ""}" onclick="setQuizSub('subj')">主观题 42</span>
        <span class="chip ${state.quizSub === "papers" ? "active" : ""}" onclick="setQuizSub('papers')">模拟试卷</span></div>`
        + (state.quizSub === "mc" ? viewQuiz() : state.quizSub === "subj" ? quizSubj() : quizPapers());
      break;
    case "tips": app.innerHTML = viewTips(); break;
    case "lib": app.innerHTML = viewLib(); break;
    default:
      app.innerHTML = viewHome();
      renderHomeUnits();
  }
  paintTopProgress();
}
function router() { parseRoute(); render(); }
addEventListener("hashchange", router);
// expose for inline handlers
Object.assign(window, { go, toggleDone, setKnoTab, switchDeck, flipCard, cardResult, reshuffle, mcCfg, startMc, pickMc, nextMc, subjUnit, setQuizSub, backMcSetup, restartMc, showWrong, openPdf });
// init top progress ring
document.getElementById("topProgress").innerHTML = `<div class="ring" data-t="0%"></div><span style="display:none"></span>`;
state._flashList = null;
router();
paintTopProgress();
