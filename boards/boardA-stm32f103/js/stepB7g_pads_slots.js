// stepB7g: 读焊盘 pad/hole 形状原始属性 + 尝试读取槽孔 e44/e45
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const out = {};
const j1 = await eda.pcb_PrimitiveComponent.get('5f3145f4f133585d');
const pads = j1.getState_Pads();
const full = pads.map(pd => '5f3145f4f133585d' + pd.primitiveId);
const objs = await eda.pcb_PrimitivePad.get(full);
out.pads = objs.map(o => ({ id: o.primitiveId, num: o.padNumber, net: o.net, x: o.x, y: o.y, rot: o.rotation, pad: o.pad, hole: o.hole, padType: o.padType, holeOffsetX: o.holeOffsetX, holeOffsetY: o.holeOffsetY }));

// 槽孔 e44/e45：先当焊盘读，失败则记录错误
try {
  const slots = await eda.pcb_PrimitivePad.get(['5f3145f4f133585de44', '5f3145f4f133585de45']);
  out.slots = slots ? slots.map(s => s && ({ keys: Object.keys(s), id: s.primitiveId, x: s.x, y: s.y, pad: s.pad, hole: s.hole, padType: s.padType, num: s.padNumber })) : null;
} catch (e) { out.slotErr = String(e); }
return out;
