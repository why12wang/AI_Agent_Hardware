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

## 2026-12-15 板型A 升级：五项附加规范落原理图（v2，ERC 0）

- 去重判定（“别整重复了”）：PC13 指示灯=已有 LED2、复位键=已有 SW1、MicroUSB=已有 J1，均不重复添加；新增 15 个器件：CH340C（U3，串口转接+一键下载）、USBLC6-2SC6（U4，USB TVS）、TL431ACDBVRE4（U5，ADC 基准）+ R5 220R/R6 3.3k/R7 10k/C10、S8050×2（Q1/Q2）+ R9/R10（一键下载管）、SW2+R8（用户按键挂 PA0）、2.54-1*20×2（J3/J4 全 GPIO 排针）、C11（CH340 V3 去耦）。
- 一键下载拓扑：RTS#→R9→Q1→拉 BOOT0；DTR#→R10→Q2→拉 NRST；Q1/Q2 发射极接地。CH340N 无 DTR#，**换型 CH340C**（16 脚）后补齐。
- USB 数据链：J1.D+/D- → USBLC6 通道（1/6=D+，3/4=D-，5=VBUS，2=GND）→ CH340C UD+/UD-，同名网合并。TL431 基准：VBUS→R5→VREF_3V3（U5 阴极），R6/R7 分压出 VREF_ADJ 进 REF 脚，C10 滤波；**U1.VDDA 与 C6 从 3V3 改挂 VREF_3V3**（removePinWires 后重接）。
- 全 GPIO 引出：37 路 GPIO+3V3/GND/VBUS 分两排 1x20（J3：PA0–PA15+PB0–PB3；J4：PB4–PB15+PC13–15+PD0/1+电源），PA9/PA10 并入 UART_TX/RX、PA13/14 并入 SWDIO/SWCLK、PC13 并入 ULED_K。
- 工程量：解除 34 处旧 NC、新增 9 处 NC（CH340 未用脚/TL431 空脚，J1.ID 保留）、118 条单组桩线；导线总数 66→182。ERC **0 违例**，网表逐脚核对通过（netlist-v2-protel2.txt）。

### 踩坑记录（续三）

14. **`sch_SourcePrimitiveComponent.replace()` 引脚号集合不一致会被拒**（REPLACE_REJECTED，如 CH340N 8 脚换 CH340C 16 脚）；换不同引脚数器件用 `remove()` + `add()`，新旧 primitiveId 会变，后续连线/属性脚本要用新 id。
15. **ATTRMATCHCODE 两种处方**：阻容类 Name 改 `={Value}` 即清；器件模板自带 `={Manufacturer Part}` 的（三极管/IC）不要动 Value，Name 保持/改回 `={Manufacturer Part}` 才是根治——试过 `={Value}`、改 Value 为编号、Name 写字面值均无效（stepC5/C6/C8 三轮试验记录在案）。
16. **解除 NC**：`sch_SourcePin.setNoConnect({primitiveId, pinId, noConnect:false})` 幂等可逆；改接前先解除 NC 再加桩线。`sch_SourcePrimitiveWire.removePinWires({primitiveId, pinId})` 可精确删除某引脚全部走线，适合“同一引脚改网名”场景。

- 待办：板型A 升级 PCB（导入 15 新件、板框可能需扩、重布线 DRC 0）、板型 B、T1–T3 实测、演示视频、README 完稿。

### 补记（同日）：排针改型 1x20×2 → 1x16×2 + 1x8

- 1x20 排针焊盘跨距 1900mil（含焊盘 1963mil），放进申报上限 50×50mm（1968mil）板框后两侧只剩 2.5mil，无法满足板边距规则且不可制造；改型为 **J3=PZ2.54-1*16（PA 口）、J4=PZ2.54-1*16（PB 口）、J5=2.54-1*8（PC/PD+电源）**，单排跨距 1563mil，左右/底边放置余量充足，40 路引出定义不变。
- 系统库无 `2.54-1*16` 直针名（add 报 DEVICE_NOT_FOUND），检索命中 `PZ2.54-1*16` 顶替；`2.54-1*8` 有直针。**系统库 search 索引不全**（如 `2.54-1*8` 可 add 但搜不到），选型时以 add 试放为准。
- ERC 现象确认：**单引脚网络的桩线悬空端会报 SHOWDANDLING（$1N* 自动网名）**，网络补齐第二端即自动清零（27 条报警在 J3/J4 落位后归零）。
- 原理图 v3 终态：38 器件、ERC **0 违例**，netlist-v3-protel2.txt 40 路排针逐脚核对通过。

## 2026-12-15 板型A 升级 PCB：38 件布局布线 + DRC 清零（v3 收口）

