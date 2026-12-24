// 枚举 eda API 里与层/叠层/板设置相关的方法
const hits = {};
for (const ns of Object.keys(eda)) {
  let keys = [];
  try { keys = Object.keys(eda[ns]); } catch (e) { continue; }
  const m = keys.filter(k => /layer|stack|board|rule|drc|document/i.test(k));
  if (m.length) hits[ns] = m;
}
// 额外探测 pcb_Document 的全部方法
let docKeys = [];
try { docKeys = Object.keys(eda.pcb_Document); } catch (e) {}
return { hits, docKeys };
