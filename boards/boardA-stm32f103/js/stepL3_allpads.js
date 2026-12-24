const out = [];
for (const id of await eda.pcb_PrimitivePad.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitivePad.get([id]); if (!o) continue;
  const s = o[0] || o;
  out.push([await s.getState_Net(), await s.getState_X(), await s.getState_Y(), s.padNumber]);
}
return out;
