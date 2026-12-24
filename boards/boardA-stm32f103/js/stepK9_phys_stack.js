const out = {};
try { out.physCur = await eda.pcb_Layer.getCurrentPhysicalStackingConfiguration(); } catch (e) { out.physCur = String(e); }
try { out.physGet = await eda.pcb_Layer.getPhysicalStackingConfiguration('Default'); } catch (e) { out.physGet = String(e); }
try { out.physAll = await eda.pcb_Layer.getAllPhysicalStackingConfigurations(); } catch (e) { out.physAll = String(e); }
out.saveLen = eda.pcb_Layer.savePhysicalStackingConfiguration.length;
return out;
