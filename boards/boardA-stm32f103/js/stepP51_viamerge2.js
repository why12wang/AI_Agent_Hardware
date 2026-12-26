// stepP51: 直通孔合并（加固版）——异常安全：任何中途异常都强制还原，drcN 带重试
const p = await eda.dmt_Project.getCurrentProjectInfo();
const pcbUuid = p.data[0].pcb.uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
await eda.dmt_EditorControl.waitForDocumentReady(tabId);
await eda.dmt_EditorControl.activateDocument(tabId);
const BATCH_OFFSET = 0, BATCH_SIZE = 12;
async function drcN() {
  for (let i = 0; i < 3; i++) {
    try {
      await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
      await new Promise(r => setTimeout(r, 1100));
      const passed = await eda.pcb_Drc.check(true, false, false);
      if (passed) return 0;
      const d = await eda.pcb_Drc.checkDetailed();
      if (d && d.violations) return d.violations.length;
    } catch (e) { await new Promise(r => setTimeout(r, 400)); }
  }
  return 9999; // 检查失效按最坏处理
}
async function killSegByGeom(net, F1, F2) {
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
const TARGETS = [
  ['3V3', 358.7, 544.1], ['BOOT0', 1150, 156.3], ['GND', 1494.5, 739], ['KEY1', 465, 1376.8],
  ['NRST', 224.8, 1030.3], ['NRST', 506.3, 685.8], ['OSCIN', 342.9, 1097.2], ['OSCIN', 317.3, 990.9],
  ['OSCOUT', 1748.4, 1427.9], ['OSCOUT', 1703.1, 939.8], ['PA15', 435.4, 1536.2], ['PA3', 1022, 691.7],
  ['PB11', 1403.9, 1116.9], ['PB3', 1590.9, 989], ['PB5', 1199.2, 1179.9], ['PB9', 1508.3, 1038.2],
  ['PC15', 687.4, 1052], ['SWCLK', 1002.4, 1345.3], ['SWDIO', 329.1, 1607.1], ['SWDIO', 571.3, 1607.1],
  ['SWDIO', 663.8, 1544.1], ['SWDIO', 715, 1492.9], ['UART_RX', 1435.4, 339.4], ['UART_TX', 604.7, 1524.4],
  ['UART_TX', 218.9, 1426], ['UART_TX', 366.5, 469.3], ['ULED_K', 504.3, 1630.7], ['VBUS', 1309.4, 1349.2],
  ['VREF_3V3', 474.8, 683.9], ['VREF_3V3', 1335, 1203.5], ['VREF_3V3', 1049.6, 1203.5], ['BOOT0', 144, 215],
  ['KEY1', 972.8, 575.6], ['PA12', 711, 1158.3], ['OSCOUT', 1592.9, 835.4]
];
// 全量过孔坐标表（重开后 id 全变，按坐标动态解析）
const VIAIDX = new Map();
for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
  const s = o[0] || o;
  VIAIDX.set(id, { net: await s.getState_Net(), x: await s.getState_X(), y: await s.getState_Y() });
}
const SEGS = new Map();
for (const id of await eda.pcb_PrimitiveLine.getAllPrimitiveId()) {
  const o = await eda.pcb_PrimitiveLine.get([id]); if (!o) continue;
  const s = o[0] || o;
  SEGS.set(id, { id, net: await s.getState_Net(), layer: await s.getState_Layer(), w: await s.getState_LineWidth(), x1: await s.getState_StartX(), y1: await s.getState_StartY(), x2: await s.getState_EndX(), y2: await s.getState_EndY() });
}
const out = { merged: [], failed: [], trace: [] };
const before = await drcN();
out.before = before;
if (before >= 9999) { out.abort = 'drc-unavailable'; return out; }
const batch = TARGETS.slice(BATCH_OFFSET, BATCH_OFFSET + BATCH_SIZE);
for (const [net, tx, ty] of batch) {
  let g1 = null, g2 = null, vx = 0, vy = 0, F1 = null, F2 = null, vid = null;
  try {
    // 按坐标解析当前 id
    for (const [id, v] of VIAIDX) {
      if (v.net === net && Math.hypot(v.x - tx, v.y - ty) < 1) { vid = id; vx = v.x; vy = v.y; break; }
    }
    if (!vid) { out.failed.push([net + '@' + tx + ',' + ty, 'gone']); continue; }
    out.trace.push([vid, 'resolved']);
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
    out.trace.push([vid, 'segs:' + (g1 && g1.id) + '/' + (g2 && g2.id)]);
    const far = (g) => (Math.hypot(g.x1 - vx, g.y1 - vy) < Math.hypot(g.x2 - vx, g.y2 - vy)) ? { x: g.x2, y: g.y2 } : { x: g.x1, y: g.y1 };
    F1 = far(g1); F2 = far(g2);
    const w = Math.max(g1.w, g2.w);
    out.trace.push([vid, 'pre-del']);
    let done = false;
    // 先一次性删孔与两段，候选循环内只做候选建/删（层 × 线宽 4 组合）
    await eda.pcb_PrimitiveVia.delete([vid]);
    await eda.pcb_PrimitiveLine.delete([g1.id, g2.id]);
    await new Promise(r => setTimeout(r, 100));
    const wMax = Math.max(g1.w, g2.w), wMin = Math.min(g1.w, g2.w);
    const tries = [];
    for (const layer of [1, 2]) { tries.push([layer, wMax]); if (wMin !== wMax) tries.push([layer, wMin]); }
    let lastErr = '';
    for (const [layer, w] of tries) {
      await killSegByGeom(net, F1, F2); // 幂等清理上一轮候选
      await eda.pcb_PrimitiveLine.create(net, layer, F1.x, F1.y, F2.x, F2.y, w, false);
      out.trace.push([vid, 'merged-created-L' + layer + '-w' + w]);
      await new Promise(r => setTimeout(r, 100));
      const d = await drcN();
      if (d <= before) {
        SEGS.delete(g1.id); SEGS.delete(g2.id);
        out.merged.push([vid, layer]);
        done = true;
        break;
      }
      try {
        const dd = await eda.pcb_Drc.checkDetailed();
        if (dd && dd.violations && dd.violations.length) {
          const v0 = dd.violations[0];
          lastErr = 'L' + layer + '-w' + w + ':' + (v0 ? (v0.errorType || v0.type || 'v') : 'v') + '×' + dd.violations.length;
        }
      } catch (e3) { }
      await killSegByGeom(net, F1, F2);
    }
    if (!done) {
      await eda.pcb_PrimitiveVia.create(net, vx, vy, 12, 24);
      await eda.pcb_PrimitiveLine.create(g1.net, g1.layer, g1.x1, g1.y1, g1.x2, g1.y2, g1.w, false);
      await eda.pcb_PrimitiveLine.create(g2.net, g2.layer, g2.x1, g2.y1, g2.x2, g2.y2, g2.w, false);
      await new Promise(r => setTimeout(r, 100));
      out.failed.push([vid, 'drc:' + (lastErr || '?')]);
    }
  } catch (e) {
    // 强制还原
    try {
      if (F1 && F2 && g1 && g2) {
        await killSegByGeom(net, F1, F2);
        let have = false;
        for (const id of await eda.pcb_PrimitiveVia.getAllPrimitiveId()) {
          const o = await eda.pcb_PrimitiveVia.get([id]); if (!o) continue;
          const s = o[0] || o;
          if ((await s.getState_Net()) === net && Math.hypot(await s.getState_X() - vx, await s.getState_Y() - vy) < 3) { have = true; break; }
        }
        if (!have) await eda.pcb_PrimitiveVia.create(net, vx, vy, 12, 24);
        await eda.pcb_PrimitiveLine.create(g1.net, g1.layer, g1.x1, g1.y1, g1.x2, g1.y2, g1.w, false);
        await eda.pcb_PrimitiveLine.create(g2.net, g2.layer, g2.x1, g2.y1, g2.x2, g2.y2, g2.w, false);
      }
      out.failed.push([vid, 'err:' + String(e).slice(0, 60)]);
    } catch (e2) {
      out.failed.push([vid, 'restore-failed:' + String(e2).slice(0, 60)]);
    }
  }
}
out.final = await drcN();
if (out.final <= before) out.saved = await eda.pcb_Document.save();
return out;
