import * as T from './vendor/three.module.js';
import {stages,tools} from './flow.js';
import {buildWorld,prop,fittedProp,connectedBMS,CELL_TOP,PAD_TOP,assemblyAnchors,feedBoxSlot,recoveryPairSlot,workstations,stationFor,glove,label,box,palette,positions,names} from './models.js';
import {recordDiagnostic,diagnosticView} from './diagnostics.js';
import {REACH,EYE_HEIGHT,walkable,stationFront,physicalTask,cellSlot,routePoints} from './interaction.js';
import {createLookControls} from './look-controls.js';
import {installLanguageUI} from './i18n.js';

installLanguageUI();

const $=id=>document.getElementById(id),canvas=$('world');
let missionCollapsed=false;
try{missionCollapsed=localStorage.getItem('revolt-mission-collapsed')==='true';}catch{}
function renderMissionPanel(){
 $('missionPanel').hidden=missionCollapsed;
 $('missionToggle').setAttribute('aria-expanded',String(!missionCollapsed));
 $('missionToggle').textContent=missionCollapsed?'任务 '+String(stationFor[state.stage]+1).padStart(2,'0')+'/07 · 展开':'任务面板 · 收起';
}
function toggleMissionPanel(){missionCollapsed=!missionCollapsed;renderMissionPanel();try{localStorage.setItem('revolt-mission-collapsed',String(missionCollapsed));}catch{}}
$('missionToggle').onclick=e=>{e.stopPropagation();toggleMissionPanel();};
// Consuming UI input never calls interact(), so folding cannot advance a task.
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='t'&&!e.repeat&&active&&!paused&&!(e.target instanceof HTMLInputElement)&&!(e.target instanceof HTMLSelectElement)){e.preventDefault();toggleMissionPanel();}});
// New task ordering uses a separate save slot; previous releases retain their saves.
const storageKey='revolt-world-v9-flush-ports-safe-transfer'+(new URLSearchParams(location.search).has('qa')?'-qa-'+new URLSearchParams(location.search).get('qa'):'');
const fresh=()=>({stage:0,task:0,held:null,tool:'hand',completed:[],travel:null,actions:0,seconds:0,sample:'normal',reportValid:false,fault:false,rework:0,ended:false,placed:[],diagnostics:[]});
let state=fresh(),saved;try{saved=JSON.parse(localStorage.getItem(storageKey));if(!Number.isInteger(saved?.stage)||saved.stage<0||saved.stage>15)saved=null;}catch{}
let renderer,scene,camera,world,dynamic,arms,heldVisual,toolVisual,outline,route,beacon;
let active=false,paused=false,locked=false,dragLook=false,pointer=new T.Vector2(),yaw=0,pitch=-.50;
let keys=new Set(),entities=[],target=null,currentEntity=null,animation=null,previousTime=0,elapsed=0,savedAt=0;
let sound=true,audio,toastTimer,sensitivity=1.35,focusTag;
try{const n=Number(localStorage.getItem('revolt-look-sensitivity'));if(n>=.5&&n<=3)sensitivity=n;}catch{}
let velocityX=0,velocityZ=0,probeStation=-1;
const look=createLookControls({canvas,enabled:()=>active&&!paused,sensitivity:()=>sensitivity,turn:(dx,dy)=>{yaw+=dx;pitch=T.MathUtils.clamp(pitch+dy,-1.35,1.25);},click:e=>{pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);interact();},status:text=>{if($('lookHint'))$('lookHint').textContent=text;}});
const ray=new T.Raycaster(),vec=new T.Vector3(),idle=[],finishedScenes=[];
const task=()=>state.travel?null:stages[state.stage].tasks[state.task];
const physical=()=>task()?physicalTask(state.stage,state.task,task()):null;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function beep(){if(!sound)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=640;g.gain.setValueAtTime(.03,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.14);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.15);}catch{}}
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),4200);}
function save(){state.seconds=elapsed;state.position=camera?.position.toArray();state.look=[yaw,pitch];try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}}
function reconcilePlacements(){const restored=[];for(let s=0;s<stages.length;s++){const limit=s===state.stage?state.task:state.completed.includes(s)?stages[s].tasks.length:0;for(let n=0;n<limit;n++){const task=stages[s].tasks[n];if(task.kind==='put')restored.push({...physicalTask(s,n,task),stage:s});}}state.placed=restored;}
function dispose(g){if(!g)return;g.traverse(o=>{if(!o.userData.sharedGeometry)o.geometry?.dispose();if(o.isSprite){o.material.map?.dispose();o.material.dispose();}if(o.userData.ownMaterial)o.material.dispose();});g.removeFromParent();}
function add(kind,pos,parent=dynamic,pose={}){
 if(kind==='connectedBMS'){
  const device=parent.children.find(o=>['packBody','battery'].includes(o.name))||parent.children.find(o=>o.name==='bms');
  const port=device?.getObjectByName('battery-service-port');
  if(!port)throw Error('BMS lead requires a visible device socket');
  parent.updateWorldMatrix(true,true);const point=parent.worldToLocal(port.getWorldPosition(new T.Vector3()));
  const lead=connectedBMS(point.toArray());parent.add(lead);return lead;
 }
 const g=fittedProp(kind,state.stage);g.rotation.y=(pose.rotation||0)*Math.PI/2;
 if(pose.looseScale)g.scale.multiplyScalar(pose.looseScale);
 g.position.fromArray(pos);let support=pos[1];
 const supportName=pose.onCover?'lid':pose.onSupport;
 if(supportName){
  parent.updateWorldMatrix(true,true);
  const origin=parent.localToWorld(new T.Vector3(pos[0],4,pos[2]));
  const down=new T.Raycaster(origin,new T.Vector3(0,-1,0));
  const surfaces=parent.children.filter(o=>o.name===supportName);
  const hit=down.intersectObjects(surfaces,true).find(h=>!h.object.userData.hitArea);
  if(hit)support=parent.worldToLocal(hit.point.clone()).y;
 }
 if(!g.userData.fixedAnchor||pose.ground){
  g.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(g);
  if(Number.isFinite(bounds.min.y))g.position.y+=support-bounds.min.y;
 }
 g.userData.supportHeight=support;g.userData.supportName=supportName||'surface';
 parent.add(g);return g;
}
function pack(parent,cellCount=4,lid=false){box(parent,0,1.255,0,1.16,.05,.76,palette.dark);if(lid){add('battery',[0,1.28,0],parent);return;}add('packBody',[0,1.28,0],parent);for(let i=0;i<cellCount;i++)add('cell',[-.36+i*.24,1.33,0],parent);}
function assembly(parent,count=8){const body=add('packBody',[0,1.27,0],parent);body.scale.set(1.5,1,1.54);box(parent,0,1.285,0,1.42,.03,.86,palette.dark);for(let i=0;i<count;i++)add('cell',cellSlot(i),parent);
 // Recessed internal ledge supports the gasket below the closing plane.
 for(const x of [-.69,.69])box(parent,x,1.657,0,.035,.014,.82,palette.dark);
 for(const z of [-.40,.40])box(parent,0,1.657,z,1.41,.014,.035,palette.dark);
}
function finalProduct(parent){const body=add('packBody',assemblyAnchors.finalPack,parent);body.scale.set(1.2,.8,1.232);const lid=add('lid',assemblyAnchors.finalLid,parent);lid.scale.set(1.2,.8,1.232);return body;}
function equip(id){
 if(probeStation>=0)world.probeRigs[probeStation].update();probeStation=-1;
 state.tool=id;dispose(toolVisual);toolVisual=null;if(id!=='hand'){toolVisual=prop(id);toolVisual.position.set(.28,-.30,-.51);toolVisual.rotation.set(.3,-.2,-.1);camera.add(toolVisual);}
 if(id==='probe'){probeStation=stationFor[state.stage];world.probeRigs[probeStation].update(toolVisual);}renderHUD();
}
function updateProbeCable(){
 if(animation?.tool==='probe'){world.probeRigs[stationFor[state.stage]].update(animation.object);return;}
 if(probeStation<0)return;
 const [x,z]=workstations[probeStation].pos;
 if(Math.hypot(camera.position.x-x,camera.position.z-z)>3.25){equip('hand');buildStage();toast('已离开检测仪使用范围，检测仪自动归位。');return;}
 world.probeRigs[probeStation].update(toolVisual);
}
function holding(){dispose(heldVisual);heldVisual=null;if(state.held){heldVisual=fittedProp(state.held,state.stage);heldVisual.scale.multiplyScalar(['lid','pallet','crate','finishedModule','shippingLid'].includes(state.held)?.52:.9);heldVisual.position.set(0,-.37,-.70);camera.add(heldVisual);}}
function init(){
 renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
 scene=new T.Scene();scene.background=new T.Color(0x9bb4b7);scene.fog=new T.FogExp2(0xadc0bf,.018);camera=new T.PerspectiveCamera(66,innerWidth/innerHeight,.04,90);camera.rotation.order='YXZ';scene.add(camera);
 scene.add(new T.HemisphereLight(0xe2f8f5,0x294354,2.1));const light=new T.DirectionalLight(0xffefd8,3);light.position.set(-4,13,4);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-18,right:18,top:16,bottom:-16,near:.1,far:40});light.shadow.bias=-.0008;scene.add(light);
 world=buildWorld(scene);workstations.forEach(({pos:[x,z],type:i})=>{const g=new T.Group();g.position.set(x,0,z);scene.add(g);if(i===0||i===2)pack(g,4,true);else if(i===9)assembly(g,0);else if(i===15)add('crate',[0,1.23,0],g);idle.push(g);});
 arms=new T.Group();camera.add(arms);for(const side of [-1,1]){const hand=glove(side);hand.position.set(side*.3,-.43,-.48);arms.add(hand);}
 outline=new T.Box3Helper(new T.Box3(),0x81f7d5);scene.add(outline);outline.visible=false;
 camera.position.fromArray(stationFront(positions,0));camera.rotation.set(pitch,yaw,0);buildStage();loop(0);
 if(saved&&!saved.ended)$('continueBtn').hidden=false;
}
function markEntity(g,data){g.userData={...g.userData,...data};entities.push(g);scene.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(g),size=bounds.getSize(new T.Vector3());
 // Slightly enlarged hit volume for small screws and terminals, never a screen-space button.
 if(!g.children.some(o=>o.userData.hitArea)&&(Math.max(size.x,size.z)<.4||size.y<.10)){const scale=g.getWorldScale(new T.Vector3());const hit=new T.Mesh(new T.BoxGeometry(Math.max(size.x,.16)/scale.x,Math.max(size.y,.10)/scale.y,Math.max(size.z,.16)/scale.z),new T.MeshBasicMaterial({visible:false}));hit.position.copy(bounds.getCenter(new T.Vector3()));g.worldToLocal(hit.position);hit.userData.hitArea=true;hit.userData.ownMaterial=true;g.add(hit);}
 return g;
}
function buildStage(){
 animation=null;target=null;entities=[];outline.visible=false;focusTag=null;dispose(dynamic);dynamic=new T.Group();dynamic.userData.station=stationFor[state.stage];const [x,z]=positions[state.stage];dynamic.position.set(x,0,z);scene.add(dynamic);idle[stationFor[state.stage]].visible=false;
 const a=physical(),s=state.stage,n=state.task;
 if(s===0&&a?.kind!=='rotate')pack(dynamic,4,true);
 if(s===1)pack(dynamic,4,true);
 if(s===0&&a?.kind==='rotate')box(dynamic,0,1.255,0,1.16,.05,.76,palette.dark);
 if(s===2){
  box(dynamic,0,1.255,0,1.16,.05,.76,palette.dark);
  add('packBody',[0,1.28,0]);box(dynamic,0,1.295,0,.94,.03,.54,palette.dark);
  if(n<4)add('lid',[0,1.69,0]);
  if(n<6)add('pad',[0,1.65125,0]);
  for(let i=0;i<8;i++)if(n<=8+i*2&&!(a?.kind==='take'&&a.model==='cell'&&n===8+i*2))add('cell',[-.33+(i%4)*.22,1.31,-.14+Math.floor(i/4)*.28]);
 }
 if(s===3){
  for(let i=0;i<4;i++)if(n<i*2)add('cellPair',recoveryPairSlot(i));
  for(let i=0;i<4;i++){
   const takenAt=8+i*2;if(n>=takenAt)continue;
   add(n>1+i*2?'feedBox':'emptyFeedBox',feedBoxSlot(i));
   const tag=label(`${String(i+1).padStart(2,'0')}  /  ${n>1+i*2?'2':'0'} / 2`,.23,'#b9fce9','MATERIAL');tag.position.set(feedBoxSlot(i)[0],1.32,feedBoxSlot(i)[2]+.19);dynamic.add(tag);
  }
 }
 if(s>=9&&s<=13){
  assembly(dynamic,s===9?Math.min(8,Math.floor(n/2)):8);
  // Keep the actual installed components, not floating stand-ins between stages.
  // The external self-test lead is disconnected before sealing; internal harness stays.
  for(const p of state.placed.filter(p=>p.stage>=10&&p.stage<s&&!(s===13&&p.visualModel==='connectedBMS')))add(p.visualModel||p.model,p.pos,dynamic,p);
 }
 if(s===14||s===15&&n<3)finalProduct(dynamic);
 if(s===15&&n>=4)add('shippingBox',assemblyAnchors.shippingBox);
 // Completed placements remain in the scene. Parts do not respawn after being picked up.
 for(const p of state.placed.filter(p=>p.stage===s)){if(s===9&&p.model==='cell'||s===3||s===15&&p.model==='label'&&n>=3)continue;add(p.visualModel||p.model,p.pos,dynamic,p);}
 tools.slice(1).forEach((t,i)=>{if(state.tool===t.id)return;const g=t.id==='probe'?world.probeRigs[stationFor[s]].instrument:add(t.id,[1.18,1.23,-.42+i*.24]);g.rotation.y=-Math.PI/2;markEntity(g,{role:'tool',tool:t.id,label:t.name});});
 if(a){
  const g=add(a.visualModel||a.model,a.pos,dynamic,a);if(a.kind==='put'){
   if(s===15&&a.model==='finishedModule'){const drop=box(g,0,.62,0,1.4,.06,.80,palette.cyan);drop.name='packing-drop-zone';}
   g.traverse(o=>{if(o.isMesh){o.material=new T.MeshStandardMaterial({color:palette.cyan,emissive:palette.cyan,emissiveIntensity:.55,transparent:true,opacity:.32,wireframe:true,depthWrite:false});o.userData.ownMaterial=true;}});
  }
  markEntity(g,{role:'task',label:a.label});currentEntity=g;
  if(a.frontHint){
   focusTag=label(a.frontHint,a.visualModel==='connectedBMS'?.56:.43,'#adffe7','点击青色实物定位框');
   focusTag.position.fromArray(a.visualModel==='connectedBMS'?[-.48,1.49,.56]:[a.pos[0],1.83,a.pos[2]]);
   focusTag.raycast=()=>{};dynamic.add(focusTag);
  }
 }else currentEntity=null;
 holding();renderHUD();renderMissionPanel();
}
function renderHUD(){const s=stages[state.stage],a=task();$('chapterLabel').textContent=state.stage<7?'01 / 回收章节':'02 / 重新组装';$('stepCount').textContent=`${String(stationFor[state.stage]+1).padStart(2,'0')} / 07`;$('stageTitle').textContent=state.travel?'步行前往下一工位':s.title;$('stageDescription').textContent=state.travel?`${s.title}已完成，沿青色地面引导线步行。`:s.desc;$('taskCount').textContent=state.travel?'步行中':`${state.task} / ${s.tasks.length}`;$('batchId').textContent=state.stage<7?'R-001':'A-014';$('totalProgress').style.width=((state.stage+state.task/s.tasks.length)/16*100)+'%';
 const start=Math.max(0,state.task-1);$('objectives').innerHTML=state.travel?`<li class="active">走到 ${String(stationFor[state.travel.to]+1).padStart(2,'0')} 号 · ${esc(stages[state.travel.to].title)}</li>`:s.tasks.slice(start,start+3).map((t,i)=>`<li class="${start+i<state.task?'done':start+i===state.task?'active':''}">${esc(t.label)}</li>`).join('');
 $('handLabel').textContent=state.held?`手持：${({lid:'盖板',cell:'电芯',cellPair:'2 枚电芯',feedBox:'已装料盒',finishedModule:'完整成品模组',shippingLid:'金属箱盖',pad:'绝缘片',connector:'接头',card:'记录卡',bms:'BMS',harness:'线束'})[state.held]||'零件'} · 点击虚线槽位放置`:state.tool==='hand'?'双手空闲':`手持：${tools.find(t=>t.id===state.tool)?.name}`;
 $('areaLabel').textContent=state.travel?`前往 ${names[state.travel.to]}`:s.area;
 $('toolSlots').textContent=state.travel?'每个工位都需要亲自走到':a?.tool&&state.tool!==a.tool?`需要：${tools.find(t=>t.id===a.tool).name} · 点击台面右侧工具`:'看向实物，点击操作';
 const d=diagnosticView(state);$('resultBatch').textContent=d.batch;$('resultModel').textContent=d.model;$('resultUsage').textContent=d.usage;$('resultRecycle').textContent=d.recycle;$('resultRepair').textContent=d.repair;$('resultStep').textContent=d.label;$('resultText').textContent=d.result;
 $('resultLog').innerHTML=d.events.map(e=>`<li>${esc(e.label)}</li>`).join('');
 $('resultsPanel').classList.toggle('warning',/异常|不通过|拒收/.test(d.repair+' '+d.recycle));
}
function makeRoute(from,to){dispose(route);route=new T.Group();scene.add(route);const pts=routePoints(from,to,positions);for(let j=0;j<pts.length-1;j++){const a=new T.Vector3(pts[j][0],.025,pts[j][1]),b=new T.Vector3(pts[j+1][0],.025,pts[j+1][1]),delta=b.clone().sub(a),len=delta.length();for(let d=.2;d<len;d+=.62){const m=new T.Mesh(new T.ConeGeometry(.12,.28,3),new T.MeshBasicMaterial({color:0x72f4d4,side:T.DoubleSide}));m.rotation.set(-Math.PI/2,0,0);m.rotation.z=Math.atan2(delta.x,-delta.z);m.position.copy(a).addScaledVector(delta.clone().normalize(),d);m.userData.ownMaterial=true;route.add(m);}}
 const [x,z]=positions[to];world.nav.position.set(x,.035,z+1.3);beacon=label(`${String(stationFor[to]+1).padStart(2,'0')} · ${names[to]}`,2.2);beacon.position.set(x,3.05,z);route.add(beacon);$('travelHint').hidden=false;
}
function travel(to){if(stationFor[to]===stationFor[state.stage]){state.stage=to;state.task=0;state.held=null;buildStage();save();toast('同一工作台 · '+stages[to].title);return;}if(state.tool==='probe')equip('hand');state.travel={from:state.stage,to};state.held=null;holding();target=null;currentEntity=null;entities=[];outline.visible=false;makeRoute(state.stage,to);renderHUD();save();toast(`工位完成 · 请步行到 ${stationFor[to]+1} 号「${names[to]}」`);}
function arrive(){const to=state.travel.to;finishedScenes.push(dynamic);for(let i=finishedScenes.length-1;i>=0;i--)if(finishedScenes[i]?.userData.station===stationFor[to])dispose(finishedScenes.splice(i,1)[0]);dynamic=null;state.stage=to;state.task=0;state.travel=null;dispose(route);route=null;beacon=null;$('travelHint').hidden=true;world.nav.visible=false;buildStage();save();toast(`已到达 ${stationFor[to]+1} 号工位 · 走近并点击实物`);}
function advance(){const a=task();if(!a)return;state.actions++;beep();
 if(a.repair)state.fault=false;
 recordDiagnostic(state,a);
 if(a.decision&&state.sample==='reject'){state.task++;state.ended=true;renderHUD();save();ending(true);return;}
 if(a.report==='final'){
  if(state.fault){state.rework++;state.reportValid=false;state.placed=state.placed.filter(p=>p.stage<12);state.completed=state.completed.filter(i=>i<12);travel(12);toast('终检发现线束异常 · 请步行返回 6 号组装工位返工');return;}
  state.reportValid=true;toast('终检报告通过 · 成品已放行');
 }
 state.task++;buildStage();
 if(!task()){state.completed=[...new Set([...state.completed,state.stage])];if(state.stage===15){state.ended=true;save();ending(false);return;}travel(state.stage+1);}
 save();
}
function transferBounds(o){const b=new T.Box3();o.updateWorldMatrix(true,true);o.traverse(m=>{if(m.isMesh&&!m.userData.hitArea){m.geometry.computeBoundingBox();b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));}});return b;}
function beginTransfer(object,kind,a,tool=null){
 // Continuous rounded arc: vertical extraction, a tangent corner above the
 // obstacles, then a smooth sweep. No stop/start at the previous right angle.
 scene.updateMatrixWorld(true);const b=transferBounds(object),origin=object.getWorldPosition(new T.Vector3()),[sx,sz]=positions[state.stage];
 let top=1.23;
 const station=world.probeRigs[stationFor[state.stage]].instrument.parent;
 for(const root of [...dynamic.children,...station.children]){
  if(root===object||root===currentEntity||root.isSprite)continue;
  const q=transferBounds(root);if(!Number.isFinite(q.max.y))continue;
  if(q.max.x>=b.min.x-.08&&q.min.x<=b.max.x+.08&&q.max.z>=b.min.z-.08&&q.min.z<=sz+1.12)top=Math.max(top,q.max.y);
 }
 const radius=.14,rise=Math.max(.18,top+.07-b.min.y)+radius,up=origin.clone().add(new T.Vector3(0,rise,0));
 const front=up.clone();front.z=sz+1.12+(b.max.z-b.min.z)/2;
 const direction=front.clone().sub(up).normalize(),bendStart=up.clone().add(new T.Vector3(0,-radius,0)),bendEnd=up.clone().addScaledVector(direction,radius);
 const path=new T.CurvePath();path.add(new T.LineCurve3(origin,bendStart));path.add(new T.QuadraticBezierCurve3(bendStart,up,bendEnd));path.add(new T.LineCurve3(bendEnd,front));
 scene.attach(object);object.traverse(o=>{if(o.isMesh&&!o.userData.hitArea){o.material=o.material.clone();o.material.transparent=true;o.userData.ownMaterial=true;}});
 animation={a,object,origin,up,front,path,clearanceY:top+.07,t:0,duration:.82,transfer:kind,tool};
 if(kind==='put')object.position.copy(front);
 if(heldVisual)heldVisual.visible=false;
}
function interact(){if(!active||paused||animation||state.travel||state.ended||look.turning())return;updateTarget();if(!target){toast('走近工作台，看向要操作的实物再点击。');return;}
 if(target.userData.role==='tool'){if(state.held){toast('先把手中零件放入虚线槽位。');return;}const clone=target.clone(true);clone.traverse(o=>{if(o.isMesh)o.userData.sharedGeometry=true;});target.parent.add(clone);target.visible=false;beginTransfer(clone,'take',{kind:'take',label:target.userData.label},target.userData.tool);return;}
 const a=physical();if(!a)return;
 if(a.tool&&state.tool!==a.tool){toast(`先点击台面右侧的${tools.find(t=>t.id===a.tool).name}，再点击操作位置。`);return;}
 if(a.kind==='put'&&state.held!==a.model){toast('请先拿起对应零件。');return;}
 if(a.ship&&!state.reportValid){toast('终检报告尚未通过，不能出库。');return;}
 if(a.kind==='take'){equip('hand');beginTransfer(currentEntity,'take',a);}
 else if(a.kind==='put'&&a.visualModel!=='connectedBMS'&&a.visualModel!=='connectedHose'){
  const moving=add(a.visualModel||a.model,a.pos,dynamic,a);currentEntity.visible=false;beginTransfer(moving,'put',a);
 }else{
 const object=a.kind==='put'?heldVisual:currentEntity;const origin=object?.position.clone();animation={a,object,origin,t:0,duration:a.kind==='hold'?a.duration:a.kind==='rotate'?.55:.42};
 }
 $('context').style.opacity='1';$('targetName').textContent=a.label;$('targetHint').textContent='正在操作…';
}
function animate(dt){if(!animation)return;const m=animation;m.t+=dt;const p=Math.min(1,m.t/m.duration),ease=1-Math.pow(1-p,3);const a=m.a;
 $('actionTrack').style.display='block';$('actionBar').style.width=p*100+'%';
 if(m.transfer){
  const smooth=t=>t*t*(3-2*t);const q=m.transfer==='take'?p:1-p;
  m.object.position.copy(m.path.getPoint(smooth(q)));
  const opacity=q>.90?Math.max(0,(1-q)/.10):1;m.object.traverse(o=>{if(o.isMesh&&!o.userData.hitArea)o.material.opacity=opacity;});
  if(m.tool==='probe')world.probeRigs[stationFor[state.stage]].update(m.object);
 }else if(m.object&&m.origin){
  // Connected leads are fitted in place. Never push a camera-held prop
  // straight through the pack while the completed cable is being connected.
  if(a.kind==='put')m.object.visible=false;
  if(a.kind==='rotate')m.object.rotation.y= ease*Math.PI/2;
  if(a.model==='door')m.object.rotation.x=-ease*Math.PI/2;
  if(a.model==='clip')m.object.position.y=m.origin.y-ease*.035;
 }
 if(a.tool&&toolVisual)toolVisual.rotation.z=Math.sin(p*40)*.10;
 if(a.machine)world.rotors.filter(r=>r.userData.station===state.stage||state.stage===4).forEach(r=>r.rotation.y+=dt*8);
 if(p<1)return;animation=null;$('actionTrack').style.display='none';
 if(m.transfer)dispose(m.object);
 if(m.tool){equip(m.tool);beep();buildStage();save();return;}
 if(a.kind==='take'){state.held=a.model;state.tool='hand';}
 if(a.kind==='put'){state.placed.push({...a,stage:state.stage});state.held=null;}
 advance();
}
function updateTarget(){target=null;canvas.classList.remove('object-hover');canvas.classList.toggle('turning-view',active&&!paused&&look.turning());if(!active||paused||state.travel||!task()||animation){outline.visible=false;if(!animation)$('context').style.opacity='0';return;}
 scene.updateMatrixWorld(true);ray.setFromCamera(locked?new T.Vector2():pointer,camera);
 const hits=ray.intersectObjects(entities,true);for(const h of hits){if(h.distance>REACH)continue;let root=h.object;while(root.parent&&!entities.includes(root))root=root.parent;if(!entities.includes(root))continue;
  const blockers=ray.intersectObjects([world.group,dynamic],true).filter(b=>b.object.isMesh&&!b.object.userData.hitArea&&b.object.material.visible!==false&&b.distance<h.distance-.09);const blocked=blockers.some(b=>{let o=b.object;while(o){if(o===root)return false;o=o.parent;}return true;});if(blocked)continue;target=root;break;
 }
 outline.visible=!!target;canvas.classList.toggle('object-hover',!!target);$('context').style.opacity=target?'1':'0';
 if(target){outline.box.setFromObject(target);$('targetName').textContent=target.userData.label;$('targetHint').textContent=target.userData.role==='tool'?'点击拿到手中':task().kind==='put'?'点击此位置放下手中零件':'点击实物进行操作';}
}
function lock(){if(!active||paused)return;try{canvas.requestPointerLock?.()?.catch(()=>toast('当前窗口未开放沉浸视角：按住右键拖动观察，直接点击物体。'));}catch{toast('按住右键拖动观察，直接点击物体。');}}
function unlock(){if(document.pointerLockElement)document.exitPointerLock();}
function openModal(html){paused=true;keys.clear();velocityX=velocityZ=0;look.clear();unlock();document.body.classList.add('menu-open');$('modalContent').innerHTML=html;$('modal').hidden=false;save();}
function closeModal(){paused=false;$('modal').hidden=true;document.body.classList.remove('menu-open');}
function ending(reject){openModal(`<div class="eyebrow">CYCLE COMPLETE</div><h2>${reject?'来料已正确退回':'回路，重新接通。'}</h2><p>${reject?'四项检查已完成，不合格电池未进入回收线。':'旧电池材料完成回收，另一批合格电芯经过装配、检测和包装后出库。'}</p><div class="metrics"><div><strong>${state.actions}</strong>实物操作</div><div><strong>${new Set(state.completed.map(i=>stationFor[i])).size}</strong>完成工位</div><div><strong>${Math.max(1,Math.round(elapsed/60))}</strong>体验分钟</div></div><button id="endExplore" class="primary">自由参观</button>`);$('endExplore').onclick=closeModal;}
function help(){openModal('<div class="eyebrow">FIRST-PERSON / 实物交互</div><h2>走近它，亲手操作。</h2><p>箭头跟随鼠标或触控板移动；指向可操作道具时变成手形，并显示青色轮廓和道具名称，轻点即可操作。W A S D 自由走动，按住左键拖动转向，松开后轻点道具。</p><div class="guide-grid"><div>① 走到工作台边</div><div>② 点击右侧所需工具</div><div>③ 点击固定件、盖板或零件</div><div>④ 点击虚线槽位放置</div></div><p>完成工位后，沿青色地面箭头步行前往下一个平台。不会自动传送，也没有执行步骤按钮。靠近下一工位，任务自动更新。</p><p>触控板也可按住 Control 再按下并拖动来转动视角。Esc 暂停；H 打开帮助；M 查看流程图。</p><p>所有设备处理为游戏化模拟，不可作为现实电池拆解或维修指南。</p><button id="backHelp" class="primary">返回场景</button>');$('backHelp').onclick=closeModal;}
function flow(){openModal(`<h2>工坊流程图</h2><p>7 个工作台，保留 16 道工序；同台连续操作，只需换台 6 次。</p><div class="flow-grid">${workstations.map((s,i)=>`<div class="flow-item ${i===stationFor[state.stage]?'active':''}"><b>${String(i+1).padStart(2,'0')}</b>${s.name}</div>`).join('')}</div><p>回收结束后领取独立新批次 A-014，不使用已破碎的旧电芯进行装配。</p>${state.stage===14&&!state.reportValid?'<label><input id="faultToggle" type="checkbox"> 终检线束异常演练</label>':''}<button id="backFlow" class="primary">返回场景</button>`);$('backFlow').onclick=closeModal;if($('faultToggle')){$('faultToggle').checked=state.fault;$('faultToggle').onchange=e=>{state.fault=e.target.checked;save();};}}
function pause(){if(!active)return;openModal(`<h2>工坊已暂停</h2><p>进度与站位已保存，返回后仍在原地。</p><label>转向灵敏度 <output id="sensitivityValue">${sensitivity.toFixed(2)}×</output><input id="sensitivity" type="range" min="0.5" max="3" step=".05" value="${sensitivity}"></label><p>按住左键拖动转向，轻点操作道具；方向键微调，Q / E 左右转 45°。</p><div class="modal-buttons"><button id="resume" class="primary">返回场景</button><button id="restart">重新开始</button></div>`);$('resume').onclick=closeModal;$('sensitivity').oninput=e=>{sensitivity=Number(e.target.value);$('sensitivityValue').textContent=sensitivity.toFixed(2)+'×';try{localStorage.setItem('revolt-look-sensitivity',String(sensitivity));}catch{}};$('restart').onclick=()=>{openModal('<h2>重新开始？</h2><p>当前浏览器内的本版游戏进度将被替换。</p><button id="confirmRestart">确认重新开始</button><button id="cancelRestart">保留进度</button>');$('cancelRestart').onclick=pause;$('confirmRestart').onclick=()=>start(false);};}
function start(resume=false){state=resume&&saved?{...fresh(),...saved}:fresh();if(!resume)state.sample=$('sampleSelect').value;elapsed=state.seconds;active=true;paused=false;document.body.classList.add('playing');document.body.classList.remove('menu-open');$('intro').hidden=true;$('modal').hidden=true;$('hud').hidden=false;idle.forEach(g=>g.visible=true);finishedScenes.splice(0).forEach(dispose);dispose(route);route=null;$('travelHint').hidden=true;
 if(resume&&state.position&&walkable(state.position[0],state.position[2],world.colliders)){camera.position.fromArray(state.position);[yaw,pitch]=state.look||[0,-.38];}else{camera.position.fromArray(stationFront(positions,state.stage));yaw=0;pitch=-.50;}
 reconcilePlacements();equip(state.tool);buildStage();if(state.travel){entities=[];currentEntity=null;makeRoute(state.travel.from,state.travel.to);renderHUD();}save();toast('箭头跟随鼠标移动 · 手形＋青色描边表示可操作；WASD 走动，左键拖动转向。');}
