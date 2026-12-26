/* 复习台：倒计时 / 今日 3 卡 / 掌握度 / 诊断 */
(function () {
  "use strict";
  const P = window.POL;
  const esc = P.esc;

  const DAY = 86400000;
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const daysLeft = () => {
    const d = P.state.plan.examDate;
    if (!d) return null;
    return Math.ceil((new Date(d + "T00:00:00") - new Date(todayStr() + "T00:00:00")) / DAY);
  };

  function stage(days) {
    if (days === null) return { name: "未设考试日期", main: null };
    if (days < 0) return { name: "已考完", main: null };
    if (days >= 11) return { name: "一轮梳理期", main: "book" };
    if (days >= 8) return { name: "专题突破期", main: "traps" };
    if (days >= 5) return { name: "套卷实战期", main: "set" };
    if (days >= 2) return { name: "套卷实战期", main: "set" };
    return { name: "考前收敛期", main: "wrong" };
  }

  function mainTask(days) {
    const st = stage(days);
    if (st.main === "book") {
      const B = P.book;
      let worst = null, low = 101;
      B.units.forEach((u) => { const p = P.unitPct(u); if (p < low) { low = p; worst = u; } });
      if (!worst) return { t: "先看教材目录", s: "本册暂无单元数据", h: "#/book", why: "" };
      return {
        t: `第${P.UNITS[worst.no - 1]}单元 · 逐课过一遍`, s: `掌握度最低的单元（${low}%）· 考点 → 一课一练`,
        h: `#/book/u/${worst.no}`, why: "倒计时还够，先把每个单元的定位反射打牢",
      };
    }
    if (st.main === "traps") {
      return { t: "易错易混 8 条 + 主观 3 题", s: "先纠判断，再练主观题要点", h: "#/exam/tpl/traps", why: "考前一周，纠错比刷新题划算" };
    }
    if (st.main === "set") {
      const s = P.book.sets.find((x) => !P.state.mock[x.id]) || P.book.sets[0];
      if (!s) return { t: "做一套限时模考", s: "本册暂无套卷", h: "#/exam", why: "" };
      return { t: `限时模考 · ${s.title}`, s: "进卷即计时，交卷看得分率", h: `#/exam/set/${s.id}`, why: "只剩一周，要练的是考场节奏" };
    }
    if (st.main === "wrong") {
      return { t: "错题本全量回收", s: "连对 2 次才算消错", h: "#/exam/wrong", why: "考前一两天，只碰错题和模板" };
    }
    return { t: "先设考试日期", s: "设好后系统按天数派任务", h: "", why: "" };
  }

  /* 册切换器：只有一册时不显示 */
  function bookSwitcher() {
    const metas = P.booksMeta();
    if (metas.length < 2) return "";
    return `<div class="booksw">${metas.map((m) =>
      `<button class="chip${m.id === P.meta.id ? " on" : ""}" data-book="${m.id}">${esc(m.title)}</button>`).join("")}</div>`;
  }

  P.views.home = function () {
    const days = daysLeft();
    const st = stage(days);
    const today = todayStr();
    const doneToday = (P.state.plan.done && P.state.plan.done.day === today) ? P.state.plan.done.cards.slice() : [];
    const wrongN = P.wrongIds().length;
    const main = mainTask(days);
    const cards = [
      { k: "warm", t: "热身 · 情境→考点 5 题", s: "限时 60 秒，练看到材料就反应出考哪课", h: "#/drill/locate", why: "每天先热手感" },
      { k: "main", t: "主线 · " + main.t, s: main.s, h: main.h, why: main.why },
      { k: "fix", t: `收敛 · 错题回收 ${Math.min(wrongN, 3)} 题`, s: wrongN ? "最久没碰的错题优先" : "暂无待回收错题", h: "#/exam/wrong", why: "错题不回收等于没做" },
    ];

    const B = P.book;
    const weak = Object.entries(P.state.wrong).reduce((m, [qid, w]) => {
      if (w.streak >= 2) return m;
      const q = P.q(qid);
      const k = q ? (P.ABILITY[q.ability] || "未标注") : "要点";
      m[k] = (m[k] || 0) + 1;
      return m;
    }, {});
    const weakTop = Object.entries(weak).sort((a, b) => b[1] - a[1])[0];
    const diag = wrongN
      ? `待回收错题 ${wrongN} 题${weakTop ? `，最集中在 <b>${weakTop[0]}</b>（${weakTop[1]} 题）` : ""}`
      : (P.state.legacy ? `已从旧版迁移进度（卡片 ${P.state.legacy.flash} · 练习 ${P.state.legacy.quiz} 次 · 模考 ${P.state.legacy.mock} 套），错题明细旧版没有，从今天开始记` : "还没有错题记录——先做一张卷或刷 5 题");

    const root = P.page("", `<header class="hero">
        <div><h1>道法 · ${esc(P.meta.title)}</h1>
        <p class="sub">${P.meta.mode === "open" ? "开卷考" : "闭卷考"} · 练「定位 → 翻书 → 套模板」三件套</p></div>
        <button class="btn-s" id="resetBtn">重置进度</button></header>
      ${bookSwitcher()}

      <div class="countdown">
        ${days === null
        ? `<div class="cd-set"><span>设一下考试日期，我按天数给你派任务：</span>
             <input type="date" id="edate" value="${new Date(Date.now() + 14 * DAY).toISOString().slice(0, 10)}"><button class="btn" id="esave">保存</button></div>`
        : `<div class="cd-big">距期末考 <b>${days}</b> 天</div><div class="cd-stage">${st.name}${days >= 0 ? "" : " · 可以改日期"}</div>
             <button class="btn-s" id="edateBtn">改日期</button>`}
      </div>

      <div class="cards">${cards.map((c) => `<div class="task ${doneToday.includes(c.k) ? "done" : ""}" data-k="${c.k}">
        <div class="task-h"><span class="task-t">${esc(c.t)}</span>
          <button class="btn-s tick">${doneToday.includes(c.k) ? "✓ 已完成" : "打勾"}</button></div>
        <div class="task-s">${esc(c.s)}</div>
        ${c.why ? `<div class="task-w dim">为什么今天做这个：${esc(c.why)}</div>` : ""}
        ${c.h ? `<a class="btn" href="${c.h}">开始 →</a>` : ""}
      </div>`).join("")}</div>

      <div class="tipbox">💡 ${diag}</div>

      <h3>四单元掌握度</h3>
      <div class="units">${B.units.map((u) => `<a class="unit" href="#/book/u/${u.no}">
        <div class="u-h"><span class="u-no">第${P.UNITS[u.no - 1]}单元</span><span class="u-t">${esc(u.title)}</span>
        <span class="u-c">${P.unitPct(u)}%</span></div>
        <div class="u-m">${P.bar(P.unitPct(u))}</div></a>`).join("")}</div>
      <p class="dim">掌握度 = 情境定位 50% + 页码定位 30% + 要点自评 20%；没练过的课按 0 计入，所以只有真练了才会涨。</p>`);

    /* 事件绑定 */
    P.$$(".booksw .chip", root).forEach((b) => {
      b.onclick = () => {
        if (b.dataset.book === P.meta.id) return;
        b.textContent = "加载中…";
        P.switchBook(b.dataset.book);
      };
    });
    P.$$(".task", root).forEach((card) => {
      const btn = P.$(".tick", card);
      btn.onclick = (ev) => {
        ev.preventDefault();
        const k = card.dataset.k;
        let cardsArr = (P.state.plan.done && P.state.plan.done.day === today) ? P.state.plan.done.cards.slice() : [];
        const i = cardsArr.indexOf(k);
        if (i >= 0) cardsArr.splice(i, 1); else cardsArr.push(k);
        P.state.plan.done = { day: today, cards: cardsArr };
        P.save();
        card.classList.toggle("done");
        btn.textContent = cardsArr.includes(k) ? "✓ 已完成" : "打勾";
      };
    });
    const save = P.$("#esave", root);
    if (save) save.onclick = () => {
      const v = P.$("#edate", root).value;
      if (v) { P.state.plan.examDate = v; P.state.plan.startedAt = P.state.plan.startedAt || Date.now(); P.save(); P.render(); }
    };
    const ed = P.$("#edateBtn", root);
    if (ed) ed.onclick = () => {
      const v = prompt("考试日期（YYYY-MM-DD）", P.state.plan.examDate || "");
      if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) { P.state.plan.examDate = v; P.save(); P.render(); }
    };
    P.$("#resetBtn", root).onclick = () => {
      if (confirm("清空全部学习进度（错题、掌握度、模考记录）？")) {
        P.state.wrong = {}; P.state.mock = {}; P.state.plan = {};
        P.state.drill.locate = { n: 0, hit: 0, ms: 0, byLesson: {} };
        P.state.drill.page = { n: 0, hit: 0, ms: 0, byLesson: {} };
        P.state.drill.tpl = { n: 0, hit: 0, ms: 0, byLesson: {} };
        P.save();
        location.reload();
      }
    };
    return root;
  };
})();
