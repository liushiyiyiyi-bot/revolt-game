// Trackpad-friendly camera controls, independent of gameplay and pointer lock.
export function createLookControls({canvas,host=window,enabled,sensitivity,turn,click=()=>{},status=()=>{}}){
 const held=new Set();let dragging=false,last=null,press=null,pendingX=0,pendingY=0;
 const queue=(x,y)=>{pendingX+=x;pendingY+=y;};
 const editing=e=>['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)||e.target?.isContentEditable;
 const valid=e=>enabled()&&!editing(e);
 const key=e=>e.key.toLowerCase();
 const hint=()=>status(dragging?'拖动转向中 · 松开左键结束':'按住左键拖动转向 · 轻点操作道具');
 const clear=()=>{held.clear();dragging=false;last=null;press=null;pendingX=0;pendingY=0;hint();};
 host.addEventListener('keydown',e=>{const k=key(e);if(!valid(e)||![' ','arrowleft','arrowright','arrowup','arrowdown','q','e','shift'].includes(k))return;e.preventDefault();held.add(k);if(!e.repeat&&(k==='q'||k==='e'))turn(k==='q'?Math.PI/4:-Math.PI/4,0);hint();});
 host.addEventListener('keyup',e=>{held.delete(key(e));hint();});
 canvas.addEventListener('mousedown',e=>{if(!valid(e)||![0,2].includes(e.button))return;press={x:e.clientX,y:e.clientY,button:e.button,time:performance.now(),modified:e.ctrlKey};dragging=e.button===2||e.ctrlKey;last={x:e.clientX,y:e.clientY};e.preventDefault();hint();});
 host.addEventListener('mouseup',e=>{const p=press,wasDragging=dragging;press=null;dragging=false;hint();if(p&&e.button===0&&p.button===0&&!p.modified&&!wasDragging&&!held.has(' ')&&performance.now()-p.time<450&&valid(e))click(e);});
 host.addEventListener('mousemove',e=>{const previous=last;last={x:e.clientX,y:e.clientY};if(!valid(e)||!previous)return;if(press&&!dragging&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>5){dragging=true;hint();}if(!dragging&&!held.has(' '))return;const dx=Math.max(-120,Math.min(120,e.clientX-previous.x)),dy=Math.max(-120,Math.min(120,e.clientY-previous.y));queue(-dx*.0032*sensitivity(),-dy*.0032*sensitivity());});
 canvas.addEventListener('wheel',e=>{if(!valid(e)||e.ctrlKey)return;e.preventDefault();const unit=e.deltaMode===1?16:e.deltaMode===2?600:1;const clamp=n=>Math.max(-100,Math.min(100,n));turn(-clamp(e.deltaX*unit)*.0028*sensitivity(),-clamp(e.deltaY*unit)*.0028*sensitivity());},{passive:false});
 host.addEventListener('blur',clear);
 return {
  turning:()=>dragging||held.has(' '),clear,
  update(dt){if(!enabled()){clear();return;}const speed=1.25*sensitivity()*(held.has('shift')?1.7:1)*Math.min(dt,.05);const dx=Number(held.has('arrowleft'))-Number(held.has('arrowright')),dy=Number(held.has('arrowup'))-Number(held.has('arrowdown'));if(dx||dy)queue(dx*speed,dy*speed);const blend=1-Math.exp(-32*dt),x=pendingX*blend,y=pendingY*blend;pendingX-=x;pendingY-=y;if(Math.abs(x)+Math.abs(y)>.000001)turn(x,y);},
 };
}