function move(dt){if(!active||paused||animation){velocityX=velocityZ=0;return;}let f=Number(keys.has('w'))-Number(keys.has('s')),s=Number(keys.has('d'))-Number(keys.has('a'));const len=Math.hypot(f,s)||1,speed=keys.has('shift')?3.6:2.5;f/=len;s/=len;const blend=1-Math.exp(-(f||s?18:28)*dt);velocityX+=((-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed-velocityX)*blend;velocityZ+=((-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed-velocityZ)*blend;const dx=velocityX*dt,dz=velocityZ*dt;
 if(walkable(camera.position.x+dx,camera.position.z,world.colliders))camera.position.x+=dx;if(walkable(camera.position.x,camera.position.z+dz,world.colliders))camera.position.z+=dz;camera.position.y=EYE_HEIGHT;arms.position.y=f||s?Math.sin(performance.now()*.009)*.005:0;
 if(state.travel){const [x,z]=positions[state.travel.to],dist=Math.hypot(camera.position.x-x,camera.position.z-(z+1.30));$('travelDistance').textContent=`${names[state.travel.to]} · ${dist.toFixed(1)} m`;
  const desired=Math.atan2(-(x-camera.position.x),-((z+1.3)-camera.position.z));$('directionArrow').style.transform=`rotate(${(desired-yaw)*-180/Math.PI}deg)`;if(dist<.95)arrive();}
}
function loop(time){requestAnimationFrame(loop);const dt=Math.min((time-previousTime)/1000||.016,.05);previousTime=time;if(active&&!paused){if(!state.ended)elapsed+=dt;look.update(dt);move(dt);camera.rotation.set(pitch,yaw,0);animate(dt);updateProbeCable();updateTarget();if(elapsed-savedAt>4){savedAt=elapsed;save();}}arms.visible=active;world.nav.visible=!!state.travel;world.nav.material.opacity=.6+Math.sin(time*.004)*.2;if(focusTag)focusTag.visible=!state.travel&&!animation;renderer.render(scene,camera);}
window.addEventListener('resize',()=>{if(!camera)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;document.body.classList.toggle('locked',locked);if(!locked){keys.clear();if(active&&!paused)pause();}});
document.addEventListener('pointerlockerror',()=>toast('使用右键拖动观察，左键直接点击场景内物体。'));
window.addEventListener('mousemove',e=>{if(!active||paused)return;pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;const k=e.key.toLowerCase();if(['w','a','s','d','shift','h','m','escape'].includes(k))e.preventDefault();if(!active||e.repeat)return;if(k==='escape'){if(!locked){if(paused)closeModal();else pause();}return;}if(k==='h'){if(paused)closeModal();else help();return;}if(k==='m'){if(paused)closeModal();else flow();return;}if(!paused)keys.add(k);});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();velocityX=velocityZ=0;dragLook=false;save();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!paused)pause();});
$('startBtn').onclick=()=>start();$('continueBtn').onclick=()=>start(true);$('helpBtn').onclick=help;$('pauseBtn').onclick=pause;$('flowBtn').onclick=flow;$('closeModal').onclick=closeModal;$('soundBtn').onclick=()=>{sound=!sound;$('soundBtn').textContent='声音 '+(sound?'开':'关');};document.querySelector('.brand').onclick=e=>{e.preventDefault();if(active)pause();};
function boot(){try{init();}catch(e){console.error(e);$('fatal').hidden=false;$('fatalMessage').textContent='请使用支持 WebGL 2 的桌面浏览器。'+e.message;}}
if(document.fonts){$('startBtn').disabled=true;Promise.all([document.fonts.load('400 16px RevoltCN','回收组装'),document.fonts.load('700 16px RevoltOrbitron','RE:VOLT')]).then(()=>{boot();$('startBtn').disabled=false;}).catch(e=>{$('fatal').hidden=false;$('fatalMessage').textContent='字体未能载入，请重新打开完整的离线游戏文件。';console.error(e);});}else boot();
