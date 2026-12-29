/* smoke test v5: core.js + books + views + app 启动链（vm + stub DOM） */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const site = path.join(__dirname, "..", "site");
let fail = 0;
const ok = (c, m) => { console.log((c ? "PASS" : "FAIL") + " " + m); if (!c) fail++; };

/* ---------- stub DOM ---------- */
function El(tag) {
  const el = {
    tagName: tag, children: [], style: {}, dataset: {},
    _html: "",
    set innerHTML(v) { this._html = v; this.children = []; },
    get innerHTML() { return this._html; },
    get outerHTML() { return `<${tag}>${this._html}</${tag}>`; },
    get firstChild() { return El("div"); },
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); }, toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); } },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() { },
    querySelector() { return El("div"); },
    querySelectorAll() { return []; },
    closest() { return null; },
    onclick: null, textContent: "", value: "", disabled: false,
  };
  return el;
}
function fakeDom() {
  const body = El("body");
  return {
    body, documentElement: El("html"), head: El("head"),
    createElement: (t) => El(t),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => { },
    title: "",
  };
}

const FILES = [
  "js/core.js", "js/books/index.js", "js/books/7a.js",
  "js/views/book.js", "js/views/drill.js", "js/views/exam.js", "js/views/home.js",
];

function makeWin(seed) {
  const doc = fakeDom();
  const win = {
    addEventListener: () => { },
    location: { hash: "#/", replace(h) { this.hash = h; } },
    document: doc,
    localStorage: {
      _m: Object.assign({}, seed || {}),
      getItem(k) { return this._m[k] != null ? this._m[k] : null; },
      setItem(k, v) { this._m[k] = v; },
      removeItem(k) { delete this._m[k]; },
    },
    setInterval: () => 0, clearInterval: () => { }, setTimeout: () => 0,
    confirm: () => false, alert: () => { }, prompt: () => null,
  };
  win.window = win;
  return win;
}

function loadStack(win) {
  const ctx = vm.createContext(win);
  for (const f of FILES) {
    vm.runInContext(fs.readFileSync(path.join(site, f), "utf8"), ctx, { filename: f });
  }
  return ctx;
}

function runApp(route, seed) {
  const win = makeWin(seed);
  win.location.hash = route;
  const ctx = loadStack(win);
  win.POL.boot(win.BOOKS_INDEX[0], win.BOOK_DATA_7A);
  return { win, html: win.POL.lastHtml || "" };
}

/* ---------- 1. 数据 ---------- */
{
  const win = makeWin();
  win.location.hash = "#/";
  const ctx = loadStack(win);
  const B = win.BOOK_DATA_7A;
  const M = win.BOOKS_INDEX[0];
  ok(M.id === "7a" && M.grade === 7 && M.term === 1 && M.mode === "open", "册索引字段完整");
  ok(B.units.length === 4, "4 units");
  ok(B.units[0].lessons[0].removed === true && B.units[0].lessons[0].id === "7a-1", "L1 保留为占位");
  ok(B.units.every((u) => u.lessons.every((l) => l.id)), "每课都有全局唯一 id");
  const ids = B.questions.map((q) => q.id);
  ok(ids.length === new Set(ids).size, "题目 id 唯一（" + ids.length + "）");
  ok(B.questions.every((q) => q.type && q.ability && Array.isArray(q.lit)), "每题都有 type/ability/lit");
  const refs = [];
  Object.values(B.drills).forEach((d) => d.sections.forEach((s) => s.items.forEach((i) => { if (typeof i === "string") refs.push(i); })));
  B.sets.forEach((s) => s.sections.forEach((x) => x.items.forEach((i) => { if (typeof i === "string") refs.push(i); })));
  Object.values(B.pool).forEach((a) => refs.push(...a));
  const qset = new Set(ids);
  ok(refs.every((r) => qset.has(r)), "drills/sets/pool 引用无悬空（" + refs.length + "）");
  const dTot = Object.values(B.drills).reduce((a, d) => a + d.sections.reduce((x, s) => x + s.items.filter((i) => typeof i === "string").length, 0), 0);
  ok(Object.keys(B.drills).length === 12 && dTot === 176, "一课一练 12 课 " + dTot + " 题");
  const eTot = B.sets.reduce((a, s) => a + s.sections.reduce((x, y) => x + y.items.filter((i) => typeof i === "string").length, 0), 0);
  ok(B.sets.length === 12 && eTot === 394, "套卷 12 套 " + eTot + " 题");
  ok(B.pool.mc.length === 100 && B.pool.subj.length === 42, "题库 100 选择 + 42 主观");
  ok(B.must.every((m) => m.lesson !== "7a-1") && B.traps.every((t) => t.lesson !== "7a-1"), "必背/易错不含第 1 课");
  ok(B.recite.early.length === 52 && B.recite.outline.length === 26 && B.recite.sticker.length === 26, "背诵三组齐全");
  ok(B.tpl && B.tpl.groups && B.tpl.groups.length === 4, "答题模板 4 组（结构化）");
  {
    const cards = B.tpl.groups.reduce((a, g) => a + (g.cards || []).length, 0);
    ok(cards >= 15 && B.tpl.groups.every((g) => g.title && g.cards.every((c) => c.id && c.title && Array.isArray(c.steps) && c.steps.length)),
      "模板卡片结构完整（" + cards + " 张）");
  }
}

