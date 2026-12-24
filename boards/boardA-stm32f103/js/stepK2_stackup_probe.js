const out = {};
out.copperCount = await eda.pcb_Layer.getTheNumberOfCopperLayers();
out.layers = await eda.pcb_Layer.getAllLayers();
out.stackup = await eda.pcb_Layer.getStackup();
try { out.physNames = await eda.pcb_Layer.getAllPhysicalStackingConfigurations(); } catch (e) { out.physNames = 'ERR ' + e; }
try { out.physCur = await eda.pcb_Layer.getCurrentPhysicalStackingConfiguration(); } catch (e) { out.physCur = 'ERR ' + e; }
return out;