- 导入与板框：stepD1/D2 importChanges 引入 15 个新件（38 件终态），板框 1950×1950mil（50×50mm 内）。极速引擎自动布线 2004 段/194 过孔/53 网络 + GND 双层铺铜，首轮 DRC 47 条违例。
- 五轮返工（stepD5–D10）：①按 24mil 焊盘间距/46.5mil 板边距全量重排 38 件→30 条；②挪 C8/C2/Y1/C3/SW2→10 条；③C1/C2 立式化（rot90）拉开晶振区→8 条（全部集中在 Micro-USB 槽孔带）；④删穿槽孔线段 11 条，GND/VBUS 手工改道（此后 DRC 从未再点名）；⑤BOOT0 跨墙改走层2 左侧走廊，三轮微调（y=245 走廊撞 e47 焊盘孔→y=260 撞 J3 焊盘列→y=350 终态）后 **DRC 0 违例**。
- 收口产物（runs\boardA-stm32f103\）：boardA-v3-gerber.zip、boardA-v3-pcb-bom.csv、boardA-v3-pnp.csv、boardA-v3-pcb.png；工程已 save。commit 链 db1e240 之后补推 stepD1–D11 脚本与证据 JSON。

### 踩坑记录（续四）

17. **checkDetailed 报告的 d/c 单位是 0.254mm（10mil）单位，不是 mm**：报告 c=0.598 对应规则 0.152mm（6mil 铜间距）、c=1.18 对应 0.3mm（槽孔）、c=0.693 对应 0.176mm（孔到线）。规则本来就是嘉立创合理值，**勿改规则**，违例都是真实小尺度碰撞；按 ×0.254 换算成 mm 再判。
18. **过孔 create(net,x,y,12,24) 的外径是 24mil（半径12）不是 12**：按半径 6 估算间距会差一半。与走线/焊盘的安全距离要按「12+对方半宽/半径+6mil」算。
19. **Micro-USB 屏蔽脚（e46/e47）的焊盘+孔比想象中大**：焊盘底沿约 y=244、孔 r31.5，y=245 的走廊会被 d=0 直接命中；TH 孔挡两层，层2 绕行同样要让。J3 排针焊盘列 x=42（y≥400），左侧走廊纵向只能走 x=42 且 y≤350。
20. **BOOT0 这类跨墙网络的正确走法**：J1 区域层1 被 UART_RX 阶梯+屏蔽脚封死，层2 走廊也要在「e47 孔 ↔ e45 槽 ↔ J3 焊盘列」三面夹缝里穿；可行终态=via(146,350)→L2 y=350→x=42→y=260→(144,260)→via(144,215)→L1 接回 (148,182)。

## 2026-12-16 布线规范化整工：晶振环改道 + 电源/地线宽阶梯（v3.1，DRC 0）

- 晶振环整改（stepE1–E8）：OSCIN 核心 U1.5↔Y1↔C1 全 L1 零过孔（绕 VBUS via 与 GND via 走 y=405 走廊），排针引出分支改从 C1 焊盘 tap，不再横穿晶振环；OSCOUT 核心 C2↔Y1 因 U1 顶部扇出（PA1 阶梯/DTR 墙/VREF 过孔）封死所有 L1 通路，采用「L2 绕 U3 焊盘排下方→(840.9,422) 单过孔→e13/e14 焊盘夹缝 L1 链」，过孔 2→1。核心环 U1↔Y1 两侧均零过孔，夹缝段复用自动布线验证过的逐点坐标。
- 线宽阶梯整改（stepE9–E12）：GND/VBUS/3V3/VREF_3V3/V3 共 564 段批量加宽 20mil，违例冲突段按“按电流/几何受限”自动回退 10/6/5mil 并逐轮复检，最终分布 GND 146 段@20、VBUS 38@20、3V3 63@20、VREF 30@20、V3 7@20，余量不足段保留 10/6/5mil（USB VBUS 500mA 按电流豁免）。
- 收口：DRC **0 违例**；四件套 boardA-v31-gerber.zip / boardA-v31-pcb-bom.csv / boardA-v31-pnp.csv / boardA-v31-pcb.png 已导出。全板过孔 230→226，晶振网 OSCIN 8→6、OSCOUT 10→8（余下均在排针引出链）。

### 踩坑记录（续五）

