import {assemblyAnchors,TABLE_Y,TRAY_Y,CELL_TOP,PAD_TOP,airPorts,feedBoxSlot,recoveryPairSlot} from './models.js';
// Shared world-space rules: no action is allowed through a HUD control.
export const REACH=2.05;
export const EYE_HEIGHT=1.88;
export function walkable(x,z,colliders){return Math.abs(x)<14.7&&Math.abs(z)<10.8&&!colliders.some(c=>Math.abs(x-c.x)<c.hw+.14&&Math.abs(z-c.z)<c.hd+.14);}
export function stationFront(positions,index){const [x,z]=positions[index];return [x,EYE_HEIGHT,z+1.30];}
export function cellSlot(i){return [-.574+i*.164,1.30,0];}
export function physicalTask(stage,index,task){
 const a={...task,pos:task.pos?[...task.pos]:[0,1.30,.4]};
 if(a.kind==='take')a.pos=[-1.05,TRAY_Y,.30];
 if(a.kind==='take'&&a.model==='connector')a.pos=[-1.10,TRAY_Y,.30];
 if(a.kind==='put'&&!task.pos)a.pos=[0,TABLE_Y,.24];
 if(a.tool&&!task.pos)a.pos=[.12,TABLE_Y,.55];
 if(a.model==='terminal'){a.pos=[.48,TABLE_Y,.52];}
 if(a.kind==='hold'&&a.model==='button')a.pos=[-.74,TABLE_Y,.48];
 if(a.kind==='press'){
  if(/护门|护罩/.test(a.label)){a.model='door';a.pos=[0,TABLE_Y,-.12];}
  else if(/锁|线夹/.test(a.label)){a.model='clip';a.pos=task.pos||[-.92,TABLE_Y,.65];}
  else {a.model='terminal';a.pos=[.48,TABLE_Y,.52];}
 }
 if(stage===0&&a.kind==='rotate')a.pos=[0,1.28,0];
 if(stage===2){
  if(a.model==='lid'){a.pos=a.kind==='take'?[0,1.69,0]:[-1.07,TRAY_Y,0];if(a.kind==='put')a.rotation=1;}
  if(a.model==='pad'){a.pos=a.kind==='take'?[0,1.65125,0]:[-1.07,TRAY_Y+.09,0];if(a.kind==='put')a.onCover=true;}
  if(a.model==='cell'){const i=Math.floor((index-8)/2);a.pos=a.kind==='take'?[-.33+(i%4)*.22,1.31,-.14+Math.floor(i/4)*.28]:[.72,TABLE_Y,-.52+i*.15];}
  if(a.model==='screw'){a.pos=[-.43+(index%2)*.86,1.78,-.25+Math.floor(index/2)*.50];a.onCover=true;}
 }
 if([3,4,5,7].includes(stage)&&a.kind==='put')a.pos[1]=TABLE_Y;
 if(a.kind==='take'&&a.model==='pallet'){a.pos=[0,TABLE_Y,.1];}
 if(stage===7&&a.model==='pallet')a.pos=[0,TABLE_Y,.36];
 if(stage===3){
  if(a.model==='cellPair'){a.pos=a.kind==='take'?recoveryPairSlot(a.boxIndex):feedBoxSlot(a.boxIndex).map((v,i)=>i===1?v+.028:v);}
  if(a.model==='feedBox'){a.pos=a.kind==='take'?feedBoxSlot(a.boxIndex):[.10,1.70,-.40];}
  if(index>=16){if(a.model==='material')a.pos=[.12,TABLE_Y,.30];if(a.model==='terminal'||a.model==='button')a.pos=[-.78,TABLE_Y,.48];}
 }
 if(stage===6){
  if(a.model==='hose'&&a.kind==='put'){a.visualModel='connectedHose';a.pos=[...airPorts.origin];a.fixedAnchor=true;}
  if(a.model==='canister'&&a.kind==='put')a.pos=[...airPorts.canister];
  if(a.model==='cap'&&a.kind==='put')a.pos=[...airPorts.cap];
 }
 if(stage===9&&a.kind==='put'){a.pos=cellSlot(a.placedCell);a.rotation=0;}
 if(stage===8){
  if(a.model==='bms'&&a.kind==='put')a.pos=[0,1.385,-.30];
  if(a.model==='connector'&&a.kind==='put')a.pos=[.48,TABLE_Y,.24];
  if(a.model==='terminal'||a.model==='button')a.pos=[-.34,TABLE_Y,.48];
 }
 if(stage>=10&&stage<=12&&a.kind!=='take'){
  if(a.model==='pad')a.pos[1]=CELL_TOP;
  if(a.model==='bar')a.pos=[0,PAD_TOP,.18];
  if(a.model==='busbar')a.pos=[a.pos[0],CELL_TOP,-.20];
  if(a.model==='screw'){
   a.pos=stage===10?[0,PAD_TOP+.033,.18]:[a.pos[0],CELL_TOP+.033,-.20];
   a.onSupport=stage===10?'bar':'busbar';
  }
  if(a.model==='cap'){a.pos=[0,CELL_TOP+.033,-.20];a.onSupport='busbar';}
  if(a.model==='harness')a.pos=[-.40,PAD_TOP,.04];
  if(a.model==='clip'){a.pos=[a.pos[0],1.664,.40];}
  if(a.model==='bms')a.pos=[...assemblyAnchors.bms];
  if(a.model==='connector')a.pos=[...assemblyAnchors.connector];
  if(a.kind==='put'&&['bms','connector'].includes(a.model))a.frontHint=a.model==='bms'?'BMS · 前侧安装位':'插头 · 前侧接口';
 }
 if(stage===13&&a.model==='seal'&&a.kind==='put')a.pos=[...assemblyAnchors.seal];
 // The inspection card gets its own clear tabletop bay, outside the pack tray.
 if(stage===13&&a.model==='nameplate')a.pos=[-1.03,TRAY_Y,.35];
 if(stage===13&&a.model==='lid'){a.pos=a.kind==='take'?[-1.13,TRAY_Y,.1]:[...assemblyAnchors.lid];if(a.kind==='take'){a.rotation=1;a.looseScale=.50;}}
 if(stage===13&&a.model==='screw'){const n=index-5;a.pos=[-.645+(n%2)*1.29,1.77,-.385+Math.floor(n/2)*.77];a.onCover=true;}
 if(stage===14&&a.model==='connector'&&a.kind==='put')a.pos=[.98,TABLE_Y,.62];
 if(stage===14&&(a.model==='terminal'||a.model==='button'))a.pos=[-1.19,TABLE_Y,.50];
 if(stage===15){
  if(a.kind==='take')a.pos[1]=TABLE_Y;
  if(a.model==='nameplate'||a.model==='label'&&a.kind==='put'){a.pos=[.10,1.73,.10];a.onCover=true;}
  if(a.model==='label'&&a.kind==='take')a.pos=[-1.19,1.268,-.12];
  if(a.model==='finishedModule')a.pos=a.kind==='take'?[...assemblyAnchors.finalPack]:[...assemblyAnchors.packedModule];
  if(a.model==='shippingLid'){a.pos=a.kind==='take'?[-1.19,TABLE_Y,.24]:[...assemblyAnchors.shippingLid];if(a.kind==='take'){a.rotation=1;a.looseScale=.40;a.ground=true;}}
  if(a.kind==='press')a.pos=[-1.19,TABLE_Y,.50];
 }
 if(a.kind==='put'&&a.model==='connector'){
  a.visualModel='connectedBMS';a.pos=[0,0,0];a.fixedAnchor=true;
  a.frontHint='接头线 · 连接左侧插口与台前插座';
 }
 return a;
}
// Manhattan path through front aisles, using side aisle for a row change.
export function routePoints(from,to,positions){
 const [x,z]=positions[from],[nx,nz]=positions[to],front=z+1.55,next=nz+1.55;
 if(z===nz)return [[x,front],[nx,next]];
 const side=x>=0?Math.max(x,nx)+2.25:Math.min(x,nx)-2.25;
 return [[x,front],[side,front],[side,next],[nx,next]];
}
