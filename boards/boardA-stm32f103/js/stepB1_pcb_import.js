// stepB1: 板型A PCB——打开、画板框（1800x1600 mil）、导入原理图变更、回读器件与焊盘范围
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;

const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
if (!tabId) throw new Error('PCB 文档打开失败');
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

// 板框：1800 x 1600 mil（45.7 x 40.6 mm，满足 ≤50x50mm）
const poly = eda.pcb_MathPolygon.createPolygon([0, 0, 'L', 1800, 0, 1800, 1600, 0, 1600, 0, 0]);
const outline = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);

const imported = await eda.pcb_Document.importChanges(undefined, true);
await new Promise(r => setTimeout(r, 2000));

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
    if (xs.length) bbox = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys), padCount: pads.length };
  }
  compList.push({
    id: c.getState_PrimitiveId(),
    ref: c.getState_Designator(),
    x: Math.round(c.getState_X()),
    y: Math.round(c.getState_Y()),
    rot: c.getState_Rotation(),
    bbox
  });
}
await eda.pcb_Document.save();
return { pcbUuid, tabId, outline: outline && outline.getState_PrimitiveId ? outline.getState_PrimitiveId() : String(outline), imported, componentCount: compList.length, components: compList };
