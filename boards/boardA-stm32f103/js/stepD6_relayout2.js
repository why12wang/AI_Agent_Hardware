// stepD6: 板型A PCB v2 二次返工 —— 挪 Y1/C2/C3/C8/SW2 修真实碰撞 + 重布线 + 铺铜 + DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const moves = [
  ['C8',  470,  300, 0],   // 避开 J1 焊盘 e29
  ['C2',  960,  420, 0],   // 上移，给 Y1 让位
  ['Y1',  850,  510, 0],   // 脱离 U1 顶排焊盘重叠
  ['C3',  620,  660, 0],   // 脱离 U1 左排焊盘 e151
  ['SW2', 810, 1300, 0]    // 与 LED2 焊盘拉开
];
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const byRef = {};
for (const c of comps) byRef[c.getState_Designator()] = c.getState_PrimitiveId();
const moveFail = [];
for (const [ref, x, y, rot] of moves) {
  const id = byRef[ref];
  if (!id) { moveFail.push({ ref, err: 'NOT_FOUND' }); continue; }
  const r = await eda.pcb_PrimitiveComponent.modify(id, { x, y, rotation: rot });
  if (!r) moveFail.push({ ref, err: 'modify failed' });
}

await eda.pcb_Document.clearRouting();
async function runAutoJob(start) {
  const { jobId } = await start();
  for (;;) {
    const status = await eda.pcb_Document.getAutoJobStatus(jobId);
    if (!status) throw new Error(`auto job ${jobId} not found`);
    if (status.state === 'completed' || status.state === 'failed' || status.state === 'canceled')
      return { jobId, state: status.state, last: (await eda.pcb_Document.getAutoJobLog(jobId)).logs.slice(-3) };
    await new Promise((resolve, reject) => {
      if (!eda.sys_Timer.setTimeoutTimer(`poll-${jobId}`, 1000, resolve))
        reject(new Error('failed to schedule the next poll'));
    });
  }
}
const route = await runAutoJob(() => eda.pcb_Document.startAutoRouting({ optimization: 2 }));
await new Promise(r => setTimeout(r, 2000));
const rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 3000));

const passed = await eda.pcb_Drc.check(true, false, false);
const out = { moveFail, route, rebuilt, drcPassed: passed };
if (!passed) {
  try {
    const d = await eda.pcb_Drc.checkDetailed();
    out.violationCount = d.totalCount;
    out.violations = (d.violations || []).map(v => ({
      g: v.globalIndex, t: v.obj1Type, o1: v.obj1, o2: v.obj2, o2t: v.obj2Type,
      d: Math.round(v.minDistance * 1000) / 1000, c: Math.round(v.clearance * 1000) / 1000,
      at: [Math.round(v.position.x), Math.round(v.position.y)]
    }));
  } catch (e) { out.drcDetail = String(e); }
}
await eda.pcb_Document.save();
return out;
