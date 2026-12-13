// Fictional training records, never real battery measurements or safety criteria.
export function recordDiagnostic(state,action){
 const batch=state.stage<7?'R-001':'A-014',stage=state.stage;
 const entries=state.diagnostics??=[];
 let result='操作完成，工序记录已更新。',recycle,repair,model,usage;
 if(stage===0){
  if(action.evidence==='型号'){model='RV-R08 · 8 芯模组';result='型号与序列号读取成功，绑定回收批次 R-001。';}
  if(action.evidence==='使用史'){usage='退役储能样本 · 服役 3 年（模拟）';result='使用记录读取完成，等待外观和 BMS 诊断。';}
  if(action.evidence==='外观')result=state.sample==='reject'?'外观异常：壳体变形（模拟），等待准入复核。':'外观检查完成：未发现演示样本外观异常。';
  if(action.evidence==='BMS'){repair=state.sample==='reject'?'异常隔离 · 不进入维修':'不直接复用 · 转材料回收';result=state.sample==='reject'?'BMS 诊断异常：批次标记不合格。':'BMS 报告读取完成，等待提交准入判断。';}
  if(action.decision){recycle=state.sample==='reject'?'拒收 · 转异常处理':'已接收 · 待预处理';result=state.sample==='reject'?'准入判断：拒收，回收线未开放。':'准入判断：模拟接收规则匹配，通过。';}
 }
 if(stage===1){recycle='预处理中';if(action.label.includes('报告')){recycle='预处理完成';result='设备完成报告已核验，允许开始模拟拆解。';}}
 if(stage===2){recycle='拆解分类中';if(action.kind==='put'&&action.model==='cell'){result=`运输载具已收纳 ${action.placedCell+1}/8 枚电芯。`;if(action.placedCell===7)recycle='8 枚电芯待分装';}}
 if(stage===3){
  recycle='分装与一级处理中';
  if(action.inspect)result='模组已展开：8 枚电芯，分为 4 组，每组 2 枚。';
  if(action.kind==='put'&&action.model==='cellPair')result=`${action.boxIndex+1} 号盒装入 2 枚，累计 ${(action.boxIndex+1)*2}/8 枚。`;
  if(action.kind==='put'&&action.model==='feedBox')result=`已送入 ${action.boxIndex+1}/4 盒 · ${(action.boxIndex+1)*2}/8 枚电芯。`;
  if(action.tool==='scanner'){recycle='一级处理完成';result='流转盒扫描成功：R-001，4 盒／8 枚来料，待筛分。';}
 }
 if(stage===4){recycle='筛分中';if(action.machine){recycle='筛分完成';result='粗料与细料路线确认完成，二级处理待启动。';}}
 if(stage===5){recycle='二级处理中';if(action.machine){recycle='二级处理完成';result='二次物料记录已更新，待气流分选。';}}
 if(stage===6){recycle='分选与收集中';if(action.tool==='scanner')result='材料标签扫描成功：原批次 R-001，封闭收集罐已登记。';if(action.report==='recycle'){recycle='材料回收完成';repair='旧电芯不用于重新组装';result='旧批次回收报告已提交。下一章使用独立合格批次 A-014。';}}
 if(stage===7){
  if(action.tool==='scanner'){model='RV-A08 · 8 芯储能模组';usage='独立合格新批次 · 未服役（模拟）';recycle='新批次装配 · 非旧电芯复用';repair='待装配检查';result='领料单核验通过：A-014，8 枚合格电芯，与 R-001 分开追溯。';}
  if(action.kind==='hold'&&!action.tool){repair='装配前检查通过';result='新批次身份、数量与装配准备检查完成。';}
 }
 if(stage===8){repair='BMS 配置中';if(action.tool==='probe'){repair='BMS 配置读回通过';result='配置读回一致：BMS 已绑定 A-014 与模拟订单。';}}
 if(stage===9){repair='电芯装配中';if(action.kind==='put'&&action.model==='cell')result=`装配槽位 ${action.placedCell+1}/8 已确认。`;if(action.kind==='press'){repair='排列检查通过';result='8 个槽位数量、朝向与夹具固定检查通过。';}}
 if(stage===10){repair='绝缘与固定中';if(action.tool){repair='固定检查通过';result='绝缘覆盖和固定检查点已确认。';}}
 if(stage===11){repair='主连接件安装中';if(action.tool)result='当前主连接点已完成模拟固定检查。';}
 if(stage===12){repair='线束装配与自检中';if(action.repair){repair='连接自检通过';result='BMS 身份、线夹和线束连接自检通过，可进行封壳。';}}
 if(stage===13){repair='封壳与密封中';if(action.tool==='scanner')result='压合边扫描完成：线束未超出模拟密封区域。';}
 if(stage===14){repair='终检中';if(action.machine)result=state.fault?'模拟终检发现线束异常，等待报告复核。':'订单测试完成，等待报告复核。';if(action.report==='final'){repair=state.fault?'终检不通过 · 待返工':'终检通过 · 可包装';result=state.fault?'报告不通过：返回组装工位检查线束；禁止出库。':'成品报告通过，身份、装配记录和订单一致。';}}
 if(stage===15){if(action.tool==='scanner')result='三方扫码核验通过：成品 A-014、有效报告和订单一致。';if(action.kind==='put'&&action.model==='finishedModule')result='完整成品已放入金属箱内衬，等待合盖。';if(action.kind==='put'&&action.model==='shippingLid')result='金属箱盖已对齐闭合，等待出库确认。';if(action.ship){repair='包装检查通过 · 已出库';result='金属包装箱已封装，成品正式放行。';}}
 entries.push({batch,stage,task:state.task,label:action.label,result,model,usage,recycle,repair});
}
export function diagnosticView(state){
 const batch=state.stage<7?'R-001':'A-014';
 const view={batch,model:'待扫描型号与序列号',usage:'待读取使用记录',recycle:state.stage<7?'待准入判断':'等待新批次核验',repair:state.stage<7?'待诊断':'待装配检查',result:'完成当前实物操作后，在此显示扫描或诊断结果。',label:'等待操作',events:[]};
 for(const entry of state.diagnostics||[]){if(entry.batch!==batch)continue;for(const key of ['model','usage','recycle','repair'])if(entry[key])view[key]=entry[key];view.result=entry.result;view.label=entry.label;view.events.push(entry);}
 view.events=view.events.slice(-3);return view;
}