21. **同网络不查间距**：走线贴自己网络的焊盘/走线不会报违例（OSCOUT 线贴 e15 焊盘角 0.46mil 也合法），异网络焊盘角按“边到边 ≥6mil、量到角点”计。穿焊盘夹缝（如 e13/e14 与 e14/e15 之间 19.8mil 缝）要按角点距离逐点验算，别按边距估。
22. **`pcb_PrimitiveLine.modify(id,{lineWidth})` 只改线宽不动坐标，id 不变**；批量改宽后 DRC 报的 obj id 与改前一致，可安全回退。但回退要以“当前违例里的 id”为准重新判定——曾因集合剔除逻辑漏掉二次冲突段，遗留 37 条假死锁。
23. **盲走直线必撞墙**：L1/L2 每条走廊都要先探全图元（含 TH 孔半径 12 的过孔 keep-out = 23mil、SMD 焊盘角、他网阶梯墙）；本次晶振改道 5 轮返工全部源于“没探 U3 焊盘排/OSCIN 阶梯/DTR 斜墙”。工程上“晶振不打孔”若被扇出墙堵死，应取最短单过孔方案并如实记录，而不是硬凑。


## 2026-12-19 线形整改第一阶段（stepG 阶段，DRC 门禁重布框架）

- **回滚×2 + 重载配方固化**：增量"合并/倒角"三次失败后（stepF4/F7 段数校验 1814->1819 中止），改为 git checkout 回滚 + closeDocument→等2.5s→openDocument→waitForDocumentReady→activateDocument 重载，干净 v3.1（1902 段）可靠恢复。
- **stepG6 教训**：整段重布的间距验算（clearOk）障碍模型漏了 J1 USB 的 Slot Region 槽孔，导致新线贴槽孔、DRC 3 条违例。槽孔焊盘 getState_Pad 返回 undefined，几何要从 eprj3 文件的 hole/defaultPad 字段取。
- **stepG7 教训**：①DRC 门禁基线写死（比初始值而非当前值）导致坏方案被误收；②未探明的障碍又撞三次（U3 焊盘排 y=300、(362,842)/(379,860) 走线）——规则 23（先探照灯再走线）再度验证；③回退后偶发残留垃圾段，回退必须以 DRC 复核收尾。
- **stepG8~G10 落定**：BOOT0 改 45° 折线 Z（7 段，绕开 J1 槽孔 e45）、GND1 屏蔽腿改 w10 双 45° 绕行（5 段）、W1 残余两处改宽、GND T 节点微缝闭合。DRC 全程 0，1803 段。
- **校验器修正（非放宽阈值）**：节点合并容差 0.1mil（微缝拆点导致假弯折）；分支节点（度≥3）不判 A1（T 分支≠弯折）。修正后三查基线：W1=4、A1=11、B1 短段 120/密集 60——均为真实违例，下阶段逐链清。

## 2026-12-22 stepH/stepI：晶振环重布 + A1 清零

- stepH1 四焦点区全障碍探测存档（363 段/41 焊盘/36 过孔 → stepH1_zone_probe.json），"先探照灯再走线"再次验证。
- stepI1～I5（DRC 门禁整组重布 + 自动回退）：OSCIN 折叠链去折（T 型收在 (620,405)）、OSCOUT 晶振环 L1 三段重走（经 x=854 走廊避开 e14 GND 焊盘）、OSCOUT L2 绕 C1 焊盘/VBUS 走廊重走、C1/C2 锯齿残桩清除。
- 校验器升级：A1 增加焊盘/过孔节点豁免（分支/换层节点非线体弯折），B1 短段改组内判定 + 链端/焊盘/过孔引出段豁免（<5mil 残桩仍违规）。SKILL A1 条目同步补充该豁免口径。
- 教训：① `pcb_PrimitiveLine.create` 必须 8 参 `(net, layer, x1, y1, x2, y2, w, false)`，5 参调用会产生无网络线段（No Connection）或直接抛错；② invoke 输出偶发吞掉，用 `2>&1 | Out-String` 重试可拿回；`saveFileToFileSystem` 传字符串报 Blob 错误，结果用 return 值回收；③ 45° 转向的"内角"要按端点向量夹角算，135° 转向=内角 135° 合规、折返内角 45° 违规——stepI5 修掉自造的 (565.95,422.05) 发夹。
- 当前态：1794 段、DRC 0、W1=0、A1=0；B1 余 120 短段 + 60 密集区（3V3/BOOT0/DTR/GND 电源网锯齿），为下一阶段"电源网重建"的主战场。

