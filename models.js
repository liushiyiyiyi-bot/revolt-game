import * as T from './vendor/three.module.js';
import {importedProp} from './imported-models.js';
import {translate,onLanguageChange} from './i18n.js';
export const palette={white:0xdbe3df,dark:0x233640,steel:0x789399,cyan:0x68edcb,amber:0xe9a552,glass:0x8bc7c9};
export const TABLE_Y=1.23,TRAY_Y=1.265;
export const airPorts={origin:[0,TABLE_Y,0],tank:[0,1.70,-.025],canister:[.72,TABLE_Y,.28],canisterPort:[.56,1.52,.28],cap:[.72,1.635,.28]};
const mats=new Map();
export function material(color=palette.white,metal=.25,rough=.4){const key=`${color}-${metal}-${rough}`;if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color,metalness:metal,roughness:rough}));return mats.get(key);}
export const glow=new T.MeshStandardMaterial({color:palette.cyan,emissive:palette.cyan,emissiveIntensity:1.5});
export const glass=new T.MeshStandardMaterial({color:palette.glass,transparent:true,opacity:.2,metalness:.3,roughness:.15,depthWrite:false});
export function box(g,x,y,z,w,h,d,color=palette.white){const m=new T.Mesh(new T.BoxGeometry(w,h,d),typeof color==='object'?color:material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
export function cylinder(g,x,y,z,r,h,color=palette.steel,r2=r){const m=new T.Mesh(new T.CylinderGeometry(r,r2,h,20),typeof color==='object'?color:material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
export function tube(g,points,r=.015,color=palette.dark){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));const m=new T.Mesh(new T.TubeGeometry(curve,20,r,8,false),material(color));m.castShadow=true;g.add(m);return m;}
export function label(text,width=1.8,color='#93f4d8',small=''){
 const c=document.createElement('canvas');c.width=768;c.height=180;const x=c.getContext('2d');
 const paint=()=>{x.fillStyle='#152b35';x.fillRect(0,0,768,180);x.strokeStyle='#65c9b2';x.lineWidth=3;x.strokeRect(3,3,762,174);
 x.fillStyle=color;x.font='700 42px RevoltOrbitron, RevoltCN, sans-serif';x.textAlign='center';x.fillText(translate(text),384,83,718);
 x.font='500 20px RevoltOrbitron, RevoltCN, sans-serif';x.fillStyle='#b4d4d9';x.fillText(translate(small||'RE:VOLT  /  CIRCULAR TECHNOLOGY'),384,130,718);
 // Static horizontal cuts match the HUD typography without flashing.
 if(x.drawImage){const copy=document.createElement('canvas');copy.width=768;copy.height=180;copy.getContext('2d').drawImage(c,0,0);for(const [y,shift] of [[54,-3],[66,3],[77,-2]]){x.fillStyle='#152b35';x.fillRect(14,y,740,2);x.drawImage(copy,14,y,740,2,14+shift,y,740,2);}}
 };paint();const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;const unsubscribe=onLanguageChange(()=>{paint();tx.needsUpdate=true;});tx.addEventListener('dispose',unsubscribe);const s=new T.Sprite(new T.SpriteMaterial({map:tx,depthWrite:false}));s.scale.set(width,width*180/768,1);return s;
}
function screen(g,x,y,z,w=.38,h=.25,text='SYSTEM READY'){box(g,x,y,z,w+.04,h+.04,.035,palette.dark);const source=label(text,w,'#aaf5df','');const l=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:source.material.map,side:T.DoubleSide}));source.material.dispose();l.position.set(x,y,z+.025);g.add(l);}
function handle(g,x,y,z,w=.5){box(g,x-w/2,y,z,.045,.09,.1,palette.dark);box(g,x+w/2,y,z,.045,.09,.1,palette.dark);box(g,x,y+.045,z,w,.045,.08,palette.amber);}
function fasteners(g,w=.8,d=.48,y=.1){for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])cylinder(g,x,y,z,.024,.017,palette.steel);}
const servicePorts=new Map();
function servicePort(g,small=false){
 const key=g.name+(small?'-small':'');
 if(servicePorts.has(key)){for(const part of servicePorts.get(key))g.add(part.clone(true));return g;}
 const y=small?.06:.063,z=small?-.035:0;
 g.updateMatrixWorld(true);
 const shell=[];g.traverse(o=>{if(o.isMesh)shell.push(o);});
 const surface=(yy,zz)=>{const ray=new T.Raycaster(new T.Vector3(-1,yy,zz),new T.Vector3(1,0,0)),hits=[];for(const mesh of shell)T.Mesh.prototype.raycast.call(mesh,ray,hits);return hits.sort((a,b)=>a.distance-b.distance)[0];};
 const skin=surface(y,z);
 const x=skin?.point.x??(small?-.18:-.448);
 const socket=new T.Group();socket.name='recessed-service-socket';g.add(socket);
 // Conform every vertex to the scanned shell; no protruding adapter block.
 for(const [w,h,offset,color] of [[small?.052:.062,small?.040:.045,.0007,palette.steel],[small?.043:.052,small?.031:.035,.001,0x101719]]){
  const geom=new T.PlaneGeometry(w,h,12,8),p=geom.attributes.position;
  for(let i=0;i<p.count;i++){const yy=y+p.getY(i),zz=z+p.getX(i),hit=surface(yy,zz);p.setXYZ(i,(hit?.point.x??x)-offset,yy,zz);}
  geom.computeVertexNormals();const mat=material(color).clone();mat.side=T.DoubleSide;const face=new T.Mesh(geom,mat);face.userData.sharedGeometry=true;socket.add(face);
 }
 const anchor=new T.Object3D();anchor.name='battery-service-port';anchor.position.set(x-.001,y,z);g.add(anchor);
 socket.userData.flush=true;socket.userData.surfaceX=x;
 servicePorts.set(key,[socket.clone(true),anchor.clone()]);
 return g;
}
function sealLeadJoint(lead){
 const a=lead.getObjectByName('connector-tail').position;
 // A closed, overlapping strain relief covers the scanned elliptical cut.
 const sleeve=cylinder(lead,a.x,a.y,a.z-.002,.021,.046,0x181c1b,.018);
 sleeve.rotation.x=Math.PI/2;sleeve.name='sealed-tail-joint';
 return lead;
}
function benchLeadPlug(){
 const g=new T.Group();g.name='bench-tail-plug';
 const body=cylinder(g,0,0,0,.042,.065,0x202a2c,.038);body.rotation.x=Math.PI/2;
 const face=cylinder(g,0,0,-.031,.043,.008,palette.amber);face.rotation.x=Math.PI/2;
 // Male contacts project from the cable end; the receptacle remains flush.
 for(const [x,y] of [[-.018,.012],[.018,.012],[0,-.018]]){
  const pin=box(g,x,y,-.045,.007,.012,.027,palette.steel);pin.name='plug-contact';
 }
 const relief=cylinder(g,0,0,.047,.020,.040,0x181c1b,.017);relief.rotation.x=Math.PI/2;relief.name='sealed-bench-strain-relief';
 const anchor=new T.Object3D();anchor.name='bench-plug-cable-anchor';anchor.position.set(0,0,.062);g.add(anchor);
 return g;
}
export function prop(kind){const imported=importedProp(kind);if(imported){if(kind==='connector'){
 sealLeadJoint(imported);const a=imported.getObjectByName('connector-tail').position;
 // One continuous flat spiral, with a gap between turns. It travels with the plug.
 const points=[a.toArray(),[a.x,.019,-.10],[.20,.019,-.14],[.22,.019,-.30]];
 for(let i=0;i<=160;i++){const t=i/160,angle=-t*Math.PI*4.5,r=.17-.080*t,y=.019+.024*Math.max(0,(t-.92)/.08);points.push([r*Math.cos(angle),y,-.33+r*Math.sin(angle)]);}
 const plug=benchLeadPlug();plug.rotation.y=Math.PI;plug.updateMatrixWorld(true);
 plug.position.copy(new T.Vector3(...points.at(-1)).sub(plug.getObjectByName('bench-plug-cable-anchor').getWorldPosition(new T.Vector3())));imported.add(plug);
 const cable=new T.Mesh(cableGeometry(points,.014),material(0x181c1b,.05,.72));cable.name='continuous-lead-tail';cable.userData.coiled=true;cable.userData.path=points;cable.castShadow=true;imported.add(cable);
 }return ['packBody','battery','crate'].includes(kind)?servicePort(imported):imported;}const g=new T.Group();g.name=kind;
 switch(kind){
 case 'door':box(g,0,.35,0,1.75,.7,.07,palette.dark);box(g,0,.36,.045,1.45,.5,.025,glass);handle(g,.48,.33,.09,.28);break;
 case 'shippingBox':{
  const metal=material(0x9eafb5,.8,.32);
  box(g,0,.02,0,1.58,.04,1.02,metal);box(g,0,.0475,0,1.50,.015,.94,palette.dark);
  for(const x of [-.775,.775])box(g,x,.265,0,.03,.45,1.02,metal);
  for(const z of [-.495,.495])box(g,0,.265,z,1.52,.45,.03,metal);
  for(const x of [-.73,.73])for(const z of [-.45,.45])box(g,x,.27,z,.035,.43,.035,palette.steel);
  for(const x of [-.48,.48]){box(g,x,.38,.52,.085,.13,.02,palette.dark);box(g,x,.39,.534,.055,.085,.016,palette.steel);}
  box(g,0,.25,.513,.30,.11,.006,palette.dark);box(g,0,.25,.518,.23,.025,.004,glow);
  g.userData.innerSize=[1.52,.435,.96];break;
 }
 case 'shippingLid':{
  const metal=material(0x9eafb5,.8,.32);box(g,0,.013,0,1.60,.026,1.04,metal);
  for(const x of [-.787,.787])box(g,x,-.012,0,.026,.024,1.04,metal);
  for(const z of [-.507,.507])box(g,0,-.012,z,1.55,.024,.026,metal);
  for(const x of [-.53,.53])box(g,x,.033,0,.022,.014,.91,palette.steel);
  box(g,0,.029,0,.35,.006,.20,palette.dark);g.userData.fixedAnchor=true;break;
 }
 case 'finishedModule':{
  const body=prop('packBody');body.scale.set(1.5,1,1.54);g.add(body);
  const lid=prop('lid');lid.scale.set(1.5,1,1.54);lid.position.y=.41;g.add(lid);g.scale.setScalar(.8);break;
 }
 case 'wholeModule':{const m=prop('battery');m.scale.set(.618,.64,.882);g.add(m);break;}
 case 'cellPair':for(const x of [-.075,.075]){const cell=fittedProp('cell',3);cell.position.set(x,0,0);g.add(cell);}break;
 case 'emptyFeedBox':case 'feedBox':{
  box(g,0,.014,0,.40,.028,.36,palette.steel);
  for(const x of [-.19,.19])box(g,x,.12,0,.02,.21,.36,palette.dark);
  for(const z of [-.17,.17])box(g,0,.12,z,.36,.21,.02,palette.dark);
  box(g,0,.065,.183,.17,.07,.006,palette.white);
  if(kind==='feedBox'){const pair=prop('cellPair');pair.position.y=.028;g.add(pair);}break;
 }
 case 'clip':box(g,0,.035,0,.18,.07,.16,palette.dark);box(g,0,.087,0,.13,.035,.1,palette.amber);break;
 case 'socket':box(g,0,.05,0,.30,.1,.3,palette.dark);box(g,0,.107,0,.2,.01,.18,glow);break;
 case 'cell': box(g,0,.14,0,.21,.28,.14,palette.steel);box(g,0,.285,0,.22,.027,.15,palette.dark);box(g,0,.015,0,.22,.026,.15,palette.dark);box(g,0,.17,.073,.027,.12,.008,glow);for(const x of [-.064,.064])cylinder(g,x,.31,0,.024,.03,x<0?palette.amber:palette.dark);break;
 case 'pallet':{
  box(g,0,.02,0,.80,.04,.50,palette.dark);
  for(let i=0;i<8;i++){const c=fittedProp('cell',7);c.position.set(-.27+(i%4)*.18,.04,-.11+Math.floor(i/4)*.22);g.add(c);}
  for(const x of [-.39,.39])box(g,x,.045,0,.02,.05,.50,palette.steel);
  break;
 }
 case 'battery':case 'crate': {box(g,0,.09,0,1.08,.18,.66,palette.dark);box(g,0,.18,0,.98,.03,.57,palette.steel);for(let i=0;i<4;i++){const c=prop('cell');c.position.set(-.36+i*.24,.19,0);g.add(c);}for(const x of [-.55,.55])box(g,x,.17,0,.045,.21,.68);handle(g,0,.14,.4,.45);fasteners(g,1,.59,.205);if(kind==='crate'){box(g,0,.48,0,1.1,.12,.68);box(g,0,.49,.351,.36,.05,.01,glow);}break;}
 case 'lid':box(g,0,.04,0,1.08,.08,.68);box(g,0,.087,0,.84,.018,.43,palette.steel);fasteners(g,1,.59,.094);handle(g,0,.05,.37,.45);break;
 case 'pad':box(g,0,.013,0,.48,.026,.32,0x263735);box(g,0,.029,0,.41,.005,.25,0x596a60);break;
 case 'bar':case 'busbar':box(g,0,.016,0,kind==='bar'?.69:.36,.033,.085,kind==='bar'?palette.dark:0xc59056);for(const x of [-.12,.12]){cylinder(g,x,.042,0,.037,.018,palette.steel);cylinder(g,x,.053,0,.019,.009,palette.dark);}break;
 case 'bms':box(g,0,.06,0,.36,.12,.26,palette.dark);box(g,0,.124,0,.33,.015,.23);box(g,0,.136,0,.11,.007,.03,glow);for(let i=0;i<3;i++)box(g,-.1+i*.1,.07,.145,.06,.045,.04,palette.amber);fasteners(g,.28,.18,.14);break;
 case 'card':case 'label':case 'nameplate':box(g,0,.009,0,.35,.018,.23,kind==='card'?palette.dark:palette.white);for(let i=0;i<10;i++)box(g,-.12+i*.025,.02,.035,.008,.003,.08,palette.dark);box(g,0,.021,-.06,.19,.004,.024,glow);break;
 case 'connector':box(g,0,.06,0,.18,.12,.28,palette.dark);box(g,0,.065,-.13,.15,.08,.04,palette.steel);box(g,0,.127,0,.12,.015,.09,palette.amber);tube(g,[[0,.06,.13],[.04,.06,.25],[.17,.035,.31],[.24,.03,.22]],.027);break;
 case 'hose':tube(g,[[-.3,.04,0],[-.2,.1,-.12],[.08,.14,-.12],[.3,.06,.12]],.06,palette.steel);for(const x of [-.3,.3]){const c=cylinder(g,x,.065,x<0?0:.12,.09,.12,palette.dark);c.rotation.z=Math.PI/2;}break;
 case 'connectedHose':{
  const points=[[0,.47,-.025],[0,.47,.15],[.20,.38,.28],[.42,.29,.28],[.56,.29,.28]];
  tube(g,points,.055,palette.steel);
  for(const [p,axis] of [[points[0],[0,0,1]],[points.at(-1),[1,0,0]]]){const c=cylinder(g,...p,.09,.10,palette.dark);c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...axis));}
  g.userData.fixedAnchor=true;g.userData.ports=[airPorts.tank,airPorts.canisterPort];break;
 }
 case 'harness':for(let i=0;i<3;i++){tube(g,[[-.3,.02+i*.009,0],[0,.04+i*.009,-.12],[.23,.02,i*.12]],.011,i===1?palette.amber:palette.dark);box(g,.25,.03,i*.12,.09,.055,.07,palette.dark);}break;
 case 'seal':{const corners=[[-.65,.008,-.40],[.65,.008,-.40],[.69,.008,-.36],[.69,.008,.36],[.65,.008,.40],[-.65,.008,.40],[-.69,.008,.36],[-.69,.008,-.36]];const curve=new T.CurvePath();corners.forEach((p,i)=>curve.add(new T.LineCurve3(new T.Vector3(...p),new T.Vector3(...corners[(i+1)%corners.length]))));const mesh=new T.Mesh(new T.TubeGeometry(curve,80,.008,8,true),material(palette.dark));g.add(mesh);break;}
 case 'material':box(g,0,.13,0,.48,.26,.38,palette.dark);box(g,0,.275,0,.50,.035,.4,palette.steel);box(g,0,.14,.195,.3,.13,.009,glass);for(let i=0;i<18;i++)box(g,Math.sin(i*17)*.17,.05+(i%4)*.04,Math.cos(i*13)*.12,.06,.04,.045,i%3?0x5c6263:0xbe8b52);handle(g,0,.2,.25,.28);break;
 case 'canister':cylinder(g,0,.19,0,.16,.38,palette.dark);cylinder(g,0,.24,0,.164,.2,glass);cylinder(g,0,.39,0,.185,.03,palette.steel);box(g,0,.17,.17,.05,.13,.014,glow);{const port=cylinder(g,-.16,.29,0,.085,.09,palette.steel);port.rotation.z=Math.PI/2;}break;
 case 'cap':cylinder(g,0,.025,0,.16,.05,palette.dark);cylinder(g,0,.055,0,.11,.013,palette.steel);box(g,0,.074,0,.18,.025,.03,palette.amber);break;
 case 'screw':cylinder(g,0,.015,0,.055,.03,palette.steel);box(g,0,.032,0,.065,.003,.014,palette.dark);box(g,0,.032,0,.014,.003,.065,palette.dark);break;
 case 'button':box(g,0,.045,0,.24,.09,.22,palette.dark);cylinder(g,0,.106,0,.065,.035,glow);break;
 case 'terminal':box(g,0,.04,0,.39,.08,.28,palette.dark);box(g,0,.065,0,.33,.017,.21,glow);for(let i=0;i<4;i++)box(g,-.1+i*.063,.08,0,.025,.01,.12,palette.dark);break;
 case 'scanner':case 'probe':box(g,0,.03,0,.15,.055,.3,palette.dark);box(g,0,.064,-.065,.12,.012,.13,glow);box(g,0,.065,-.065,.09,.013,.08,0x143b42);box(g,0,.012,.2,.08,.07,.14,palette.dark);if(kind==='probe'){
  const jack=cylinder(g,0,.025,.277,.018,.034,palette.steel);jack.rotation.x=Math.PI/2;
  const relief=cylinder(g,0,.025,.300,.012,.040,palette.dark);relief.rotation.x=Math.PI/2;relief.name='sealed-probe-joint';
  const anchor=new T.Object3D();anchor.name='probe-cable-anchor';anchor.position.set(0,.025,.3125);g.add(anchor);
 }break;
 case 'driver': {const body=cylinder(g,0,.05,0,.053,.24,palette.white);body.rotation.x=Math.PI/2;const bit=cylinder(g,0,.05,-.2,.012,.18,palette.steel);bit.rotation.x=Math.PI/2;box(g,0,.06,.04,.09,.09,.11,palette.dark);box(g,0,.11,.05,.036,.01,.055,glow);break;}
 case 'torque':box(g,0,.035,0,.07,.07,.37,palette.dark);box(g,0,.035,.13,.09,.085,.11,palette.amber);cylinder(g,0,.036,-.22,.065,.055,palette.steel);break;
 }
 if(kind==='bms')servicePort(g,true);
 return g;
}
export function glove(side=1){const g=new T.Group();box(g,0,0,.15,.12,.11,.31,palette.dark);box(g,0,.015,-.02,.13,.105,.17,0xb3c5c5);box(g,0,.02,.04,.135,.12,.035,palette.steel);for(let i=0;i<4;i++)box(g,-.045+i*.029,-.005,-.125,.025,.06,.085,0xc6d2d0);const thumb=box(g,side*.074,-.015,-.02,.04,.064,.105,0xb3c5c5);thumb.rotation.z=side*.4;return g;}
export const stationFor=[0,1,1,2,2,2,3,4,4,5,5,5,5,5,6,6];
export const workstations=[
 {name:'检测接收',pos:[-7,-3],type:0},
 {name:'预处理与拆解',pos:[-2.4,-3],type:2},
 {name:'破碎与筛分',pos:[2.4,-3],type:3},
 {name:'分选与收集',pos:[7,-3],type:6},
 {name:'领料与 BMS 配置',pos:[7,2.5],type:8},
 {name:'电池组装',pos:[2.4,2.5],type:9},
 {name:'终检与包装',pos:[-2.4,2.5],type:15}
];
export const positions=stationFor.map(i=>workstations[i].pos);
export const names=stationFor.map(i=>workstations[i].name);
// Uniform scale plus rigid rotation; no axis of a cell is stretched independently.
export const CELL_ASSEMBLY_SCALE=2.05;
const cellSourceSize=new T.Box3().setFromObject(prop('cell')).getSize(new T.Vector3());
export const CELL_TOP=1.30+cellSourceSize.z*CELL_ASSEMBLY_SCALE;
export const PAD_TOP=CELL_TOP+.0315;
export const assemblyAnchors={seal:[0,1.664,0],lid:[0,1.68,0],lidScale:[1.5,1,1.54],bms:[.48,PAD_TOP,.13],connector:[.48,PAD_TOP,.215],finalPack:[0,1.23,.10],finalLid:[0,1.558,.10],shippingBox:[0,1.23,.10],packedModule:[0,1.285,.10],shippingLid:[0,1.72,.10]};
export const feedBoxSlot=i=>[-.20+(i%2)*.52,TABLE_Y,-.18+Math.floor(i/2)*.49];
export const recoveryPairSlot=i=>[-1.10+(i%2)*.34,TABLE_Y,-.29+Math.floor(i/2)*.30];
export function fittedProp(kind,stage){
 let g=prop(kind);
 if(kind==='lid'&&stage>=9)g.scale.fromArray(assemblyAnchors.lidScale);
 if(kind==='screw')g.scale.setScalar(.42);
 if(kind==='cap'&&stage===11)g.scale.setScalar(.45);
 if(kind==='clip'&&stage===12)g.scale.setScalar(.15);
 if(kind==='bms'&&stage>=12)g.scale.setScalar(.30);
 if(kind==='harness'&&stage>=12)g.scale.setScalar(.70);
 if(kind==='cell'){
  const source=g;source.scale.multiplyScalar(stage>=9?CELL_ASSEMBLY_SCALE:stage===2?1.05:1.18);
  if(stage>=9)source.rotation.x=-Math.PI/2;
  const bounds=new T.Box3().setFromObject(source),center=bounds.getCenter(new T.Vector3());
  source.position.set(-center.x,-bounds.min.y,-center.z);
  g=new T.Group();g.name='cell';g.add(source);
  g.userData.uniformCellScale=source.scale.x;
 }
 return g;
}
export function connectedBMS(port){
 const g=new T.Group();g.name='connectedBMS';g.userData.fixedAnchor=true;
 const lead=sealLeadJoint(importedProp('connector'));lead.rotation.y=Math.PI/2;lead.updateMatrixWorld(true);
 const mouth=lead.getObjectByName('connector-mouth'),tail=lead.getObjectByName('connector-tail');
 lead.position.copy(new T.Vector3(...port).sub(mouth.getWorldPosition(new T.Vector3())));g.add(lead);g.updateMatrixWorld(true);
 const start=tail.getWorldPosition(new T.Vector3()),left=Math.min(start.x,-1.43);
 const plug=benchLeadPlug();plug.name='front-bms-plug';plug.position.set(-.105,.83,.7425);g.add(plug);g.updateMatrixWorld(true);
 const finish=plug.getObjectByName('bench-plug-cable-anchor').getWorldPosition(new T.Vector3());
 const points=[start.toArray(),[start.x-.065,start.y,start.z],[left,1.29,start.z],[left,1.29,.87],[left,.83,.87],[-.105,.83,.87],finish.toArray()];
 const wire=new T.Mesh(cableGeometry(points,.017),material(0x181c1b,.05,.72));wire.name='bms-bench-cable';wire.castShadow=true;g.add(wire);wire.userData.path=points;
 g.userData.endpoints={module:port,bench:[-.105,.83,.7075]};return g;
}
// All seven benches use the same recessed service panels and a tethered tester.
function outletPanel(parent,name,pos,rotation=0,count=1){
 const panel=new T.Group();panel.name=name;panel.position.fromArray(pos);panel.rotation.y=rotation;parent.add(panel);
 const width=count===2?.46:.26;
 box(panel,0,0,0,width,.20,.001,palette.steel);box(panel,0,0,.0007,width-.025,.17,.0005,palette.dark);
 for(let i=0;i<count;i++){
  const x=(i-(count-1)/2)*.21;
  const rim=cylinder(panel,x,0,.0012,.051,.0003,palette.steel);rim.rotation.x=Math.PI/2;
  const recess=cylinder(panel,x,0,.0015,.044,.0003,0x101c22);recess.rotation.x=Math.PI/2;
  for(const [dx,dy] of [[-.018,.012],[.018,.012],[0,-.018]])box(panel,x+dx,dy,.0018,.009,.017,.0001,palette.steel);
 }
 for(const x of [-width/2+.019,width/2-.019])for(const y of [-.077,.077]){const screw=cylinder(panel,x,y,.001,.004,.0003,palette.white);screw.rotation.x=Math.PI/2;}
 box(panel,width/2-.036,.057,.001,.028,.009,.0003,glow);panel.userData.flush=true;
 return panel;
}
function cableGeometry(points,thickness=.009){
 // Rounded straight runs cannot overshoot into the tabletop like a spline can.
 const p=points.map(v=>new T.Vector3(...v)),path=new T.CurvePath();let from=p[0];
 for(let i=1;i<p.length-1;i++){
  const radius=Math.min(.045,p[i].distanceTo(p[i-1])*.3,p[i].distanceTo(p[i+1])*.3);
  const a=p[i].clone().addScaledVector(p[i-1].clone().sub(p[i]).normalize(),radius);
  const b=p[i].clone().addScaledVector(p[i+1].clone().sub(p[i]).normalize(),radius);
  path.add(new T.LineCurve3(from,a));path.add(new T.QuadraticBezierCurve3(a,p[i],b));from=b;
 }
 path.add(new T.LineCurve3(from,p.at(-1)));
 return new T.TubeGeometry(path,Math.max(96,points.length*4),thickness,12,false);
}
function benchServices(bench,index){
 outletPanel(bench,'front-outlets',[0,.83,.706],0,2);
 outletPanel(bench,'side-outlet',[1.351,.85,.28],Math.PI/2);
 const plug=new T.Group();plug.name='tester-side-plug';bench.add(plug);
 const body=cylinder(plug,1.385,.85,.28,.037,.088,palette.dark);body.rotation.z=Math.PI/2;
 const collar=cylinder(plug,1.363,.85,.28,.047,.018,palette.amber);collar.rotation.z=Math.PI/2;
 const relief=cylinder(plug,1.432,.85,.28,.016,.03,palette.dark);relief.rotation.z=Math.PI/2;
 const instrument=prop('probe');instrument.name='bench-tester';instrument.rotation.y=-Math.PI/2;
 const minY=new T.Box3().setFromObject(instrument).min.y;instrument.position.set(1.18,TABLE_Y-minY,.30);bench.add(instrument);
 instrument.traverse(o=>{if(o.isMesh){const cast=o.raycast;o.raycast=function(...args){if(instrument.visible)cast.apply(this,args);};}});
 const socketEnd=[1.447,.85,.28];let last=null;
 const cable=new T.Mesh(new T.BufferGeometry(),material(palette.amber));cable.name='tester-power-cable';cable.castShadow=true;cable.raycast=()=>{};bench.add(cable);
 const rig={index,instrument,cable,plug,socketEnd,update(held=null){
  instrument.visible=!held;bench.updateWorldMatrix(true,true);
  const anchor=(held||instrument).getObjectByName('probe-cable-anchor');anchor.updateWorldMatrix(true,false);
  const end=bench.worldToLocal(anchor.getWorldPosition(new T.Vector3()));
  const key=[held?1:0,...end.toArray().map(n=>Math.round(n*1000))].join(',');if(key===last)return;last=key;
  const tangent=bench.worldToLocal(anchor.localToWorld(new T.Vector3(0,0,.055)));
  const route=held?[end.toArray(),tangent.toArray(),[end.x,Math.max(end.y,1.30),Math.max(end.z,.9)],[1.54,Math.max(end.y,1.30),.9],[1.54,1.27,.88]]:[end.toArray(),tangent.toArray(),[tangent.x,1.27,.57],[1.54,1.27,.57]];
  route.push([1.54,1.08,.57],[1.54,.85,.45],[1.54,.85,.28],socketEnd);
  cable.geometry.dispose();cable.geometry=cableGeometry(route);cable.userData.endpoints=[end.toArray(),socketEnd];cable.userData.held=!!held;
 }};rig.update();return rig;
}
export function buildWorld(scene){const group=new T.Group();scene.add(group);const stations=[],rotors=[],colliders=[],probeRigs=[];
 const floor=box(group,0,-.13,0,31,.25,23,0x627a7c);floor.material=material(0x627a7c,.25,.6);
 for(let x=-15;x<=15;x+=2)box(group,x,.004,0,.017,.005,22,0x7e9999);for(let z=-11;z<=11;z+=2)box(group,0,.004,z,30,.005,.017,0x7e9999);
 for(const x of [-15.3,15.3]){box(group,x,2.3,0,.25,4.6,23,0x28434d);for(let z=-10;z<=10;z+=3.8){box(group,x*.997,2.35,z,.12,3.7,3.65,palette.white);box(group,x*.99,.4,z,.09,.08,3.3,glow);}}
 box(group,0,2.4,-11.4,31,4.8,.3,palette.dark);box(group,0,2.4,11.4,31,4.8,.3,palette.dark);
 for(let x=-13;x<14;x+=4.4){box(group,x,1.9,-11.15,4.13,2.7,.06,glass);box(group,x,3.7,-11.1,4.2,.1,.2,palette.steel);box(group,x,.46,-11.08,4.2,.08,.07,glow);box(group,x,1.8,11.16,4.13,2.8,.1,0x506b71);}
 for(let i=0;i<35;i++){const h=1+(i*13%11)*.6;box(group,-16+i*.95,h/2,-16-(i%4)*2,.7,h,1.2,i%2?0x618a92:0x829c9e);for(let y=.6;y<h;y+=.65)box(group,-16+i*.95,y,-15.39-(i%4)*2,.45,.08,.015,material(0xe3ba78,0,.8));}
 for(let x=-12;x<=12;x+=6){box(group,x,4.5,0,.15,.2,22,palette.dark);for(const z of [-7,0,7]){box(group,x,4.35,z,3.5,.08,.35,palette.white);box(group,x,4.29,z,3.3,.015,.2,material(0xc7efe6,0,.5));}}
 const sign=label('RE:VOLT   /   循环技术实验室',5.8);sign.position.set(0,3.35,-10.95);group.add(sign);
 workstations.forEach((station,index)=>{const [x,z]=station.pos,i=station.type;const g=new T.Group();g.position.set(x,0,z);group.add(g);stations.push(g);colliders.push({x,z,hw:1.48,hd:.80});
 box(g,0,.57,0,2.7,1.05,1.35,palette.dark);box(g,0,1.13,0,2.95,.15,1.6);box(g,0,1.218,0,2.72,.024,1.36,0x799397);box(g,0,.75,.69,2.3,.6,.03,0x37535d);box(g,0,.42,.73,2.1,.025,.015,glow);for(const dx of [-1.2,1.2])box(g,dx,.1,0,.22,.2,1.05,palette.dark);
 box(g,-.8,.77,.73,.58,.34,.04);box(g,-.8,.8,.76,.18,.02,.03,palette.dark);box(g,.85,.7,.74,.5,.42,.04,palette.steel);for(let j=0;j<5;j++)box(g,.85,.55+j*.07,.77,.38,.015,.025,palette.dark);
 probeRigs.push(benchServices(g,index));
 const l=label(`${String(index+1).padStart(2,'0')}  ${station.name}`,2.1);l.position.set(0,2.96,-.53);g.add(l);
 const trayZ=i===15?.24:.1,trayX=i===15?-1.19:i===9?-1.13:-1.03;
 if(i!==3&&i!==15){box(g,trayX,TABLE_Y+.0175,trayZ,i===9?.60:.47,.035,i===9?.86:.8,palette.dark);for(let j=0;j<3;j++)box(g,trayX,TRAY_Y-.001,trayZ-.28+j*.22,i===9?.56:.43,.002,.016,palette.steel);}
 if(i===3){
  // Machine inlet has a real supporting shelf, not an airborne drop target.
  box(g,.1,1.685,-.40,.55,.03,.42,palette.steel).name='feed-shelf';
  for(const x of [-.145,.345])box(g,x,1.45,-.59,.035,.44,.035,palette.dark);
 }
 if([1,3,5,14].includes(i)){box(g,0,1.95,-.6,2.2,1.65,.18);box(g,0,1.96,-.48,1.82,1.18,.02,palette.dark);box(g,0,1.93,-.44,1.65,1.04,.035,glass);screen(g,-.8,2.05,-.42,.24,.25,'ONLINE');for(let j=0;j<5;j++){const c=cylinder(g,-.56+j*.28,1.91,-.5,.06,.67,palette.steel);c.userData.station=i;rotors.push(c);}box(g,0,2.85,-.4,1.7,.055,.03,glow);}
 if(i===4){cylinder(g,0,1.57,-.2,.72,.42,palette.steel);cylinder(g,0,1.82,-.2,.75,.09,palette.dark);cylinder(g,0,1.78,-.2,.71,.3,glass);const r=cylinder(g,0,1.64,-.2,.68,.015,palette.dark);rotors.push(r);for(let a=0;a<12;a++){const q=box(g,0,1.67,-.2,1.25,.007,.012,palette.steel);q.rotation.y=a*Math.PI/12;}}
 if(i===6){
  cylinder(g,0,1.98,-.35,.48,1.48,palette.steel,.25);cylinder(g,0,2.7,-.35,.5,.07,palette.dark);
  const inlet=[-.34,2.39,-.35];tube(g,[[-1,1.29,-.35],[-1,2.23,-.35],[-.76,2.39,-.35],inlet],.11,palette.steel).name='connected-inlet';
  const flange=cylinder(g,-.43,2.39,-.35,.16,.16,palette.dark);flange.rotation.z=Math.PI/2;flange.name='inlet-flange';
  cylinder(g,0,1.26,-.35,.28,.12,palette.dark);box(g,0,1.21,-.35,.72,.08,.64,palette.steel);
  const outlet=cylinder(g,0,1.70,-.035,.115,.11,palette.dark);outlet.rotation.x=Math.PI/2;outlet.name='tank-transfer-port';
  box(g,0,2.18,.115,.14,.65,.025,glow);
 }
 if(i===7){for(let row=0;row<2;row++)for(let col=0;col<5;col++){const c=prop('cell');c.position.set(-.65+col*.29,1.26+row*.48,-.4);g.add(c);}box(g,0,2.36,-.6,1.8,.08,.65);box(g,0,1.81,-.6,1.8,.06,.65);}
 if(i===8){box(g,0,1.31,-.3,1.2,.15,.6,palette.dark);screen(g,0,1.92,-.66,.75,.40,'BMS / CONFIG');}
 if(i>=9&&i<=13){box(g,0,1.25,0,1.7,.045,1.1,palette.dark);box(g,1.1,1.8,-.6,.1,1.2,.13,palette.dark);screen(g,.95,2.02,-.45,.46,.3,'ASSEMBLY');}
 if(i===15){
  const printer=new T.Group();printer.name='labelPrinter';g.add(printer);
  box(printer,-1.19,1.36,-.42,.34,.26,.34,palette.dark);box(printer,-1.19,1.495,-.42,.32,.01,.32);
  box(printer,-1.19,1.245,-.12,.32,.03,.22,palette.steel);box(printer,-1.19,1.264,-.12,.27,.008,.18,palette.white);
 }
 });
 for(const z of [-3.2,2.8,9])for(let x=-11;x<12;x+=1.2)box(group,x,.013,z,.48,.006,.035,glow);
 const nav=new T.Mesh(new T.RingGeometry(.32,.4,40),new T.MeshBasicMaterial({color:palette.cyan,transparent:true,opacity:.8,side:T.DoubleSide}));nav.rotation.x=-Math.PI/2;nav.position.y=.02;group.add(nav);
 return{group,stations,rotors,colliders,nav,probeRigs};
}
