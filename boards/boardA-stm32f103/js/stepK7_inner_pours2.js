// stepK7: 建内层平面铺铜（复用现有 pour 的 complexPolygon 对象）
const out = { ops: [] };
const pours = await eda.pcb_PrimitivePour.getAll();
const g = await eda.pcb_PrimitivePour.get([pours[0].primitiveId]);
const cp = g[0].complexPolygon;
for (const [net, layer, prio, name] of [['GND', 15, 2, 'GND_IN1'], ['3V3', 16, 3, '3V3_IN2']]) {
  let c = null, how = 'reuse-cp';
  try {
    c = await eda.pcb_PrimitivePour.create(net, layer, cp, 'solid', false, name, prio, 0.2, false);
  } catch (e1) {
    try {
      const cp2 = await eda.pcb_MathPolygon.createComplexPolygon(['R', 20, 20, 1910, 1910, 0, 0]);
      c = await eda.pcb_PrimitivePour.create(net, layer, cp2, 'solid', false, name, prio, 0.2, false);
      how = 'createComplexPolygon(arr)';
    } catch (e2) {
      out.ops.push({ net, layer, err1: String(e1), err2: String(e2) });
      continue;
    }
  }
  const nid = c && c.getState_PrimitiveId && c.getState_PrimitiveId();
  out.ops.push({ net, layer, how, id: nid || String(c) });
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 3000));
const passed = await eda.pcb_Drc.check(true, false, false);
if (passed) { out.drc = { n: 0 }; } else {
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  out.drc = { n: vs.length, sample: vs.slice(0, 10).map(v => ({ t: v.errorType, o1: v.obj1, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
await eda.pcb_Document.save();
return out;