## 2026-12-22 stepJ：B1 电源/信号网重建开工（DTR 清零、3V3 两大锯齿链重建）
- stepJ1（4 组，DRC 全程 0）：DTR-A10 晶振区 8 段锯齿 → 2 段（45° 长对角 + y=443.7 直线）；DTR-A11 Q2B 焊盘区 6 段碎步 → 3 段（45°-横-45° 绕 Q2B 焊盘下方，终点直落 DTR 焊盘）；删 U3 DTR 焊盘 0.83mil 尾巴（终点已在焊盘内）；3V3-A1 LED 区 6 段锯齿 → 4 段（竖-45°-横-45° 绕 GND 过孔 (266.14,800)，避开 GND 折线）。**DTR 网短段/密集弯折全部清零。**
- stepJ2（1 组，DRC 0）：3V3-A6 R2e L2 12 段锯齿（20–35mil 小碎步）→ 4 段（过孔横线 → 45° 平移折 y=920.08→933.86 → 横线 → 45° 收到 (1114.56,918.11)），绕开 R2 焊盘 (1379.7,950)/(1320.3,950) 与 PB10/PB9 走线。
- 三查现状：1774 段，W1=0、A1=0、DRC 0；B1 短段 120→约 106，密集 60→约 50（DTR 与 A1/A6/A10/A11 清出）。
- 待决：B1 短段阈值 max(20mil, 3×线宽) 对 w20 电源分支不自洽（47mil 总长的 via→焊盘分支无论怎么分段都违规、53mil 段被判"过短"），已向用户提出阈值修正案，等拍板后统一收口。

## 2026-12-24 stepJ3–J7：NRST 蛇形攻坚 + B1 阈值修订落地
- B1 短段阈值经用户拍板改为 max(12mil, 1×线宽)（原 max(20mil,3×线宽) 对 w20 短电源分支不自洽），SKILL 与校验脚本同步；校验器计数修正（原 120/60 是输出截断上限，实测 478 短段/517 密集点，修正后真实计数）。
- stepJ3：NRST 上段（via 506.3,685.83 → 340.94,788.19）16 段碎步 → 4 段，下段 4 段 → 2 段；stepJ4 修 W1 回归（线宽切换挪到过孔节点、全链 w5）。
- stepJ4 右上段第一次重铺失败：新 45° 对角贴近 R10(0603) 焊盘角（净距 3.6mil < 6）被 DRC 门禁拦下并回退；**回退后发现 EDA 把共线段合并/拆分，残留重叠碎片（同网重叠 DRC 不报）**，用 stepJ6 全量导出定位后 stepJ7 删 13 段重建 3 段清场（走廊走 R10 焊盘下 y=478 与 GND 链之间）。
- 教训补记：① 0603 焊盘按 31.5×35.4mil 矩形算净空，45° 对角距焊盘中心 ≥35mil 才稳；② 操作回退后必须导出区域几何核查同网重叠，DRC 对同网重叠无感；③ 共线相邻段会被 EDA 合并，设计/回滚脚本不能再按"原段表"逐条对应。
- 三查现状：1752 段，W1=0、A1=0、DRC 0；b1Short 462、b1Dense 489（NRST 密集点 14→4，其中 R3 焊盘走廊一处 4 拐点为几何强制，待逐条豁免记录）。

## 2026-12-24 stepK：板型 A 由双层升级为四层（用户拍板：核心板必须四层）
- 依据：双层布线绕线严重、密集区被迫蛇形碎步（B1 残留 462 短段/489 密集点多为被迫绕线），用户明确"核心板一定要画四层，直接改四层"。
- 叠层：L1 信号 / L2=Inner1(id 15) GND 平面 / L3=Inner2(id 16) 3V3 平面 / L4 信号；`pcb_Layer.setTheNumberOfCopperLayers(4)` 启用内层，`pcb_Layer.modifyLayer` 改名 GND Layer / 3V3 Layer。
- 内层平面：`pcb_PrimitivePour.create` 整板铺铜（GND_IN1、3V3_IN2，矩形 20..1910），complexPolygon 必须复用现有 pour 的对象（传裸对象字面量报 "complexPolygon.getSource is not a function"）。rebuildAllCopperRegions + DRC = 0，已存盘。
- 注意：`getStackup()` 物理叠层表暂不显示内层（physAll 为空，未配置物理叠层配置），不影响 4 层铜层与 Gerber 导出；制造前可补物理叠层参数。
- SKILL 叠层规则改为核心板一律 4 层（含嘉立创 EDA API 落地配方）。

## 2026-12-24 stepL：四层后线形整改继续——SWDIO U1 左扇出蛇形清零
- stepL0–L3 探清 U1 扇出区几何（L2 障碍=PA6 对角墙 sum1670、PB6 过孔 (872.44,845.27)、PB6 对角；焊盘坐标可直接用 pcb_PrimitivePad.get 取 x/y/pad）。
- stepL4：SWDIO 14 段碎步（密集度最高 13-14 拐/120mil）→ 4 段干净走线（45°→x=850.5 竖直走廊→45° 落点）+ 分支 F1 延长到新 T 节点；全走廊 w5，线宽切换留在过孔节点。
- 宽度切换避 W1 技法沿用：目标端 24f2e0e4 起点右移 1.97mil（884.25,805.9）保持铜搭接但不形成裸节点。
- 结果：DRC 0 保持，W1=0/A1=0，b1Short 462→451、b1Dense 489→477，SWDIO 最大密集度 14→6。

