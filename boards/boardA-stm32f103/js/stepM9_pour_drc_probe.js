// stepM9: 两个未决问题实测——① pour 对象有无填充区数据；② pcb_Drc.check 各参数位是否含断网检查
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { pourKeys: null, checks: [] };
const pours = await eda.pcb_PrimitivePour.getAllPrimitiveId();
if (pours.length) {
  const o = await eda.pcb_PrimitivePour.get([pours[0]]);
  const s = o[0] || o;
  const props = {};
  for (const k of Object.keys(s)) {
    const val = s[k];
    props[k] = (typeof val === 'function') ? 'fn' : ((typeof val === 'object' && val !== null) ? ('obj:' + Object.keys(val).join(',')) : val);
  }
  out.pourKeys = props;
}
async function runCheck(args) {
  try {
    const passed = await eda.pcb_Drc.check(...args);
    if (passed) return { args, passed: true, n: 0 };
    const d = await eda.pcb_Drc.checkDetailed();
    const vs = d.violations || [];
    return { args, passed: false, n: vs.length, types: [...new Set(vs.map(v => v.errorType))].slice(0, 8) };
  } catch (e) {
    return { args, err: String(e && e.message || e) };
  }
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2200));
out.checks.push(await runCheck([true, false, false]));
out.checks.push(await runCheck([true, true, true]));
out.checks.push(await runCheck([false, true, false]));
// 断链试验：删 C6 GND 新引出 stub（端点=焊盘 (648,800) 与过孔 (647.6,825)），随后用各参数组合复查，再还原
let stubId = null;
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  if ((await s.getState_Net()) !== 'GND') continue;
  const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
  const match = (a, b, c, d) => (Math.abs(x1 - a) < 0.05 && Math.abs(y1 - b) < 0.05 && Math.abs(x2 - c) < 0.05 && Math.abs(y2 - d) < 0.05) || (Math.abs(x1 - c) < 0.05 && Math.abs(y1 - d) < 0.05 && Math.abs(x2 - a) < 0.05 && Math.abs(y2 - b) < 0.05);
  if (match(648, 800, 647.6, 825)) { stubId = id; break; }
}
if (stubId) {
  await eda.pcb_PrimitiveLine.delete([stubId]);
  await new Promise(r => setTimeout(r, 300));
  out.broken = await runCheck([true, false, false]);
  out.broken3 = await runCheck([true, true, true]);
  await eda.pcb_PrimitiveLine.create('GND', 1, 648, 800, 647.6, 825, 10, false);
  await new Promise(r => setTimeout(r, 300));
  out.restored = await runCheck([true, false, false]);
} else {
  out.broken = { skip: 'stub-not-found' };
}
return out;
