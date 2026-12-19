const out = {};
const before = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
const testId = before[Math.floor(before.length / 2)];
const o = await eda.pcb_PrimitiveLine.get([testId]);
const s = o[0] || o;
const w0 = await s.getState_LineWidth();
await eda.pcb_PrimitiveLine.modify(testId, { lineWidth: w0 === 5 ? 6 : 5 });
await new Promise(r => setTimeout(r, 600));
const after = await eda.pcb_PrimitiveLine.getAllPrimitiveId();
const o2 = await eda.pcb_PrimitiveLine.get([testId]);
out.testId = testId; out.w0 = w0;
out.idStillThere = after.includes(testId);
out.newIds = after.filter(x => !before.includes(x));
out.goneIds = before.filter(x => !after.includes(x));
if (o2) { const s2 = o2[0] || o2; out.wNow = await s2.getState_LineWidth(); }
await eda.pcb_PrimitiveLine.modify(testId, { lineWidth: w0 });
return out;
