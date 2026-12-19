const out = {};
const ids = ['e38501b1756c350b','fd4149e6948a7df9','33178eb9cada3c8c','22086e966991a2b8','1dafbe8eb3f7d88d','022e6df5a63c1e27','28d72f17e018bbd9','0c014b2b331ba2a1','2050196ab8a573f3','8954e5ced78cb7e9','d9a7020356035301','a424ba8f29a911cb','6723e58f0086d52e'];
out.segs = [];
for (const id of ids) {
  try {
    const o = await eda.pcb_PrimitiveLine.get([id]);
    if (!o) { out.segs.push({ id, missing: true }); continue; }
    const s = o[0] || o;
    out.segs.push({ id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
  } catch (e) { out.segs.push({ id, err: String(e) }); }
}
out.totalLines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length;
return out;
