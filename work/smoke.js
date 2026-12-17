/* smoke test v3: data.js + app.js */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const site = path.join(__dirname, "..", "site");
let fail = 0;
const ok = (c, m) => { console.log((c ? "PASS" : "FAIL") + " " + m); if (!c) fail++; };

const data = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(site, "js/data.js"), "utf8"), data);
const D = data.window.DATA;
const S = (o, p) => p.split(".").reduce((a, k) => (a ? a[k] : undefined), o);

ok(D && D.units.length === 4, "4 units");
ok(D.units[0].lessons.some(l => l.no === 1), "L1 kept as placeholder");
const l2 = D.units[0].lessons.find(l => l.no === 2);
ok(l2.sections.length > 0, "L2 has sections");
ok(D.must52.length >= 40, "must52=" + D.must52.length);
ok(D.must52.every(m => m.lesson !== 1), "no L1 in must52");
ok(D.units[0].lessons.find(l => l.no === 2).sections.every(s => s.q && s.a), "kno Q&A shape");
ok(D.easy29.every(e => e.lesson !== 1), "no L1 in easy");
ok(D.quotes.every(q => q.lesson !== 1), "no L1 in quotes");
ok(D.mc.length === 100 && D.mc.every(m => m.options.length === 4), "mc 100 × 4opts");
ok(D.mc.every(m => m.answer), "mc answers");
ok(D.subj.length === 42 && D.subj.every(s => s.a), "subj 42");

ok(D.drills && Object.keys(D.drills).length === 12, "drills 12 lessons: " + Object.keys(D.drills || {}).length);
const dTot = Object.values(D.drills || {}).reduce((a, d) => a + d.sections.reduce((x, s) => x + s.items.length, 0), 0);
ok(dTot > 140, "drills items=" + dTot);
ok(Object.values(D.drills).every(d => d.sections.every(s => s.items.every(i => i.type !== "text" && i.answer || i.type === "text"))), "drills all answered");
ok(Array.isArray(D.exams) && D.exams.length === 12, "exams=12");
ok(D.exams.every(e => e.sections.length > 0 && e.sections.some(s => s.items.length > 0)), "exams nonempty");
const eTot = D.exams.reduce((a, e) => a + e.sections.reduce((x, s) => x + s.items.length, 0), 0);
console.log("   exam items total:", eTot);
ok(D.exams.find(e => e.id === "m1a").sections.every(s => s.items.every(i => i.answer || i.type === "text")), "m1a all answered");
ok(D.early.length >= 20 && D.early.every(s => s.items.every(i => i.q)), "early Q&A");
ok(D.outline.length >= 20, "outline=" + D.outline.length);
ok(D.sticker.length >= 20, "sticker=" + D.sticker.length);
ok(D.how.length === 2 && D.how.every(h => h.blocks.length >= 1), "how docs");

// app.js syntax
try {
  vm.compileFunction(fs.readFileSync(path.join(site, "js/app.js"), "utf8"));
  ok(true, "app.js compiles");
} catch (e) { ok(false, "app.js compiles: " + e.message); }

// DOM-less route smoke: stub a minimal document
function fakeDom() {
  function El(tag) {
    return {
      tagName: tag, children: [], style: {}, dataset: {},
      _html: "",
      set innerHTML(v) { this._html = v; this.children = []; },
      get innerHTML() { return this._html; },
      get outerHTML() { return `<${tag}>${this._html}</${tag}>`; },
      classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); }, toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); } },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener() { },
      querySelector() { return El("div"); },
      querySelectorAll() { return []; },
      closest() { return null; },
      onclick: null, textContent: "",
    };
  }
  const body = El("body");
  const doc = {
    body, documentElement: El("html"), head: El("head"),
    createElement: (t) => El(t),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    title: "",
  };
  return doc;
}
function runApp(route) {
  const doc = fakeDom();
  const win = {
    DATA: D,
    addEventListener: (ev, fn) => { if (ev === "DOMContentLoaded") fn(); },
    location: { hash: route, reload() { } },
    document: doc,
    localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = v; }, removeItem(k) { delete this._m[k]; } },
    confirm: () => false, alert: () => {},
  };
  win.window = win;
  try {
    vm.runInNewContext(fs.readFileSync(path.join(site, "js/app.js"), "utf8"), win);
    return { err: null, html: doc.body.innerHTML || "" };
  } catch (e) { return { err: e, html: "" }; }
}
const routes = ["#/", "#/u/1", "#/u/2", "#/lesson/2", "#/lesson/8", "#/find", "#/find/家",
  "#/flash/must", "#/flash/easy", "#/flash/quotes", "#/flash/flash", "#/mem/early",
  "#/quiz/rand", "#/quiz/mm70", "#/quiz/mc", "#/quiz/subj", "#/exams", "#/exam/m1a", "#/exam/mid1",
  "#/tips/how", "#/tips/easy", "#/tips/quotes", "#/lib"];
for (const r of routes) {
  const { err } = runApp(r);
  ok(!err, "route " + r + (err ? " → " + err.message.slice(0, 80) : ""));
}

// lesson drill render content check
{
  const { html } = runApp("#/lesson/2");
  ok(html.includes("q") && html.includes("P"), "lesson2 renders");
}
{
  const { html } = runApp("#/find/家");
  ok(html.includes("findbox") || html.includes("fres"), "locator renders");
}
// exam page renders items
{
  const { html } = runApp("#/exam/m1a");
  ok(html.includes("stickybar") || html.includes("交卷"), "exam m1a renders chrome");
}

console.log(fail ? `\n${fail} FAILED` : "\nALL PASS (" + (routes.length + 18) + " checks)");
process.exit(fail ? 1 : 0);
