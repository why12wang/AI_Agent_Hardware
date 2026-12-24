// 探测 pad 对象可用状态方法 + 拿 U1 焊盘几何
const out = { proto: Object.getOwnPropertyNames(Object.getPrototypeOf(eda.pcb_PrimitivePad)) };
const ids = await eda.pcb_PrimitivePad.getAllPrimitiveId();
out.total = ids.length;
const sample = await eda.pcb_PrimitivePad.get([ids[0]]);
const s = sample[0] || sample;
out.keys = Object.keys(s);
const vals = {};
for (const k of Object.keys(s)) {
  try { const v = s[k]; if (typeof v !== 'function') vals[k] = v; } catch (e) {}
}
out.vals = vals;
// 尝试常见 getter
const tries = {};
for (const m of ['getState_X', 'getState_Y', 'getState_CenterX', 'getState_CenterY', 'getState_PinX', 'getState_PinY', 'getState_Position', 'getState_Net', 'getState_Layer', 'getState_Width', 'getState_Height', 'getState_Shape', 'getState_HoleRadius', 'getState_ComponentId', 'getState_PinNumber', 'getState_PrimitiveComponent']) {
  try { const v = await s[m](); tries[m] = (v && v.x !== undefined) ? [v.x, v.y] : v; } catch (e) { tries[m] = 'ERR'; }
}
out.tries = tries;
return out;
