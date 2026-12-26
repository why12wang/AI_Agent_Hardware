// stepM11: 全量 No Connection 诊断——逐条解析断点对象（线/过孔/焊盘+坐标+网络）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));
const passed = await eda.pcb_Drc.check(true, false, false);
if (passed) return { n: 0 };
const d = await eda.pcb_Drc.checkDetailed();
const vs = d.violations || [];
const cache = {};
async function safeGet(fn) { try { return await fn(); } catch (e) { return undefined; } }
async function resolve(id) {
  if (cache[id]) return cache[id];
  let r = null;
  const lv = await eda.pcb_PrimitiveLine.get([id]);
  if (lv && lv.length) {
    const s = lv[0] || lv;
    r = { type: 'line', net: await safeGet(() => s.getState_Net()) ?? s.net, layer: await safeGet(() => s.getState_Layer()), p: [Math.round((await s.getState_StartX()) * 10) / 10, Math.round((await s.getState_StartY()) * 10) / 10, Math.round((await s.getState_EndX()) * 10) / 10, Math.round((await s.getState_EndY()) * 10) / 10] };
  } else {
    const vv = await eda.pcb_PrimitiveVia.get([id]);
    if (vv && vv.length) {
      const s = vv[0] || vv;
      r = { type: 'via', net: await safeGet(() => s.getState_Net()) ?? s.net, p: [Math.round((await s.getState_X()) * 10) / 10, Math.round((await s.getState_Y()) * 10) / 10] };
    } else {
      const pd = await eda.pcb_PrimitivePad.get([id]);
      if (pd && pd.length) {
        const s = pd[0] || pd;
        r = { type: 'pad', net: await safeGet(() => s.getState_Net()) ?? s.net, p: [Math.round((await s.getState_X()) * 10) / 10, Math.round((await s.getState_Y()) * 10) / 10] };
      } else r = { type: 'unknown' };
    }
  }
  cache[id] = r;
  return r;
}
const items = [];
for (const v of vs) {
  const a = await resolve(v.obj1);
  const b = v.obj2 ? await resolve(v.obj2) : null;
  items.push({ t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)], a, b });
}
const summary = {};
for (const it of items) {
  const k = it.t + '/' + (it.a && it.a.type) + '/' + (it.a && it.a.net);
  summary[k] = (summary[k] || 0) + 1;
}
return { n: vs.length, summary, items: items.slice(0, 25) };
