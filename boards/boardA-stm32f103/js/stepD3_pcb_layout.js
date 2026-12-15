// stepD3: 板型A PCB v2 布局——板框扩至 1950x1950mil（49.5mm ≤50mm），38 器件功能分区摆放
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

// 1) 板框：删旧 1800x1600，建 1950x1950
const out = { outline: {} };
let oldIds = [];
try { oldIds = await eda.pcb_PrimitivePolyline.getAllPrimitiveId(); } catch (e) { out.outline.getAllErr = String(e); }
out.outline.oldCount = oldIds ? oldIds.length : 0;
for (const id of (oldIds || [])) {
  let r = await eda.pcb_PrimitivePolyline.delete(id);
  if (!r) { try { r = await eda.pcb_PrimitivePolyline.remove(id); } catch (e) { out.outline.delErr = String(e); } }
}
const poly = eda.pcb_MathPolygon.createPolygon([0, 0, 'L', 1950, 0, 1950, 1950, 0, 1950, 0, 0]);
const outline = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
out.outline.created = outline && outline.getState_PrimitiveId ? outline.getState_PrimitiveId() : String(outline);

// 2) 功能分区布局 [ref, x, y, rot]
const layout = [
  // —— USB/串口区（左上）：J1 -> U4 TVS -> U3 CH340 ——
  ['J1',   220,  260, 0],
  ['U4',   450,  130, 0],
  ['U3',   800,  140, 0],
  ['C11', 1050,  140, 0],
  // —— 一键下载（U3 右侧）——
  ['R9',  1080,  270, 0], ['Q1', 1200, 270, 0],
  ['R10', 1080,  380, 0], ['Q2', 1200, 380, 0],
  // —— 晶振区（贴 MCU）——
  ['Y1',   600,  400, 0], ['C1', 480, 400, 0], ['C2', 720, 400, 0],
  // —— 电源区（左列）——
  ['C8',   500,  310, 0], ['U2', 330, 545, 0], ['C9', 330, 745, 0],
  ['R3',   330,  815, 0], ['LED1', 330, 880, 0],
  // —— 主控区（居中）——
  ['U1',   900,  800, 0], ['C3', 900, 500, 0], ['C4', 1180, 800, 0],
  ['C5',   900, 1100, 0], ['C6', 620, 800, 0],
  ['R1',   550, 1000, 0], ['C7', 750, 1060, 0], ['R2', 1350, 950, 0],
  // —— 按键/指示 ——
  ['SW1',  250, 1000, 0], ['SW2', 750, 1300, 0], ['R8', 650, 1400, 0],
  ['R4',   550, 1150, 0], ['LED2', 550, 1250, 0],
  // —— TL431 基准区（右下）——
  ['R5',  1400, 1150, 0], ['U5', 1550, 1250, 0], ['R6', 1700, 1250, 0],
  ['R7',  1700, 1380, 0], ['C10', 1550, 1380, 0],
  // —— 排针靠板边（左 PA / 右 PB / 下 电源）——
  ['J3',    70, 1150, 90], ['J4', 1880, 1150, 90], ['J5', 975, 1880, 0]
];
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const byRef = {};
for (const c of comps) byRef[c.getState_Designator()] = c.getState_PrimitiveId();
const moved = [];
for (const [ref, x, y, rot] of layout) {
  const id = byRef[ref];
  if (!id) { moved.push({ ref, ok: false, err: 'NOT_FOUND' }); continue; }
  const r = await eda.pcb_PrimitiveComponent.modify(id, { x, y, rotation: rot });
  moved.push({ ref, ok: !!r });
}
await new Promise(r => setTimeout(r, 1500));
const comps2 = await eda.pcb_PrimitiveComponent.get(ids);
out.movedFail = moved.filter(m => !m.ok);
out.finalPos = comps2.map(c => ({ ref: c.getState_Designator(), x: Math.round(c.getState_X()), y: Math.round(c.getState_Y()), rot: c.getState_Rotation() }));
await eda.pcb_Document.save();
return out;
