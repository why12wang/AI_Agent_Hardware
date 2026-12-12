# 开发日志

> 评审要求自项目启动起保留真实、连续的开发记录（以 Git commit 为主），本文件记录阶段性节点。

## 2026-12-11

- 立项通过审核：AI Agent 赛道，项目名「许愿式硬件开发」。
- 环境确认：嘉立创EDA(专业版) 4.1.128 已安装；`lceda-pro doctor` 返回 ok:true，桥接版本 4.1.128 匹配。
- 仓库初始化：README（含目标验收表）、docs/test-cases.md（T1–T3 用例）就位。
- PortableGit 2.56.1.2 安装并入 PATH，GitHub 首推成功（main，commit bdd1077）。

### 冒烟测试：555 呼吸灯板（官方练习提示词，锂电池供电 + Type-C 充电）

链路全程由 `lceda-pro` CLI 驱动，工程位于 `practice/breath-555/`，逐调用脚本在 `practice/breath-555/js/`，运行证据在 `runs/smoke-555/`：

- 工程创建（.eprj3 落 U 盘项目目录）、器件检索（系统库，21 个器件全部带 LCSC 编号）、放置、布局调整、连线、电源符号、No-Connect、ERC、网表/BOM/PNG 导出，全部走 CLI 完成。
- 电路：TP4056 充电（Type-C 取电，CC1/CC2 各 5.1k 下拉，PROG 1.2k ≈ 1A，CHRG 点灯，TEMP 接 GND 关闭温度检测，CE 接电池高电平使能）+ TLC555 无稳态呼吸驱动（R1 10k / R2 100k / C1 10uF，周期约 1.5s，OUT→R3→S8050 基极，C3 平滑成呼吸效果）。
- ERC 终态：**0 error**，仅 1 条 ATTRMATCHCODE warning（C5/R2/C4，疑似器件属性匹配码，待查）。
- 网表逐脚核对通过：GND 19 脚、VBUS 4 脚、VBAT 10 脚、THR（TRIG+THRES+R2+C1）4 脚、DISCH 3 脚、QBASE 3 脚，与设计一致。

### 踩坑记录（写给后续 Skill 开发）

1. **`sch_SourcePrimitiveComponent.update()` 移动器件会清空 Device/Footprint 绑定**，随后 DRC 报 MISSDEVICE + MISSFOOTPRINT（fatal）。移动后必须用 `replace()` 重新绑定器件型号，否则网表导出为空。
2. **`sch_SourcePrimitiveWire.add()` 不并组**：两个导线组端点坐标重合也不导通；一个引脚点只接纳一个导线组。T 型/星型共点连线会整体悬空（SHOWDANDLING）。正确做法：每个逻辑节点用一条折线（单组），跨节点用组网络名（`add` 的 `net` 参数）或电源符号按网络名合并。
3. **`sch_PrimitiveWire.create()`（画布层）在当前环境直接抛 `create failed!`**，原因待查；`add()` + 网络名方案可完全替代。
4. **网表/BOM/PNG 导出前必须先 `dmt_EditorControl.openDocument` 打开图页标签**，否则 `getNetlistFile` 静默返回空文件。
5. TP4056 数据手册口径：TEMP 直接接 GND = 关闭电池温度检测、充电功能正常；CE 高电平使能、低电平禁止充电。

- 待办：ATTRMATCHCODE warning 定位、Skill 骨架充实、板型 A（STM32F103C8T6 最小系统板）。

## 2026-12-12

### ATTRMATCHCODE 警告清零

- 根因：器件属性 `Name`（匹配码）被写成字面型号（如 `CC0603KRX7R9BB104`），而规范写法是公式 `={Value}`（跟随 Value 显示）。C5/R2/C4 三处因此触发 ATTRMATCHCODE warning。
- 修复：`sch_SourcePrimitiveComponent.get()` 读取整表属性 → 剔除结构保留键（Symbol/Device/Footprint/Unique ID 等，出现在 properties 中会被整次拒绝）→ `Name` 改为 `={Value}` → `update()` 整表提交。
- 结果：**ERC/DRC 0 违例**（violationCount: 0），网表/BOM/PNG 重新导出。BOM 等产物不受影响（Name 仅影响显示）。

### 冒烟测试补完：PCB 全流程（板框→导入→布局→自动布线→DRC→Gerber）

- 板框：2000×1600 mil 矩形，BOARD_OUTLINE（layerId 11）折线。
- 导入：`pcb_Document.importChanges(undefined, true)` 强制导入 21 个器件（含封装与网络），回读网表核对 21 位号齐全（15 个网络、64 焊盘）。
- 布局：功能分区——电源区（J1 Type-C / TP4056 充电）居左、电池区（J2/C6）居中、555 呼吸灯区居右，`pcb_PrimitiveComponent.modify()` 逐件移动（21/21 成功）。
- 自动布线：`pcb_Document.startAutoRouting({ optimization: 2 })`（超高速引擎），轮询 job 至 completed：**18 过孔、229 导线、0 违例、0 未布通**，双层（顶/底层）布线。
- PCB DRC：`pcb_Drc.check()` **通过**（含原理图-PCB 网表一致性比对）。
- 导出：Gerber（zip）、PCB BOM（csv）、坐标文件 PickAndPlace（csv）、板图 PNG，全部入 `runs/smoke-555/`。

