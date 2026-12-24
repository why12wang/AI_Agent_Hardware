const out = {};
try {
  out.mathPoly = { own: Object.getOwnPropertyNames(eda.pcb_MathPolygon), proto: Object.getOwnPropertyNames(Object.getPrototypeOf(eda.pcb_MathPolygon)) };
} catch (e) { out.mathPoly = String(e); }
// pour.get 返回的 complexPolygon 对象方法
const pours = await eda.pcb_PrimitivePour.getAll();
const g = await eda.pcb_PrimitivePour.get([pours[0].primitiveId]);
const cp = g[0].complexPolygon;
out.cpKeys = Object.getOwnPropertyNames(Object.getPrototypeOf(cp)).concat(Object.keys(cp));
try { out.cpSource = cp.getSource ? cp.getSource() : null; } catch (e) { out.cpSource = String(e); }
out.renamed = (await eda.pcb_Layer.getAllLayers()).filter(l => l.id === 15 || l.id === 16).map(l => l.name);
return out;
