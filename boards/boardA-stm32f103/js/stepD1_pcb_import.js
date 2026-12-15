// stepD1: 板型A PCB 升级——导入 15 个新器件，回读全部器件与 J3/J4 焊盘几何（定板框用）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
if (!tabId) throw new Error('PCB 文档打开失败');
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const imported = await eda.pcb_Document.importChanges(undefined, true);
await new Promise(r => setTimeout(r, 2500));

const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const compList = [];
for (const c of comps) {
  let pads = [];
  try { pads = await c.getAllPins(); } catch (e) {}
  let bbox = null;
  if (pads && pads.length) {
    const xs = [], ys = [];
    for (const pd of pads) {
      const x = pd.getState_X ? pd.getState_X() : pd.x;
      const y = pd.getState_Y ? pd.getState_Y() : pd.y;
      if (typeof x === 'number') xs.push(x);
      if (typeof y === 'number') ys.push(y);
    }
    if (xs.length) bbox = { minX: Math.round(Math.min(...xs)), maxX: Math.round(Math.max(...xs)), minY: Math.round(Math.min(...ys)), maxY: Math.round(Math.max(...ys)), padCount: pads.length };
  }
  compList.push({ id: c.getState_PrimitiveId(), ref: c.getState_Designator(), x: Math.round(c.getState_X()), y: Math.round(c.getState_Y()), rot: c.getState_Rotation(), bbox });
}
// J3/J4 焊盘细节（pad 尺寸与孔）
const detail = {};
for (const c of comps) {
  const ref = c.getState_Designator();
  if (ref !== 'J3' && ref !== 'J4') continue;
  let pads = [];
  try { pads = await c.getAllPins(); } catch (e) {}
  detail[ref] = pads.slice(0, 3).concat(pads.slice(-2)).map(pd => ({
    x: pd.getState_X ? Math.round(pd.getState_X()) : pd.x,
    y: pd.getState_Y ? Math.round(pd.getState_Y()) : pd.y,
    pad: pd.pad, hole: pd.hole, padNumber: pd.padNumber, json: (() => { try { return JSON.stringify(pd).slice(0, 300); } catch (e) { return 'nojson'; } })()
  }));
}
await eda.pcb_Document.save();
return { pcbUuid, imported, componentCount: compList.length, components: compList, headerDetail: detail };
