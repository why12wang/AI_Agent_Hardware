// stepP14: 重画 V2 moat + 牺牲记录（板外小 POLY 吸收 EOF 截断）→ 双次存盘
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
const v2poly = eda.pcb_MathPolygon.createPolygon([1190, 480, 'L', 1400, 480, 1400, 1920, 1190, 1920, 1190, 480]);
const r1 = await eda.pcb_PrimitivePolyline.create('', 16, v2poly, 20, true);
out.v2 = ser(r1);
await new Promise(r => setTimeout(r, 1500));
// 牺牲记录：板外小方块（不参与铺铜）
const sac = eda.pcb_MathPolygon.createPolygon([3000, 3000, 'L', 3020, 3000, 3020, 3020, 3000, 3020, 3000, 3000]);
const r2 = await eda.pcb_PrimitivePolyline.create('', 16, sac, 20, true);
out.sac = ser(r2);
await new Promise(r => setTimeout(r, 2000));
out.saved = await eda.pcb_Document.save();
await new Promise(r => setTimeout(r, 1500));
out.saved2 = await eda.pcb_Document.save();
return out;
