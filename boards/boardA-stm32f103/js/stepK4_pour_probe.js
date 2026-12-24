const out = {};
const layers = await eda.pcb_Layer.getAllLayers();
out.inner = layers.filter(l => l.type === 'SIGNAL').map(l => [l.id, l.name, l.layerStatus]);
const pours = await eda.pcb_PrimitivePour.getAll();
out.pours = [];
for (const s of pours) {
  out.pours.push(await eda.pcb_PrimitivePour.get([s.primitiveId ? s.primitiveId : (await s.getState_PrimitiveId())]));
}
return out;
