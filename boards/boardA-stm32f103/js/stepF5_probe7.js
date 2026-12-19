const out = {};
const ids = ['680c908bca8523ea','4ae01fff4f090d19','a8d140e1461e211c','8f770376f310e501','f7c6b3129a0bd239','761599565cbd8965','a99932cb9f6c9de4'];
out.segs = [];
for (const id of ids) {
  try {
    const o = await eda.pcb_PrimitiveLine.get([id]);
    if (!o) { out.segs.push({ id, missing: true }); continue; }
    const s = o[0] || o;
    out.segs.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: Math.round(await s.getState_StartX() * 10) / 10, y1: Math.round(await s.getState_StartY() * 10) / 10, x2: Math.round(await s.getState_EndX() * 10) / 10, y2: Math.round(await s.getState_EndY() * 10) / 10 });
  } catch (e) { out.segs.push({ id, err: String(e) }); }
}
const d1 = await eda.pcb_Drc.check(true, false, false);
out.drc1 = d1;
if (!d1) { const dd = await eda.pcb_Drc.checkDetailed(); out.n1 = dd.totalCount; }
await new Promise(r => setTimeout(r, 3000));
const d2 = await eda.pcb_Drc.check(true, false, false);
out.drc2 = d2;
if (!d2) { const dd = await eda.pcb_Drc.checkDetailed(); out.n2 = dd.totalCount; }
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
return out;