## 2026-12-26 stepL6/L8/L14：SWDIO 按序清线——长蛇、右上折线、中段折线三簇重建
- stepL6 长蛇（via 1183.46,1002.75→921.65,933.86）：10 段台阶 → 4 段（H y=990.94 →45°→ H y=979.4 →45° 落 921.65,933.86），DRC 0。
- stepL8 右上折线（1285–1453, 622–666）：7 段 8 拐 → 5 段 4 拐（V x=1285.82 →45° 入 y=666.14 走廊 →45° 长对角 x+y=2022.83 → H y=622.83）。避 VBUS 过孔 (1309.45,638.58) 净空 23、PB7 对角 x+y=2046.46 净空 13.5、PB7 过孔 (1425.59,646.45) 净空 23。DRC 0。
- stepL10/L14 中段折线（884–1000, 729–806）：第一版被 **探框外漏掉的 PB8 过孔 (931.49,825.59)** 拦下（探测框 y<820 漏掉 y=825.6 的过孔 → H y=805.9 距过孔 19.7 < 23，DRC 2 违规）；stepL14 改 M1–M5 走廊（H y=805.9 止于 915 →45°→ H y=797.28 →45°→ V x=974.8 → 接原 45° 落 (1000.39,729.13)）通过，DRC 0。
- **教训**：探测框必须放大或按"过孔全量坐标"筛，框边界截断会漏关键过孔；重布脚本必须带"违规即回退旧几何"分支（stepL14 模板）。
- 三查现状：1734 段，W1=0、A1=0、DRC 0；b1Short 451→444、b1Dense 477→463。SWDIO 残留密集点：J3 排针区 (189–225, 1611–1635) 5 处（簇④待清）、(882,883) F1 接头 1 处、新走廊内 4–5 拐窗口（几何强制，待豁免复核）。

## 2026-12-26 stepL15–L17：SWDIO J3 排针角阶梯拉直（簇④完成）
- 宽探（60–365 × 1575–1735）确认该角 L2 无障碍（PA12/SWCLK 均在 L1），可大幅拉直；两端锚点=焊盘 (70,1700) J3 pin14 与过孔 (329.13,1607.08)。
- stepL17：9 段阶梯（含 3 段 <6mil 碎步）→ 2 段（45° 长对角 (70,1700)→(162.92,1607.08) + 水平长直到过孔），仅 1 拐，DRC 0，回退分支未触发。
- 三查现状：1727 段，W1=0、A1=0、DRC 0；**SWDIO 短段清零**，b1Short 444→441、b1Dense 463→458。SWDIO 仅余 9 个密集点（右上走廊 4 处、中段走廊 4 处、(882,883) F1 接头 1 处），前两组为过孔/对角墙净空强制的 4–5 拐走廊，待豁免清单复核；(882,883) 待下一轮。

## 2026-12-26 stepM：电源平面优先重构（GND 打孔阶段完成，3V3 与删线待续）
- 依据 Experience「pcb-4layer-power-plane-vias」：用户否定"双层时代长走线网络"遗留，要求 GND/3V3 焊盘就近打孔直下对应平面层。
- **API 探明**：`pcb_PrimitiveVia.create(net, x, y, holeDiameter, diameter)`——**孔径在前**（传反报"外径必须大于孔径"）；标准孔 12/24。pour 对象属性：`pourFillMethod=solid`、`preserveSilos=false`、`pourName`。
- **DRC 不查断网（实测）**：删除焊盘唯一引出后 DRC 仍 0 分——删线阶段的连通性安全必须自建图检查兜底，不能信 DRC 门禁。
- **净空扫描器**（stepM4/M7）：过孔对异网走线中心距 ≥18+w/2、对异网过孔 ≥30(后收紧32)、对异网焊盘 ≥18+对角半径；引出线 w10 对异网走线 ≥11+w/2。同网走线不算障碍（这是 GND 比 3V3 好落孔的关键）。
- **成果**：GND 焊盘共 20 个就近打孔下内层1 平面（15+5，含 C3/C4/C5/C6/C7/C8/C9/C10/LED1/R2/R7/R8/U2/U3/U5/Q1/Q2/J1 等），逐对 DRC 门禁全绿。6 个直插焊盘天然穿平面跳过。
- **8 个硬骨头未落孔**（U1 四个 VSS 脚、Y1 两个 GND 焊盘、C5 GND、U4 GND）：扇出/晶振区 170mil 内无净空点，连链末端落孔也失败；处理策略=其现有引出链暂留（或待信号扇出清理后再补孔），收口时列入豁免复核。
- **3V3 卡点**：C3/C4/C5 等贴片电源脚 115mil 内无净空点，主因是 GND 老走线挡路——GND 删线后再重扫。
- 待续：① GND 老走线删除（keep-set=新引出 stub + 8 个硬骨头的邻近链）；② 3V3 重扫补孔；③ 3V3 老走线删除；④ 三查+豁免清单+v4 导出。


