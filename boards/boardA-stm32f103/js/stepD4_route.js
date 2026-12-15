// stepD4: 板型A PCB v2 布线——清旧铺铜 -> 自动布线 -> 新 GND 双层铺铜 -> DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const out = {};
// 1) 删旧铺铜（旧板框 1760x1560 区域）
try {
  const pourIds = await eda.pcb_PrimitivePour.getAllPrimitiveId();
  out.oldPours = pourIds ? pourIds.length : 0;
  for (const id of (pourIds || [])) {
    let r = await eda.pcb_PrimitivePour.delete(id);
    if (!r) { try { r = await eda.pcb_PrimitivePour.remove(id); } catch (e) { out.pourDelErr = String(e); } }
  }
} catch (e) { out.pourListErr = String(e); }
await eda.pcb_Document.clearRouting();

// 2) 自动布线（超高速引擎）
async function runAutoJob(start) {
  const { jobId } = await start();
  for (;;) {
    const status = await eda.pcb_Document.getAutoJobStatus(jobId);
    if (!status) throw new Error(`auto job ${jobId} not found`);
    if (status.state === 'completed' || status.state === 'failed' || status.state === 'canceled')
      return { jobId, state: status.state, snapshot: await eda.pcb_Document.getAutoJobLog(jobId) };
    await new Promise((resolve, reject) => {
      if (!eda.sys_Timer.setTimeoutTimer(`poll-${jobId}`, 1000, resolve))
        reject(new Error('failed to schedule the next poll'));
    });
  }
}
out.route = await runAutoJob(() => eda.pcb_Document.startAutoRouting({ optimization: 2 }));
await new Promise(r => setTimeout(r, 2000));

// 3) 新 GND 双层铺铜（1950x1950 内缩 20mil）
const polyTop = eda.pcb_MathPolygon.createPolygon(['R', 20, 20, 1910, 1910, 0, 0]);
const polyBot = eda.pcb_MathPolygon.createPolygon(['R', 20, 20, 1910, 1910, 0, 0]);
const pourTop = await eda.pcb_PrimitivePour.create('GND', 1, polyTop, 'solid', false, 'GND_TOP', 0, 10, false);
const pourBot = await eda.pcb_PrimitivePour.create('GND', 2, polyBot, 'solid', false, 'GND_BOTTOM', 1, 10, false);
out.pourIds = [pourTop && pourTop.getState_PrimitiveId(), pourBot && pourBot.getState_PrimitiveId()];
out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 3000));

// 4) DRC
const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) {
  try { out.drcDetail = await eda.pcb_Drc.checkDetailed(); } catch (e) { out.drcDetail = String(e); }
}
await eda.pcb_Document.save();
return out;
