// stepP1: 电源网络拓扑侦察——各电源网对象分布（为内电层分割定界）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
for (const net of ['VBUS', 'VREF_3V3', 'V3', '3V3']) {
  try {
    const r = await eda.pcb_Primitive.findPrimitives({ net });
    const arr = Array.isArray(r) ? r : (r ? [r] : []);
    const byType = {};
    const coords = [];
    for (const it of arr) {
      const t = it.primitiveType || it.type || '?';
      byType[t] = (byType[t] || 0) + 1;
      // 收集坐标样本
      for (const k of ['x', 'y', 'startX', 'startY', 'endX', 'endY', 'centerX', 'centerY']) {
        if (typeof it[k] === 'number') coords.push(k + '=' + Math.round(it[k]));
      }
    }
    out[net] = { count: arr.length, byType };
    // bbox
    if (arr.length) {
      try { out[net].bbox = ser(await eda.pcb_Primitive.getPrimitivesBBox(arr.map(x => x.primitiveId || x.id))); } catch (e) {}
      // 组件级位置：取 pad/line 的坐标范围
      const xs = [], ys = [];
      for (const it of arr) {
        for (const [xk, yk] of [['x', 'y'], ['startX', 'startY'], ['endX', 'endY'], ['centerX', 'centerY']]) {
          if (typeof it[xk] === 'number' && typeof it[yk] === 'number') { xs.push(it[xk]); ys.push(it[yk]); }
        }
      }
      if (xs.length) out[net].range = { x: [Math.round(Math.min(...xs)), Math.round(Math.max(...xs))], y: [Math.round(Math.min(...ys)), Math.round(Math.max(...ys))] };
    }
  } catch (e) { out[net] = 'ERR:' + e.message; }
}
return out;
