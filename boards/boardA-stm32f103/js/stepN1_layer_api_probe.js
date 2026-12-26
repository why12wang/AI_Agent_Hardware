// stepN1: 探查层管理/叠层/内电层相关 API
const out = {};
out.edaKeys = Object.keys(eda).filter(k => /layer|stack|plane|board|document/i.test(k));
for (const k of out.edaKeys) {
  try { out[k] = Object.keys(eda[k]); } catch (e) { out[k] = 'ERR'; }
}
// 试常见方法名
const tries = {};
for (const [ns, meth] of [['pcb_Document', 'getStackup'], ['pcb_Document', 'setStackup'], ['pcb_Document', 'getLayerTypes'], ['pcb_Document', 'setLayerType'], ['pcb_Document', 'modifyLayer'], ['pcb_Document', 'getLayers']]) {
  try { tries[ns + '.' + meth] = typeof eda[ns][meth]; } catch (e) { tries[ns + '.' + meth] = 'ERR:' + e.message; }
}
out.tries = tries;
return out;