/* ---------- 2. 路由渲染 ---------- */
const routes = ["#/", "#/drill/locate", "#/drill/page", "#/drill/tpl",
  "#/book", "#/book/u/1", "#/book/u/3", "#/book/lesson/7a-2", "#/book/lesson/7a-13", "#/book/lib",
  "#/exam", "#/exam/set/m1a", "#/exam/set/mm70", "#/exam/pool/mc", "#/exam/pool/subj", "#/exam/pool/drill",
  "#/exam/wrong", "#/exam/tpl/how", "#/exam/tpl/traps", "#/exam/tpl/quotes"];
for (const r of routes) {
  try {
    const { html } = runApp(r);
    ok(html.length > 40, "route " + r + " renders (" + html.length + " chars)");
  } catch (e) { ok(false, "route " + r + " → " + e.message.slice(0, 90)); }
}

/* ---------- 3. 旧 hash 重定向 ---------- */
{
  const win = makeWin();
  win.location.hash = "#/";
  loadStack(win);
  const P = win.POL;
  P.book = win.BOOK_DATA_7A;
  const cases = [["u/2", "book/u/2"], ["lesson/8", "book/lesson/7a-8"], ["find", "drill/locate"],
    ["find/家", "drill/locate/家"], ["flash/must", "drill/tpl"], ["mem/early", "drill/tpl"],
    ["quiz/rand", "exam/pool/drill"], ["quiz/mc", "exam/pool/mc"], ["quiz/subj", "exam/pool/subj"],
    ["quiz/mm70", "exam/set/mm70"], ["exams", "exam"], ["exam/m1a", "exam/set/m1a"],
    ["tips/how", "exam/tpl/how"], ["tips/easy", "exam/tpl/traps"], ["tips/quotes", "exam/tpl/quotes"], ["lib", "book/lib"]];
  let bad = 0;
  for (const [h, want] of cases) if (P.redirect(h) !== want) { bad++; console.log("   redirect " + h + " → " + P.redirect(h) + " (want " + want + ")"); }
  ok(bad === 0, "旧 hash 重定向 " + (cases.length - bad) + "/" + cases.length);
  ok(P.redirect("exam/set/m1a") === null && P.redirect("exam/pool/mc") === null, "新路由不被误重定向");
}

/* ---------- 4. 错题闭环 ---------- */
{
  const win = makeWin();
  win.location.hash = "#/";
  loadStack(win);
  const P = win.POL;
  P.markWrong("7a.mc.1");
  P.markWrong("7a.mc.1");
  ok(P.state.wrong["7a.mc.1"].n === 2 && P.isWrong("7a.mc.1"), "答错入池并累计次数");
  P.markRight("7a.mc.1");
  ok(P.isWrong("7a.mc.1"), "连对 1 次仍待回收");
  P.markRight("7a.mc.1");
  ok(!P.isWrong("7a.mc.1"), "连对 2 次自动消错");
  ok(P.wrongIds().length === 0, "待回收列表清空");
  P.markWrong("7a.mc.1");
  ok(P.isWrong("7a.mc.1"), "消错后再错重新进入待回收");
}

/* ---------- 5. 掌握度 ---------- */
{
  const win = makeWin();
  win.location.hash = "#/";
  loadStack(win);
  const P = win.POL;
  ok(P.mastery("7a-2") === 0, "未练过的课掌握度为 0");
  P.recordDrill("locate", "7a-2", true, 2000);
  P.recordDrill("locate", "7a-2", true, 1800);
  P.recordDrill("page", "7a-2", true, 9000);
  P.recordDrill("tpl", "7a-2", true, 0);
  ok(Math.round(P.lessonRate("7a-2") * 100) === 100, "三反射全对 → rate=100%");
  ok(P.mastery("7a-2") === 3, "mastery=3");
  P.recordDrill("locate", "7a-3", false, 5000);
  ok(P.mastery("7a-3") === 1 && P.lessonRate("7a-3") === 0, "全错 → mastery=1, rate=0");
}

