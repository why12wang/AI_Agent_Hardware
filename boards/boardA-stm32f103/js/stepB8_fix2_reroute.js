// stepB8: 下移 U2/C9/R3 腾出 USB 槽孔避让走廊 -> 清线 -> 重布 -> 重建铺铜
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const out = {};
out.cleared = await eda.pcb_Document.clearRouting();
await new Promise(r => setTimeout(r, 1500));

// U2 整体下移 65mil，C9/R3/同步让位，J1 槽孔带与 U2 焊盘之间留出走线走廊
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const byRef = {};
for (const c of comps) byRef[c.getState_Designator()] = c.getState_PrimitiveId();
const moves = [['U2', 330, 545], ['C9', 330, 745], ['R3', 330, 815]];
out.moves = [];
for (const [ref, x, y] of moves) {
  const r = await eda.pcb_PrimitiveComponent.modify(byRef[ref], { x, y, rotation: 0 });
  out.moves.push({ ref, ok: !!r });
}
await new Promise(r => setTimeout(r, 1500));

async function runAutoJob(start) {
  const { jobId } = await start();
  for (;;) {
    const status = await eda.pcb_Document.getAutoJobStatus(jobId);
    if (!status) throw new Error(`auto job ${jobId} not found`);
    if (status.state === 'completed' || status.state === 'failed' || status.state === 'canceled')
      return { jobId, status, snapshot: await eda.pcb_Document.getAutoJobLog(jobId) };
    await new Promise((resolve, reject) => {
      if (!eda.sys_Timer.setTimeoutTimer(`poll-${jobId}`, 1000, resolve))
        reject(new Error('failed to schedule the next poll'));
    });
  }
}
out.route = await runAutoJob(() => eda.pcb_Document.startAutoRouting({ optimization: 2 }));
await new Promise(r => setTimeout(r, 2000));

out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 2500));

const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) out.drcDetail = await eda.pcb_Drc.checkDetailed();

await eda.pcb_Document.save();
return out;