## 2026-12-26 stepM10–M22：批量删线事故回退 + 连通语义定性 + 门禁瘦身/3V3 落孔
- **事故**：stepM10 按 keep-set（stub+保链路径）批量删除 254 段 GND 走线并存盘，DRC 0→**69 个 "No Connection"**（44 过孔 + 24 焊盘 + 1 线），keep-set 判定不足，板子进入连通破损态。**已 `git restore` 回退到删前完好态（DRC 0，含 20 个 GND 平面孔）**；破损版备份于 `boards/boardA-stm32f103/experiments/PCB1-plane-pure-stepM10.epcb2`（供 GUI 验证铺铜连通语义用）。
- **修正此前错误结论**：stepM6 单段删除实验曾得出"DRC 不查断网"——**错**。bulk 删除实测稳定报 No Connection（errorType="No Connection"，单对象悬空/孤岛即报）。删线安全必须以 DRC 门禁为唯一真值。
- **铺铜连通语义（关键发现）**：API DRC **不把铺铜计入连通判定**。证据：① 44 个裸 GND 过孔全部落在 GND 铺铜矩形内仍报 No Connection；② 重建铺铜（rebuildAllCopperRegions / rebuildCopperRegionsByLayer）与导出 Gerber 均不消除违规；③ 文件内 POURED 的 `pourFill` 恒为空（填充只在渲染/导出时计算）。孤岛分析：130 个 GND 对象裂成 53 个孤岛。**推论：纯平面态（pad→stub→via→平面、走线删光）在本工具链 API 下永远无法 DRC 0**；GUI 中铺铜是否计入连通待人工验证（用 experiments 备份开 GUI 跑 DRC 即知）。
- **新路线（已执行，DRC 0）**：
  - stepM20 门禁瘦身：保护 stub（焊盘→过孔 15 根），其余 GND 段按长到短 8 段一块删、违规即整块还原——删 32 段、还原 144 段（长跑线多为连通骨架桥，删不得）。GND 网 298→266 段。
  - stepM21 3V3 落孔：沿 3V3 走线每 30mil 采样净空点（过孔 12/24，异网走线 ≥18+w/2、异网过孔 ≥32、异网焊盘 ≥18+对角半径，板边 ≥40），**拆线为两段端点落在过孔中心 + 落孔**，逐孔 DRC 门禁（违规即删孔还原线）——16 试 10 成，3V3 平面孔 0→10。失败 6 例为净空/连通判严，回退无残留。
  - stepM22 导出 v4 四件套（Gerber/BOM/PNP/板图），DRC 0。
- **教训**：① 批量删除不可逆且 keep-set 图判定不可靠——任何删线必须"分块 + DRC 违规即还原 + 逐块存盘"；② 连接方式优先"拆线端点落过孔中心"（端点触碰确定连通），中点搭接语义未证实；③ 过孔 create 参数依旧孔径在前。
- 待续：① 3V3 网络门禁瘦身（3V3 走线在 L1/L2 GND 铺铜上可见，瘦身收益直观）；② 其余信号网瘦身与豁免清单；③ GUI 验证铺铜连通（experiments 备份）；④ 物理叠层参数；⑤ 板型B、T1–T3 多模型实测、演示视频、README。

## 2026-12-26 stepN：内层改内电层（信号层→PLANE）与平面网络修正