/* ---------- 6. 模考记录持久化 ---------- */
{
  const win = makeWin();
  win.location.hash = "#/";
  loadStack(win);
  const P = win.POL;
  P.state.mock.m1a = { score: 18, total: 23, at: Date.now(), wrongIds: ["7a.set.m1a.1"] };
  P.save();
  ok(P.state.mock.m1a.score === 18 && P.state.mock.m1a.total === 23, "mock 写入并保存");
  const seed = {};
  seed["politics.v5"] = win.localStorage._m["politics.v5"];
  const again = runApp("#/exam", seed);
  ok(again.html.includes("18/23"), "套卷列表显示上次得分率");
}

/* ---------- 7. 旧进度迁移 ---------- */
{
  const seed = { "df7a.done": JSON.stringify({ flash: { must: ["a", "b"], easy: ["c"] }, quiz: { rand: 3 }, mock: { m1a: { at: 1 }, top1: { at: 2 } } }) };
  const win = makeWin(seed);
  win.location.hash = "#/";
  loadStack(win);
  const P = win.POL;
  ok(P.state.migrated === true && P.state.legacy.flash === 3 && P.state.legacy.quiz === 3 && P.state.legacy.mock === 2,
    "df7a.done → politics.v5 计数不丢");
  ok(win.localStorage._m["df7a.done"] != null, "旧 key 保留未删");
}

/* ---------- 9. 多册：切换 / 跨册取题 / 错题分组 / 旧 hash ---------- */
{
  const win = makeWin();
  win.location.hash = "#/";
  loadStack(win);
  const P = win.POL;
  const mkQ = (id, book, lesson, text) => ({
    id, book, lesson, unit: 1, type: "mc", ability: "info", lit: [], diff: 1,
    text, options: ["甲", "乙", "丙", "丁"], answer: "A", analysis: "", loc: "", src: "假册",
  });
  win.BOOK_DATA_7B = {
    book: "7b",
    units: [{ no: 1, title: "假单元", intro: "", activity: [], map: "", lessons: [
      { id: "7b-1", no: 1, title: "假课一", sections: [], pages: [1, 2], map: 1, removed: false },
      { id: "7b-2", no: 2, title: "假课二", sections: [], pages: [3, 4], map: 1, removed: false },
    ] }],
    questions: [mkQ("7b.mc.1", "7b", "7b-1", "假题一"), mkQ("7b.mc.2", "7b", "7b-2", "假题二"),
      mkQ("7b.mc.3", "7b", "7b-2", "假题三")],
    drills: {}, sets: [], pool: { mc: [], subj: [] }, must: [], traps: [], quotes: [],
    recite: { early: [], outline: [], sticker: [] }, tpl: [],
  };
  win.BOOKS_INDEX.push({ id: "7b", grade: 7, term: 2, title: "七年级下册", edition: "人教统编",
    mode: "open", examMinutes: 40, kind: "textbook", order: 72, file: "js/books/7b.js" });

  P.boot(win.BOOKS_INDEX[0], win.BOOK_DATA_7A);
  ok(P.current() === "7a" && P.booksMeta().length === 2, "初始当前册 7a，索引 2 册");

  P.switchBook("7b");
  ok(P.current() === "7b" && P.book.book === "7b" && P.IDX().length === 3, "切到 7b 后索引来自 7b（3 条）");
  ok(P.q("7b.mc.1") && P.q("7b.mc.1").text === "假题一", "7b 题目可查");
  ok(P.q("7a.mc.3") && P.q("7a.mc.3").book === "7a", "跨册取题：7b 下仍取得到 7a 的题");
  ok(P.redirect("lesson/3") === "book/lesson/7b-3", "旧 hash 用当前册：lesson/3 → 7b-3");

  P.state.plan.examDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  P.render();
  ok((P.lastHtml || "").includes("booksw"), "两册时复习台出现册切换器");

  P.state.wrong["7a.mc.3"] = { n: 1, lastAt: Date.now(), streak: 0 };
  P.state.wrong["7b.mc.1"] = { n: 1, lastAt: Date.now(), streak: 0 };
  const captured = [];
  P.page = () => ({ querySelector: () => { const e = El("div"); captured.push(e); return e; }, querySelectorAll: () => [] });
  P.views.examWrong();
  const list = captured[0];
  ok(list.children.length === 2, "错题按册分成 2 组");
  ok(list.children[0].innerHTML.includes("七年级下册") && list.children[1].innerHTML.includes("七年级上册"),
    "当前册分组排在前（7b → 7a）");
  ok(list.children[0].open === true, "当前册分组默认展开");
}

/* ---------- 8. 数据校验脚本 ---------- */
{
  const { execFileSync } = require("child_process");
  let out = "";
  try { out = execFileSync("python3", [path.join(__dirname, "check_data.py")], { cwd: path.join(__dirname, "..") }).toString(); }
  catch (e) { out = String(e.stdout || ""); }
  ok(/ALL PASS/.test(out), "check_data.py 全部通过");
}

console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
process.exit(fail ? 1 : 0);
