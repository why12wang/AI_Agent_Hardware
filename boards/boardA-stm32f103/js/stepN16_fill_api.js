// stepN16: 找内电层填充(FILL)图元并尝试 API 设网络→重建→验证是否保留
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const ids = await eda.pcb_PrimitiveFill.getAllPrimitiveId();
out.fillCount = ids ? ids.length : -1;
const byLayer = {};
const planeFills = [];
for (const id of (ids || [])) {
  const g = await eda.pcb_PrimitiveFill.get([id]);
  const o = g && g[0];
  if (!o) continue;
  const l = o.layer !== undefined ? o.layer : (o.getState_Layer ? await o.getState_Layer() : -1);
  byLayer[l] = (byLayer[l] || 0) + 1;
  if (l === 15 || l === 16) planeFills.push({ id, layer: l, obj: o });
}
out.byLayer = byLayer;
out.planeFillCount = planeFills.length;
if (planeFills.length) {
  const o = planeFills[0].obj;
  out.sampleKeys = Object.keys(o);
  const info = {};
  for (const k of Object.keys(o)) {
    if (/path|polygon/i.test(k)) { info[k] = '<...>'; continue; }
    try { const v = o[k]; info[k] = typeof v === 'function' ? 'fn' : ser(v); } catch (e) { info[k] = 'ERR'; }
  }
  out.sample = info;
  // 尝试改 L16 填充的网络为 3V3
  out.modifyResults = [];
  for (const pf of planeFills.filter(x => x.layer === 16)) {
    for (const opts of [{ netName: '3V3' }, { net: '3V3' }]) {
      try {
        const r = await eda.pcb_PrimitiveFill.modify(pf.id, opts);
        out.modifyResults.push({ id: pf.id, opts: Object.keys(opts)[0], r: ser(r) });
      } catch (e) { out.modifyResults.push({ id: pf.id, opts: Object.keys(opts)[0], r: 'ERR:' + e.message }); }
    }
    break; // 只试第一项，看键名
  }
}
return out;