- **用户发现根因**：层管理器里 GND Layer / 3V3 Layer 类型是"信号层"——信号层不铺铜时过孔显示未连接；电源/地内层应为**内电层（负片）**。
- **转换（API 已验证）**：① 先删内层两个 POUR（GND_IN1/3V3_IN2）——不删则 `pcb_Layer.modifyLayer(15,{type:'PLANE'})` 返回 false；② `modifyLayer(层号,{type:'PLANE'})` 成功，LAYER 记录 layerType→"PLANE"；③ 重建后内电层自动出 LAYER_FILL 填充（负片铜皮+热焊盘辐条）。
- **平面网络写在哪**：`LAYER_FILL` 记录每项 `netName`（=铜皮区块网络）。该图元**不在 API 模型**（pcb_PrimitivePoured/Pour/Fill/泛型 Primitive 全部取不到，modify 返回 undefined），只能**改 .epcb2 文件 netName → closeDocument → 重开 → rebuildAllCopperRegions**。
- **rebuild 网络语义（关键发现）**：重建按网络重算几何并**保留真实网络名**（netlist 存在的 GND/3V3）；假网络名（AAATEST/BBBTEST）会被回退/清空——实测假名下 L15 变"孤铜 1 块"、L16 被回退 GND。用真名 GND/3V3 后：L15=22 块（GND 热焊盘辐条）、L16=8 块（3V3 辐条），两层几何按网络自然分化，DRC 0。
- **坑**：首次改 netName（3V3）后在旧内存态直接重建被回退成 GND——**改文件 netName 后必须 closeDocument→重开再重建**；重建输出的填充 id 每次都变，不能持久引用。
- **产出**：板型A v5 四件套（Gerber/BOM/PNP/板图）导出，DRC 0；SKILL 新增「内电层硬规则」章节（转换配方+验收标准）。
- 待续：① 3V3 网络门禁瘦身；② 其余信号网瘦身与豁免清单；③ 物理叠层参数（介质厚度表）；④ 板型B、T1–T3 多模型实测、演示视频、README。
## 2026-12-26 stepP：L16 内电层按电压分割（3V3 主区 + V1/V2 两个 VBUS 分区）

- **分割画法（已验证）**：`pcb_MathPolygon.createPolygon([x,y,'L',...闭合])` → `pcb_PrimitivePolyline.create('', 16, poly, 20, true)`（net/layer/多边形/线宽/闭合）。分割折线是**无网络铜线**，平面重建时其周围按净空挖出 moat，把铜皮切成独立块。V1=(70,70)-(720,440)（USB 入口供电簇）、V2=(1190,480)-(1400,1920)（右列 VBUS 走廊，y 收到 1920 避开板边）。
- **分区网络写法**：重建后 LAYER_FILL 每个铜皮块一项；**用 JSON 解析改该项 netName**（ConvertFrom-Json→改 fill[i].netName→ConvertTo-Json -Compress 写回），禁止字符串截拼（会把 "3V3" 拼成 "VBUS3V3" 之类非法名，非法名铜皮在重建时丢失）。改后必须 closeDocument→重开→rebuildAllCopperRegions；**真实网络名按几何匹配跨重建保留**（V1=VBUS 已验证跨多轮重建稳定），热焊盘辐条随之按新网络重算。
- **重大坑：POLY 折线体 EOF 截断**。`create` 返回 {async:true}，save 后**文件末尾那条记录的 body 可能被截断**成 `HEAD||` 空体墓碑——重开后该折线消失，moat 消失，分区回并主块（此前"改 netName 后 V2 分区丢失"的真因就是 V2 折线体被截断，与 netName 语义无关）。**对策：牺牲记录**——所有 moat 折线建完后再建一个板外小 POLY（(3000,3000)-(3020,3020)，不参与铺铜）垫在文件末尾吸收截断；实测它被截断而 V1/V2 两条 moat 体完好，分区跨重建稳定。
- **验证配方**：`part_items.ps1` 列 LAYER_FILL 各项 netName/subs 数；POLY 体查文件 `'"type":"POLY"'` 行是否含 `layerId`（空体=墓碑）。终态：L15=GND 全层 22 项；L16=3V3 主区(subs164)+V1 VBUS(subs11)+V2 VBUS(subs16)+3V3 热辐条 6 条+VBUS 热辐条 3 条，DRC 0。
- 待续：① VREF_3V3 跨板网络表层星形走线+就近过孔（方案未定稿）；② GND/3V3 平面优先重连瘦身（打孔直下平面+删冗余表面走线）；③ 3V3 网络门禁瘦身与豁免清单；④ 物理叠层参数；⑤ 板型B、T1–T3 多模型实测、演示视频、README。

