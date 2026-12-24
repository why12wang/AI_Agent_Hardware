// stepK5: 内层平面铺铜 —— Inner1(15)=GND，Inner2(16)=3V3
const out = { ops: [] };
try { await eda.pcb_Layer.modifyLayer(15, { name: 'GND Layer' }); out.ren15 = 'ok'; } catch (e) { out.ren15 = String(e); }
try { await eda.pcb_Layer.modifyLayer(16, { name: '3V3 Layer' }); out.ren16 = 'ok'; } catch (e) { out.ren16 = String(e); }

const rect = { polygon: ['R', 20, 20, 1910, 1910, 0, 0] };
for (const [net, layer, prio, name] of [['GND', 15, 2, 'GND_IN1'], ['3V3', 16, 3, '3V3_IN2']]) {
  const c = await eda.pcb_PrimitivePour.create(net, layer, rect, 'solid', false, name, prio, 0.2, false);
  const nid = c && c.getState_PrimitiveId && c.getState_PrimitiveId();
  out.ops.push({ net, layer, id: nid || String(c) });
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
