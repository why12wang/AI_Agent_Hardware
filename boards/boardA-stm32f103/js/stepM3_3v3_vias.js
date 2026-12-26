// stepM3: 3V3 平面优先 Phase1——7 个 SMD 电源焊盘就近打孔下内层2 平面（每对 DRC 门禁，违规即撤销该对）
// API: pcb_PrimitiveVia.create(net, x, y, hole=12, dia=24)；过孔落内层2 3V3 平面
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = { pairs: [] };
async function drcCount() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 2200));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return { n: 0, violations: [] };
  const d = await eda.pcb_Drc.checkDetailed();
  const vs = d.violations || [];
  return { n: vs.length, violations: vs.slice(0, 6).map(v => ({ o1: v.obj1, o2: v.obj2, t: v.errorType, at: [Math.round(v.position.x), Math.round(v.position.y)] })) };
}
async function createSeg(x1, y1, x2, y2, w) {
  const c = await eda.pcb_PrimitiveLine.create('3V3', 1, x1, y1, x2, y2, w, false);
  return c && c.getState_PrimitiveId();
}
async function createVia(x, y) {
  const c = await eda.pcb_PrimitiveVia.create('3V3', x, y, 12, 24);
  return c && c.getState_PrimitiveId();
}
const PAIRS = [
  { name: 'C3', via: [573.23, 679.17], stub: [592.4, 660, 573.23, 679.17, 10] },
  { name: 'C4', via: [1176.4, 776], stub: [1152.4, 800, 1176.4, 776, 10] },
  { name: 'C5', via: [848.2, 1124.2], stub: [872.4, 1100, 848.2, 1124.2, 10] },
  { name: 'C9', via: [290.6, 730], stub: [290.6, 745, 290.6, 730, 10] },
  { name: 'R3', via: [279.3, 836], stub: null },
  { name: 'U1-top', via: [791.73, 675.98], stub: null },
  { name: 'U1-bot', via: [791.73, 931.89], stub: null },
];
let cur = await drcCount();
out.startViolations = cur.n;
for (const pr of PAIRS) {
  const created = [];
  const vid = await createVia(pr.via[0], pr.via[1]);
  if (!vid) { out.pairs.push({ name: pr.name, ok: false, err: 'via-create-failed' }); continue; }
  created.push(['via', vid]);
  if (pr.stub) {
    const [x1, y1, x2, y2, w] = pr.stub;
    const sid = await createSeg(x1, y1, x2, y2, w);
    if (!sid) {
      await eda.pcb_PrimitiveVia.delete([vid]);
      out.pairs.push({ name: pr.name, ok: false, err: 'stub-create-failed' });
      continue;
    }
    created.push(['seg', sid]);
  }
  await new Promise(r => setTimeout(r, 250));
  const now = await drcCount();
  if (now.n <= cur.n) {
    out.pairs.push({ name: pr.name, ok: true, created: created.map(c => c[1]), violations: now.n });
    cur = now;
  } else {
    for (const [kind, id] of created) {
      if (kind === 'via') await eda.pcb_PrimitiveVia.delete([id]);
      else await eda.pcb_PrimitiveLine.delete([id]);
    }
    await new Promise(r => setTimeout(r, 250));
    const back = await drcCount();
    out.pairs.push({ name: pr.name, ok: false, rolledBack: true, detail: now.violations, afterRollback: back.n });
    cur = back;
  }
}
out.final = await drcCount();
await eda.pcb_Document.save();
return out;