## stepP20-P39 线形三查整改（2026-12-26 下午）
- **基线**（瘦身存盘后）：W1=12 / A1=7 / 短段=374 / 密弯=389 / 总段=1635；**现状**：W1=1 / A1=15 / 短段=96 / 密弯=175 / 总段=1340，DRC 全程 0，每轮存盘。
- **残桩清理（stepP20）**：len<5mil 候选184、删170、还原14（负载牙），DRC 0。
- **短段整块删（stepP23）不可行**：18块×6段全部触发断连被还原——锯齿链段段承载，只能整链处理。
- **链拉直（stepP24-P28）**：度1起点/全短段链4条拉直成功；其余 281 条候选链中前 12 条最难链（20~26段 OSCIN/PA11 长绕线）用"直线+单L弯"候选全部 DRC 失败被还原（障碍物密集，单线穿不过）。
- **拐点平滑（stepP29，本轮主力，12 轮）**：度2节点两段折线→一段直线（删弯），优先双短段/A1锐角节点，DRC 门禁失败还原。净删 ~110 段弯；成功率随轮次从 76% 降至 36%（剩余全是拥挤区）。
- **W1 线宽统一（stepP38）**：度2节点两段取同宽（先试加宽后试减宽），两轮共 14/16 对修复；(289.76,744.88) 的 3V3 6↔20mil 对两种宽度都违 DRC，保留原样。
- **退化段并入邻居（stepP39）**：len<2mil 的 7 段（含 len=0 的 BOOT0 零长段）全部并入邻居延申段，DRC 0。
- **事故与修复**：
  - stepP29 第10轮平滑产生 PA2 断链（No Connection ×2）但 per-op 门禁漏检（重建等待 800ms 不够）——**已把重建等待加到 1300ms**；断链用"焊盘引出段恢复+桥接段"修复（stepP31/32）。
  - stepP34 修复间距违规时还原分支漏删弓形候选段，产生冗余段；stepP35/36 审计后 stepP37 用"删冗余长斜段"根治（该段与 2 段折线路径重复，删后间距违规同时消失）。
  - **教训**：① 删/建段后 id 会变，还原必须按几何匹配清理（killByGeom），不能用旧 id；② create 返回值取 primitiveId 记账，缺失则全量重扫；③ per-op DRC 门禁的 rebuild 等待≥1200ms 否则漏检断链。
- **剩余难点（诚实结论）**：96 短段/175 密弯/15 锐角集中在 OSCIN 晶振簇、PA11 扇出、PB3/PB7/PB8 底层绕线区、PC14 区——均为拥挤绕线，局部平滑已达平台期（成功率 36% 且平滑会新增 W1/A1 违规）。清零需按网整链重布（手工级布线），建议作为独立阶段处理。

## stepP40-P52 多余过孔清理（2026-12-26 傍晚）
- **审计v1 误报教训**：3mil 点匹配判"孔接走线"过严 → 误报 35 个假单侧孔；正确判定=孔环半径 12mil+半线宽。P41 按误报清单试删 35 孔全部触发 DRC 还原（0 删除），并留下 UART_TX 断链残留，stepP42-P46 排查修复（删孔后必须补回走线段才能恢复连通）。
- **审计v2 分类（258 孔）**：共线直通孔 35（两侧各 1 段、夹角≥170°，合并候选）；单侧平面孔 37（全 GND/3V3，电源/地平面缝合孔，合法）；其余为正常换层孔。**终筛（stepP52）**：同点重复孔 0 对；无走线端点的"浮空孔" 6 个（GND@(472,455)/(1404,1702)/(1286,1322)、3V3@(931,1274)/(961,1667)/(961,1607)）均为平面缝合孔，试删 DRC 失败，保留。
- **P48 事故与恢复配方**：合并脚本异常不还原+EDA 把半成品自动写盘（51 违规）。恢复=closeDocument→`git checkout -- PCB1.epcb2 boardA-stm32f103.eprj3`→重开→探针核验（DRC 0/258 孔/1340 段），实证有效。**批量破坏性脚本必须先保证 git 工作树干净**。
- **stepP51 直通孔合并（DRC 门禁+失败还原，层×线宽 4 组合试并）**：12/12 全部失败还原——Safe Spacing（合并直段切角蹭邻网）或 No Connection（过孔实为 T 接头）。**结论：几何共线≠可合并，直通孔承担拥挤区换层绕行职能**。
- **净结论：258 孔全部功能在位，本轮净删 0**。清理以"审计+门禁试删/试并全绿记录"收尾；引擎盖下修了 3 个脚本缺陷（过期 id 按坐标重解析、删除幂等化避免二次 delete 抛错、违规类型记录）。
- **教训**：① 几何冗余≠电气冗余，冗余判定必须 DRC 门禁试删/试并验证，禁止按几何特征直接删；② 文档重开后 primitive id 全变，目标清单必须按坐标动态解析（`pcb_PrimitiveVia.get([过期id])` 返回空数组 `[]`，`o[0]||o` 落到 `[]` 上报 "getState_X is not a function"）；③ 同一 primitive 禁止重复 delete（抛错），删除动作要幂等化。
