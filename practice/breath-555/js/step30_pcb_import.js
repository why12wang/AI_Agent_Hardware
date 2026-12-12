// step30: 打开 PCB -> 画板框 -> 导入原理图变更 -> 回读器件与网表
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;

// 1. 打开并激活 PCB
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
if (!tabId) throw new Error('PCB 文档打开失败');
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

// 2. 板框：2000 x 1600 mil 矩形（BOARD_OUTLINE = 11）
const poly = eda.pcb_MathPolygon.createPolygon([0, 0, 'L', 2000, 0, 2000, 1600, 0, 1600, 0, 0]);
const outline = await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);

// 3. 从原理图导入变更（force 跳过确认并等待完成）
const imported = await eda.pcb_Document.importChanges(undefined, true);

await new Promise(r => setTimeout(r, 2000));

// 4. 回读器件与网表
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const compList = comps.map(c => ({
  id: c.getState_PrimitiveId(),
  ref: c.getState_Designator(),
  x: c.getState_X(),
  y: c.getState_Y(),
  rot: c.getState_Rotation()
}));
let netSummary = null;
try {
  const nl = JSON.parse(await eda.pcb_Net.getNetlist());
  netSummary = {
    componentCount: Object.keys(nl.components ?? {}).length,
    refs: Object.values(nl.components ?? {}).map(e => e.props && e.props.Designator).sort()
  };
} catch (e) { netSummary = 'ERR:' + String(e); }

await eda.pcb_Document.save();
return {
  pcbUuid,
  tabId,
  outline: outline && outline.getState_PrimitiveId ? outline.getState_PrimitiveId() : String(outline),
  imported,
  componentCount: compList.length,
  components: compList,
  netSummary
};
