// stepP48: 直通孔合并——共线 L1/L2 两段并一段（优先 L1，失败试 L2），删中间孔，DRC 门禁
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const BATCH_OFFSET = 0, BATCH_SIZE = 18;
async function drcN() {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
  await new Promise(r => setTimeout(r, 1300));
  const passed = await eda.pcb_Drc.check(true, false, false);
  if (passed) return 0;
  const d = await eda.pcb_Drc.checkDetailed();
  return (d.violations || []).length;
}
// 目标孔（stepP47 审计结果）
const TARGETS = [
  ['fc8c39a6c1146f73', '3V3'], ['d04ae947098f042d', 'BOOT0'], ['ce98ede28344532b', 'GND'], ['2b5d09bd41522e01', 'KEY1'],
  ['f002349cbde0dc08', 'NRST'], ['753435a1da4f5933', 'NRST'], ['8d2b08a05bd20848', 'OSCIN'], ['cd2ea20690d94333', 'OSCIN'],
  ['7fe140d737d041ad', 'OSCOUT'], ['f13852057907c58f', 'OSCOUT'], ['fb14c18221b9dbe6', 'PA15'], ['cc4836d3edb3bc11', 'PA3'],
  ['730e588458226124', 'PB11'], ['9007ea75280a2aa8', 'PB3'], ['10565475f8482e03', 'PB5'], ['a77c8fd192d3aa83', 'PB9'],
  ['8c1d4b6f33684a0b', 'PC15'], ['1be8b0f7d9249bb0', 'SWCLK'], ['236be5d0e646264b', 'SWDIO'], ['195142695cf6ed4a', 'SWDIO'],
  ['7bdcd06db0d18d14', 'SWDIO'], ['6098ff9ab2673747', 'SWDIO'], ['d56d0141d49ce50e', 'UART_RX'], ['627ff1d773739b77', 'UART_TX'],
  ['30d84fecde932cc7', 'UART_TX'], ['ada8169a96cba2f7', 'UART_TX'], ['5bf173a17f7359b9', 'ULED_K'], ['ea8944dea2c6162d', 'VBUS'],
  ['20496a9cb4d7c8db', 'VREF_3V3'], ['28b4d76aadfee196', 'VREF_3V3'], ['3197923906bc166a', 'VREF_3V3'], ['0111733fed6616df', 'BOOT0'],
  ['0d964db5e86fe316', 'KEY1'], ['0e088dade9f6f5c8', 'PA12'], ['ad676f1fbb9dc0e2', 'OSCOUT']
];
const SEGS = new Map();
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  SEGS.set(id, { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
const out = { merged: [], failed: [] };
const before = await drcN();
out.before = before;
const batch = TARGETS.slice(BATCH_OFFSET, BATCH_OFFSET + BATCH_SIZE);
for (const [vid, net] of batch) {
  try {
    // 孔坐标
    const vo = await eda.pcb_PrimitiveVia.get([vid]);
    if (!vo) { out.failed.push([vid, 'gone']); continue; }
    const vs = vo[0] || vo;
    const vx = await vs.getState_X(), vy = await vs.getState_Y();
    // 找两侧各一条 end 接触段
    let g1 = null, g2 = null;
    for (const g of SEGS.values()) {
      if (g.net !== net) continue;
      for (const [ex, ey] of [[g.x1, g.y1], [g.x2, g.y2]]) {
        if (Math.hypot(ex - vx, ey - vy) < 12 + g.w / 2) {
          if (g.layer === 1 && !g1) g1 = g;
          else if (g.layer === 2 && !g2) g2 = g;
          break;
        }
      }
      if (g1 && g2) break;
    }
    if (!g1 || !g2) { out.failed.push([vid, 'seg-not-found']); continue; }
    const far = (g) => (Math.hypot(g.x1 - vx, g.y1 - vy) < Math.hypot(g.x2 - vx, g.y2 - vy)) ? { x: g.x2, y: g.y2 } : { x: g.x1, y: g.y1 };
    const F1 = far(g1), F2 = far(g2);
    const w = Math.max(g1.w, g2.w);
    let done = false;
    for (const layer of [1, 2]) {
      await eda.pcb_PrimitiveVia.delete([vid]);
      await eda.pcb_PrimitiveLine.delete([g1.id, g2.id]);
      await new Promise(r => setTimeout(r, 120));
      await eda.pcb_PrimitiveLine.create(net, layer, F1.x, F1.y, F2.x, F2.y, w, false);
      await new Promise(r => setTimeout(r, 120));
      const d = await drcN();
      if (d <= before) {
        // 更新缓存
        SEGS.delete(g1.id); SEGS.delete(g2.id);
        out.merged.push([vid, layer]);
        done = true;
        break;
      }
      // 撤销该 layer 尝试
      const kill = [];
      for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
        const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
        const s = o[0] || o;
        if ((await s.getState_Net()) !== net) continue;
        const x1 = await s.getState_StartX(), y1 = await s.getState_StartY(), x2 = await s.getState_EndX(), y2 = await s.getState_EndY();
        const m = Math.min(
          Math.hypot(x1 - F1.x, y1 - F1.y) + Math.hypot(x2 - F2.x, y2 - F2.y),
          Math.hypot(x1 - F2.x, y1 - F2.y) + Math.hypot(x2 - F1.x, y2 - F1.y));
        if (m < 1) kill.push(id);
      }
      if (kill.length) await eda.pcb_PrimitiveLine.delete(kill);
    }
    if (!done) {
      // 还原原状
      await eda.pcb_PrimitiveVia.create(net, vx, vy, 12, 24);
      await eda.pcb_PrimitiveLine.create(g1.net, g1.layer, g1.x1, g1.y1, g1.x2, g1.y2, g1.w, false);
      await eda.pcb_PrimitiveLine.create(g2.net, g2.layer, g2.x1, g2.y1, g2.x2, g2.y2, g2.w, false);
      await new Promise(r => setTimeout(r, 120));
      out.failed.push([vid, 'drc']);
    }
  } catch (e) {
    out.failed.push([vid, 'err:' + String(e).slice(0, 80)]);
  }
}
out.final = await drcN();
if (out.final <= before) out.saved = await eda.pcb_Document.save();
return out;
