// stepB7b: 回读 8 条违规线几何 + J1 区域全部走线拓扑（决定手布路径）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const badIds = ['d566456059f2f2ab','eaa4da3c5e10ade6','a59665b6935108b7','aaacab826c53fc62','e240a3709917d09f','909fa6b068dc0f38','526bc1f71d6f8ad7','3228eae21c5c4f35'];
const fmt = l => ({ id: l.getState_PrimitiveId(), net: l.getState_Net(), layer: l.getState_Layer(),
  sx: Math.round(l.getState_StartX()), sy: Math.round(l.getState_StartY()),
  ex: Math.round(l.getState_EndX()), ey: Math.round(l.getState_EndY()), w: l.getState_LineWidth() });

const bad = (await eda.pcb_PrimitiveLine.get(badIds)).map(fmt);

// J1 区域（x<700）所有走线，看清 VBUS/GND 拓扑
const allIds = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
const all = (await eda.pcb_PrimitiveLine.get(allIds)).map(fmt);
const nearJ1 = all.filter(l => Math.min(l.sx, l.ex) < 700 && (l.net === 'VBUS' || l.net === 'GND'));
return { bad, nearJ1, totalLines: all.length };
