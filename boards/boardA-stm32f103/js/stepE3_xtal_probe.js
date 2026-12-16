// stepE3: 晶振走廊 L1 障碍物精查（两盒区全图元），为零过孔改道提供几何
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
const boxes = [
  { name: 'C1toY1', x1: 540, y1: 280, x2: 830, y2: 580 },
  { name: 'C2toY1', x1: 880, y1: 280, x2: 1090, y2: 580 }
];
const inBox = (b, x, y) => x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2;

for (const b of boxes) {
  const r = { lines: [], vias: [], pads: [] };
  for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
    const s = o[0] || o;
    const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
    if (inBox(b, x1, y1) || inBox(b, x2, y2)) {
      r.lines.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1, y1, x2, y2 });
    }
  }
  for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
    const s = o[0] || o;
    let x, y;
    try { x = await s.getState_X(); y = await s.getState_Y(); } catch (e) { const st = await s.getState(); x = st.x; y = st.y; }
    if (inBox(b, x, y)) r.vias.push({ id, net: await s.getState_Net(), x, y });
  }
  for (const id of await eda.pcb_PrimitiveComponent.getAllPrimitiveId()) {
    const o = await eda.pcb_PrimitiveComponent.get([id]); if (!o) continue;
    const s = o[0] || o;
    let cx, cy, desig;
    try { cx = await s.getState_X(); cy = await s.getState_Y(); } catch (e) { continue; }
    try { desig = await s.getState_Designator(); } catch (e) { desig = id.slice(0, 8); }
    if (!inBox(b, cx, cy)) continue;
    let pads = [];
    try {
      const pl = await s.getState_Pads();
      for (const pd of pl) {
        const po = await eda.pcb_PrimitivePad.get(id + pd.primitiveId);
        if (!po) continue;
        const ps = po[0] || po;
        pads.push({ pad: pd.primitiveId, net: pd.net, num: pd.padNumber, x: await ps.getState_X(), y: await ps.getState_Y(), pad: await ps.getState_Pad(), hole: await ps.getState_Hole() });
      }
    } catch (e) { pads.push({ err: String(e) }); }
    r.pads.push({ desig, id, x: cx, y: cy, pads });
  }
  out[b.name] = r;
}
return out;
