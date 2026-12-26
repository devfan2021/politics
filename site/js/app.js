/* app.js —— 启动器：按册索引加载数据后交给 core 渲染 */
(function () {
  "use strict";
  const POL = window.POL;
  if (!POL) { document.body.innerHTML = "<p>core.js 未加载</p>"; return; }

  function boot() {
    const index = window.BOOKS_INDEX || [];
    if (!index.length) { document.body.innerHTML = "<p>没有找到册索引 js/books/index.js</p>"; return; }
    const want = (POL.state.plan && POL.state.plan.book) || index[0].id;
    const meta = index.find((m) => m.id === want) || index[0];
    POL.ensureBook(meta.id, (err, m, data) => {
      if (err || !data) {
        document.body.innerHTML = `<p style="padding:20px">册数据加载失败：${meta.file}（检查文件是否存在）</p>`;
        return;
      }
      POL.boot(m, data);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
