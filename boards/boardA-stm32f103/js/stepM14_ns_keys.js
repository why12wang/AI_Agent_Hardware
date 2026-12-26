// stepM14: 找列出全部图元 id 的 API（铺铜 id 在重载后丢失）
const out = {};
for (const k of ['pcb_PrimitivePour', 'pcb_PrimitiveLine', 'pcb_PrimitiveVia', 'pcb_PrimitivePad']) {
  const ns = eda[k];
  out[k] = ns ? Object.keys(ns) : null;
}
out.edaTop = Object.keys(eda).filter(k => /primitive|pour|object|all/i.test(k));
return out;
