// stepP40: 过孔盘点——逐孔统计两层连接段数、同网同点重复孔
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
// 走线缓存
const SEGS = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  SEGS.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
const out = { total: 0, vias: [], dupGroups: [], loneVias: [] };
const seen = new Map();
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  const x = await s.getState_X(), y = await s.getState_Y();
  const net = await s.getState_Net();
  out.total++;
  // 连接统计：端点落在此孔坐标上的走线
  const conn = { l1: 0, l2: 0 };
  for (const g of SEGS) {
    if (g.net !== net) continue;
    for (const [ex, ey] of [[g.x1, g.y1], [g.x2, g.y2]]) {
      if (Math.hypot(ex - x, ey - y) < 3) {
        if (g.layer === 1) conn.l1++; else if (g.layer === 2) conn.l2++;
        break;
      }
    }
  }
  // 焊盘命中（findPrimitives 有 bbox）
  let padHit = false;
  const r = await eda.pcb_Primitive.findPrimitives({ net });
  for (const it of ((r && r.items) || [])) {
    if (it.type !== 'ComponentPad') continue;
    const cx = (it.bbox.left + it.bbox.right) / 2, cy = (it.bbox.top + it.bbox.bottom) / 2;
    if (Math.hypot(cx - x, cy - y) < 25) { padHit = true; break; }
  }
  const rec = { id, net, x: +x.toFixed(1), y: +y.toFixed(1), l1: conn.l1, l2: conn.l2, padHit };
  out.vias.push(rec);
  const k = net + '|' + Math.round(x / 10) + '|' + Math.round(y / 10);
  if (seen.has(k)) { out.dupGroups.push([seen.get(k), rec.id, k]); } else seen.set(k, rec.id);
  if (conn.l1 + conn.l2 === 0 && !padHit) out.loneVias.push(rec);
}
return out;
