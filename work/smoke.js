/* Headless smoke test: run site/js/app.js in a fake DOM, exercise every view. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = "/Users/xrksudy/Desktop/00-LearnAgent/politics/site";

function makeEl(id) {
  return {
    id, _html: "", hidden: false, textContent: "", src: "",
    style: { setProperty() {}, overflow: "" },
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {}, onclick: null, dataset: {},
    querySelectorAll: () => [],
    set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
    scrollIntoView() {},
  };
}
const els = {};
const app = makeEl("app");
els["app"] = app;
const document = {
  getElementById: id => (els[id] = els[id] || makeEl(id)),
  querySelectorAll: () => [makeEl("a1")],
  addEventListener() {}, body: makeEl("body"),
};
const sandbox = {
  window: {}, console, location: { hash: "#/home" },
  document, localStorage: { getItem: () => null, setItem() {} },
  addEventListener() {}, alert() {},
};
sandbox.window = sandbox; // window.* refs
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(dir, "js/data.js"), "utf8"), sandbox, { filename: "data.js" });
try {
  vm.runInContext(fs.readFileSync(path.join(dir, "js/app.js"), "utf8"), sandbox, { filename: "app.js" });
} catch (e) {
  console.log("FATAL load:", e.message); process.exit(1);
}
const checks = [
  ["home", () => app._html.includes("总体复习进度") && app._html.includes("按要求") && els["homeUnits"]._html.includes("少年有梦")],
  ["kno unit1", () => app._html.includes("单元思考与行动") && app._html.includes("已按要求剔除")],
  ["kno L2", () => app._html.includes("知识点梳理") && app._html.includes("认识自己")],
  ["kno L8", () => app._html.includes("第8课")],
  ["kno L13", () => app._html.includes("第13课")],
  ["flash must", () => app._html.includes("必背重点") && app._html.includes("fc-face")],
  ["flash easy", () => app._html.includes("易错易混")],
  ["flash quotes", () => app._html.includes("名言警句")],
  ["quiz mc setup", () => app._html.includes("开始刷题")],
  ["quiz subj", () => app._html.includes("主观题") && app._html.includes("Q1")],
  ["quiz papers", () => app._html.includes("第三次月考卷")],
  ["tips", () => app._html.includes("选择题解题方法") && app._html.includes("六个化")],
  ["lib", () => app._html.includes("资料库") && app._html.includes("textbook.pdf")],
];
let fail = 0;
for (const [name, fn] of checks) {
  sandbox.location.hash = "#" + ({"home":"home","kno unit1":"kno/1","kno L2":"kno/1/2","kno L8":"kno/3/8","kno L13":"kno/4/13","flash must":"flash","flash easy":"flash/easy","flash quotes":"flash/quotes","quiz mc setup":"quiz","quiz subj":"quiz/subj","quiz papers":"quiz/papers","tips":"tips","lib":"lib"})[name];
  try {
    vm.runInContext("router()", sandbox);
    const ok = fn();
    const len = app._html.length;
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}  (html ${len} chars)`);
    if (!ok) { fail++; console.log(app._html.slice(0, 300)); }
  } catch (e) { fail++; console.log(`FAIL  ${name}  exception: ${e.message}`); }
}
// simulate a quiz run: start 10, answer first right/wrong, advance
sandbox.location.hash = "#/quiz"; vm.runInContext("router()", sandbox);
try {
  vm.runInContext("startMc(10, true, 1, 0); pickMc(0); nextMc(); pickMc(1); nextMc();", sandbox);
  const html = app._html;
  const hasQ = html.includes("第 3 / 10 题") && html.includes("点击选项作答");
  console.log(hasQ ? "PASS  quiz run" : "FAIL  quiz run: " + html.slice(0, 200));
  if (!hasQ) fail++;
  // finish the rest
  vm.runInContext(`let guard=0; while(quizRun && quizRun.i < quizRun.qs.length && guard++ < 50){ quizRun.picked = 0; nextMc(); }`, sandbox);
  console.log(app._html.includes("答对") ? "PASS  quiz end" : "FAIL  quiz end: " + app._html.slice(0, 200));
  if (!app._html.includes("答对")) fail++;
} catch (e) { fail++; console.log("FAIL  quiz run exception: " + e.message); }
// flash card flow
sandbox.location.hash = "#/flash"; vm.runInContext("router()", sandbox);
try {
  vm.runInContext("flipCard(); cardResult(true); flipCard(); cardResult(false); switchDeck('easy');", sandbox);
  console.log(app._html.includes("易错易混") ? "PASS  flash flow" : "FAIL  flash flow");
} catch (e) { fail++; console.log("FAIL  flash flow: " + e.message); }
console.log(fail ? `\n${fail} FAILURES` : "\nALL PASS");
process.exit(fail ? 1 : 0);
