// stepB7e: 内省焊盘对象的真实可调用方法
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);

const j1 = await eda.pcb_PrimitiveComponent.get('5f3145f4f133585d');
const pads = j1.getState_Pads();
const pd = pads[0];
const probe = {};
probe.keys = Object.keys(pd);
probe.proto = Object.getOwnPropertyNames(Object.getPrototypeOf(pd) || {}).slice(0, 80);
probe.hasGetStateX = typeof pd.getState_X;
probe.hasToAsync = typeof pd.toAsync;
probe.hasToSync = typeof pd.toSync;
try { const a = pd.toAsync ? pd.toAsync() : null; probe.asyncKeys = a ? Object.keys(a) : null; probe.asyncGetStateX = a ? typeof a.getState_X : null; } catch (e) { probe.asyncErr = String(e); }
try { probe.json = JSON.stringify(pd).slice(0, 500); } catch (e) { probe.jsonErr = String(e); }
return probe;
