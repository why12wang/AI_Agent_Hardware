const out = {};
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const segs = [];
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  const seg = { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: Math.round(await s.getState_StartX()*100)/100, y1: Math.round(await s.getState_StartY()*100)/100, x2: Math.round(await s.getState_EndX()*100)/100, y2: Math.round(await s.getState_EndY()*100)/100 };
  seg.len = Math.round(Math.hypot(seg.x2-seg.x1, seg.y2-seg.y1)*10)/10;
  segs.push(seg);
}
function nk(x,y){return Math.round(x*100)/100+','+Math.round(y*100)/100;}
// 围绕 A1 焦点取同组连通子图
const foci = [
  ['BOOT0',2,42,260],['BOOT0',2,42,350],['BOOT0',2,144,260],
  ['GND',1,271.2,370],['GND',1,346,370],['GND',1,349.9,306.7],
  ['GND',2,411.81,910.23],
  ['SWCLK',2,742.52,1396.45],['UART_RX',2,695.27,146.46]
];
const dump = {};
for (const [net,layer,fx,fy] of foci) {
  const key = net+'|'+layer+'@'+fx+','+fy;
  const group = segs.filter(s => s.net===net && String(s.layer)===String(layer));
  const nm = {};
  for (const s of group) { (nm[nk(s.x1,s.y1)]=nm[nk(s.x1,s.y1)]||[]).push(s); (nm[nk(s.x2,s.y2)]=nm[nk(s.x2,s.y2)]||[]).push(s); }
  // 从焦点 BFS
  const start = nk(fx,fy);
  const visited = new Set();
  const stack = [start];
  while (stack.length) {
    const k = stack.pop();
    if (visited.has(k)) continue;
    visited.add(k);
    for (const s of (nm[k]||[])) {
      if (!visited.has(nk(s.x1,s.y1))) stack.push(nk(s.x1,s.y1));
      if (!visited.has(nk(s.x2,s.y2))) stack.push(nk(s.x2,s.y2));
    }
  }
  dump[key] = group.filter(s => visited.has(nk(s.x1,s.y1)) && visited.has(nk(s.x2,s.y2))).map(s => ({ id: s.id, w: s.w, p: [s.x1,s.y1], q: [s.x2,s.y2], len: s.len }));
}
out.dump = dump;
out.dumpCount = Object.keys(dump).length;
return out;
