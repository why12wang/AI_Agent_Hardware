const out = {};
const testId = 'f7c6b3129a0bd239';
const before = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
const o = await eda.pcb_PrimitiveLine.get([testId]);
const s = o[0] || o;
const w0 = await s.getState_LineWidth();
await eda.pcb_PrimitiveLine.modify(testId, { lineWidth: 9 });
await new Promise(r => setTimeout(r, 600));
const after = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
out.w0 = w0;
out.idStillThere = after.includes(testId);
out.newIds = after.filter(x => !before.includes(x));
out.goneIds = before.filter(x => !after.includes(x));
const o2 = await eda.pcb_PrimitiveLine.get([testId]);
if (o2) { const s2 = o2[0] || o2; out.wNow = await s2.getState_LineWidth(); }
await eda.pcb_PrimitiveLine.modify(testId, { lineWidth: w0 });
out.countBefore = before.length; out.countAfter = after.length;
return out;
