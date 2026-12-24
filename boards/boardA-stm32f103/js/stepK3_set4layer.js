const out = {};
out.before = await eda.pcb_Layer.getTheNumberOfCopperLayers();
out.setRet = await eda.pcb_Layer.setTheNumberOfCopperLayers(4);
out.after = await eda.pcb_Layer.getTheNumberOfCopperLayers();
out.stack = (await eda.pcb_Layer.getStackup()).layers.map(l => [l.layerId, l.layerName, l.layerType, l.kind, l.zIndex]);
const pours = await eda.pcb_PrimitivePour.getAll();
out.pourCount = pours.length;
out.pourSample = [];
for (const s of pours.slice(0, 6)) {
  out.pourSample.push({ keys: Object.keys(s), net: await s.getState_Net ? await s.getState_Net() : null, layer: await s.getState_Layer ? await s.getState_Layer() : null });
}
// create 的形参个数
out.pourCreateLen = eda.pcb_PrimitivePour.create.length;
out.lineCreateLen = eda.pcb_PrimitiveLine.create.length;
return out;
