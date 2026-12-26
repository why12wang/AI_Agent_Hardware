// stepP11: 测试 POLY 体持久化（小方块 + 修订 V2 折线）
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const out = {};
function ser(v) { try { return JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x)); } catch (e) { return String(v); } }
// 清理 V2 残桩
try { await eda.pcb_PrimitivePolyline.delete(['df4c050faefd2989']); out.delStub = true; } catch (e) { out.delStub = String(e && e.message ? e.message : e); }
await new Promise(r => setTimeout(r, 500));
// T1 小方块（对照组）
const t1 = eda.pcb_MathPolygon.createPolygon([60, 1700, 'L', 160, 1700, 160, 1800, 60, 1800, 60, 1700]);
const r1 = await eda.pcb_PrimitivePolyline.create('', 16, t1, 20, true);
out.t1 = ser(r1);
await new Promise(r => setTimeout(r, 1500));
// T2 修订 V2（y 收到 1920，避开板边）
const t2 = eda.pcb_MathPolygon.createPolygon([1190, 480, 'L', 1400, 480, 1400, 1920, 1190, 1920, 1190, 480]);
const r2 = await eda.pcb_PrimitivePolyline.create('', 16, t2, 20, true);
out.t2 = ser(r2);
await new Promise(r => setTimeout(r, 2000));
await eda.pcb_Document.save();
await new Promise(r => setTimeout(r, 1500));
await eda.pcb_Document.save();
return out;
