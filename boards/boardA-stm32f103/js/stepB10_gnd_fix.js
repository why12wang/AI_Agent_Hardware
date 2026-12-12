// stepB10: 删悬空支路 -> 手布 GND 连接 e25/e29/e30（沿已验证安全走廊）-> 铺铜 -> DRC
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const out = {};
const allIds = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
const all = await eda.pcb_PrimitiveLine.get(allIds);
const fmt = l => ({ id: l.getState_PrimitiveId(), net: l.getState_Net(), layer: l.getState_Layer(),
  sx: Math.round(l.getState_StartX() * 10) / 10, sy: Math.round(l.getState_StartY() * 10) / 10,
  ex: Math.round(l.getState_EndX() * 10) / 10, ey: Math.round(l.getState_EndY() * 10) / 10 });

// 待删支路端点对（GND 悬空支路，含小桩）
const delPairs = [
  [[94.9, 233.1], [150, 178]], [[150, 178], [250.4, 178]], [[250.4, 178], [274, 201.6]],
  [[274, 201.6], [274, 278.3]], [[272, 280.3], [274, 278.3]], [[272, 313.8], [272, 280.3]],
  [[271.2, 313], [272, 313.8]]
];
const near = (a, b) => Math.abs(a - b) <= 1.5;
const matchPair = (l, [a, b]) =>
  (near(l.sx, a[0]) && near(l.sy, a[1]) && near(l.ex, b[0]) && near(l.ey, b[1])) ||
  (near(l.sx, b[0]) && near(l.sy, b[1]) && near(l.ex, a[0]) && near(l.ey, a[1]));

const toDelete = [];
for (const l of all.map(fmt)) {
  if (l.net !== 'GND') continue;
  if (delPairs.some(dp => matchPair(l, dp))) toDelete.push(l.id);
}
if (!toDelete.includes('4becabac13e89c42')) {
  const extra = all.map(fmt).find(l => l.id === '4becabac13e89c42');
  if (extra && extra.net === 'GND') toDelete.push(extra.id);
}
out.deleted = toDelete;
if (toDelete.length) await eda.pcb_PrimitiveLine.delete(toDelete);
await new Promise(r => setTimeout(r, 1200));

// 手布 GND：e25/e29/e30 向下接入 y=370 母线（走廊位于槽孔带下方，已验证安全区）
const created = [];
created.push(await eda.pcb_PrimitiveLine.create('GND', 1, 271.2, 313, 271.2, 370, 10, false));
created.push(await eda.pcb_PrimitiveLine.create('GND', 1, 349.9, 306.7, 349.9, 370, 10, false));
created.push(await eda.pcb_PrimitiveLine.create('GND', 1, 90.1, 306.7, 90.1, 370, 10, false));
created.push(await eda.pcb_PrimitiveLine.create('GND', 1, 90.1, 370, 349.9, 370, 10, false));
out.created = created.map(c => c && c.getState_PrimitiveId());
await new Promise(r => setTimeout(r, 1500));

out.rebuilt = await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await new Promise(r => setTimeout(r, 3000));

const passed = await eda.pcb_Drc.check(true, false, false);
out.drcPassed = passed;
if (!passed) out.drcDetail = await eda.pcb_Drc.checkDetailed();

await eda.pcb_Document.save();
return out;