### 踩坑记录（续）

6. **ATTRMATCHCODE 的真实含义**：校验器件属性 `Name` 与规范写法的匹配码一致性。库放置/rebind 后 Name 可能是字面型号，统一改 `={Value}` 即可；改属性值用 `update()` 整表提交，`updateAttribute()` 只改属性的显示与位置、不改值。
7. **PCB 器件移动用画布层 `pcb_PrimitiveComponent.modify()` 是安全的**，不存在原理图 `sch_SourcePrimitiveComponent.update()` 清空 Device/Footprint 绑定的问题。
8. **`importChanges` 须传 `force=true`** 才跳过确认框并等待导入完成；导入后要回读器件数与网表核对，不要重复发起导入。

- 待办：Skill 骨架充实（把 step21–step33 的 PCB 链路并入六环节工作流）、板型 A（STM32F103C8T6 最小系统板）、板型 B（高云 FPGA）。

### 板型 A 原理图完成（commit 7edcabb，已推送）

- 工程 `boards/boardA-stm32f103/`：21 器件全部落 LCSC 编号（STM32F103C8T6 / AMS1117-3.3 / 8MHz 晶振 3225 / 阻容 / MicroUSB / 轻触开关 / 1x4 排针），66 条单组桩线按 net 名合并，35 处 NC，**ERC 0 违例**，网表逐脚核对与设计一致。

### 板型 A PCB 全流程完成：DRC 0 违例

- 板框 1800×1600 mil（45.7×40.6mm，满足 ≤50×50mm）；`importChanges(undefined,true)` 导入 21 器件。
- 布局按规范化约束：MCU 居中、4 颗去耦贴 VDD/VDDA 引脚（<3mm）、晶振贴 MCU、MicroUSB/SWD 排针靠板边、电源区（J1→AMS1117→指示）独立分区。
- 自动布线（超高速引擎）后做规范化返工：清线（`clearRouting`）重排一次（C1/C2 焊盘间距、C7/C8/C9 与相邻焊盘间距、J1 板边距），U2/C9/R3 下移腾出 USB 槽孔避让走廊；GND 双层铺铜（`pcb_PrimitivePour` solid，板框内缩 20mil）。
- Micro-USB 外壳 Slot Region 与走线的间距问题是本次主要战场（见踩坑 9–11），最终以「删穿槽孔线段 + 底层 GND 母线 + 过孔 + 安全走廊手布」收口。
- 终态：**PCB DRC 0 违例**（Safe Spacing / No Connection 全清），Gerber、PCB BOM、坐标文件、板图 PNG 四件套入 `runs/boardA-stm32f103/`；.eprj3 工程副本迁入 `boards/boardA-stm32f103/eprj3/`。

### 踩坑记录（续二）

9. **走线与已有图元相交会被原生分割成多段**：`pcb_PrimitiveLine.create` 一条线可能被拆成 2–3 个独立图元，`delete(返回id)` 只删其中一段，其余残段留着会继续报违例/悬空。批量删除按端点坐标匹配全部分段，删完回读核对。
10. **Micro-USB 封装的 Slot Region（外壳固定槽）DRC 间距是 1.18mm(46.5mil)**，但极速布线引擎只按 5.98mil 通用间距避让，会贴着甚至穿过槽孔布 GND/VBUS；引擎日志里 `violations 0` 不代表 DRC 通过。对策：定位违例线段删除；GND 交给铺铜+手布安全走廊（槽孔带下方 y≥370 的横向走廊实测安全）；布局时电源器件之间预留 ≥80mil 走线走廊。
11. **铺铜不计入连通性判定**：铺铜存在时孤立 GND 焊盘仍报 "No Connection"。关键网络必须用走线连通，铺铜只作辅助/屏蔽。`No Connection` 同时会标记悬空线端（删线后的残桩要一并清理）。
12. **焊盘/槽孔几何可读**：`pcb_PrimitiveComponent.getState_Pads()` 返回 `{primitiveId(短id), net, padNumber}`；`pcb_PrimitivePad.get(器件前缀+短id)` 读 x/y/rotation/`pad:['RECT',w,h]`/`hole:['SLOT',w,h]`。槽孔 Slot Region 也走同一入口。
13. **返工组合拳**：`pcb_Document.clearRouting()` 一键清导线+过孔 → `pcb_PrimitiveComponent.modify()` 调位 → `startAutoRouting({optimization:2})` 重布 → `pcb_PrimitivePour.rebuildAllCopperRegions()` 重建铺铜 → DRC。铺铜创建：`pcb_PrimitivePour.create('GND', layer, pcb_MathPolygon.createPolygon(['R',x,y,w,h,0,0]), 'solid', false, name, priority, 10, false)`。

- 待办：板型 B（高云 GW1N-LV1QN48C6/I5 FPGA 最小系统板）、T1–T3 测试实测记录（deepseek+chatgpt）、演示视频、README 完稿（截止 2027-02-12）。
