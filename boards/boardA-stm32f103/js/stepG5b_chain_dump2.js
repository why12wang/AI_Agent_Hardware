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
const foci = [
  ['OSCIN',1,580,340],['OSCIN',1,612.6,437.79],['OSCIN',1,620,405],['OSCIN',1,778,405],
  ['OSCOUT',1,857,513],['OSCOUT',2,628,352],['OSCOUT',2,618,410],
  ['GND',2,94.88,207.48],['GND',2,346.85,207.48]
];
const dump = {};
const seenKeys = new Set();
for (const [net,layer,fx,fy] of foci) {
  const gk = net+'|'+layer;
  const key = gk+'@'+fx+','+fy;
  const group = segs.filter(s => s.net===net && String(s.layer)===String(layer));
  const nm = {};
  for (const s of group) { (nm[nk(s.x1,s.y1)]=nm[nk(s.x1,s.y1)]||[]).push(s); (nm[nk(s.x2,s.y2)]=nm[nk(s.x2,s.y2)]||[]).push(s); }
  const start = nk(fx,fy);
  if (!nm[start]) { dump[key] = 'NODE-NOT-FOUND'; continue; }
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
  const sig = gk + ':' + [...visited].sort().join(';');
  if (seenKeys.has(sig)) { dump[key] = 'SAME-AS-PREVIOUS'; continue; }
  seenKeys.add(sig);
  dump[key] = group.filter(s => visited.has(nk(s.x1,s.y1)) && visited.has(nk(s.x2,s.y2))).map(s => ({ id: s.id, w: s.w, p: [s.x1,s.y1], q: [s.x2,s.y2], len: s.len }));
}
out.dump = dump;
return out;
