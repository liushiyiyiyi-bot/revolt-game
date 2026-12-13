import {catalog} from './translations.js';
let language='zh';
try{language=new URLSearchParams(location.search).get('lang')||document.documentElement?.dataset.defaultLang||localStorage.getItem('revolt-language')||'zh';}catch{}
if(!['zh','en'].includes(language))language='zh';
const listeners=new Set(),pairs=Object.entries(catalog).sort((a,b)=>b[0].length-a[0].length);
export const getLanguage=()=>language;
export function translate(value,lang=language){
 const source=String(value);if(lang!=='en')return source;
 const core=source.trim();if(catalog[core])return source.replace(core,catalog[core]);
 const patterns=[
  [/^电芯 (\d+) 放入运输载具$/,'Place cell $1 in the transport carrier'],
  [/^取出第 (\d+) 组电芯 · 2 枚$/,'Pick up cell pair $1 · 2 cells'],
  [/^放入 (\d+) 号物料盒 · 2\/2$/,'Place pair in material box $1 · 2/2'],
  [/^拿起 (\d+) 号已装料盒$/,'Pick up loaded box $1'],
  [/^将 (\d+) 号物料盒送入进料口$/,'Feed material box $1 into the inlet'],
  [/^运输载具已收纳 (\d+)\/8 枚电芯。$/,'Transport carrier loaded: $1/8 cells.'],
  [/^(\d+) 号盒装入 2 枚，累计 (\d+)\/8 枚。$/,'Box $1 loaded with 2 cells. Total: $2/8.'],
  [/^已送入 (\d+)\/4 盒 · (\d+)\/8 枚电芯。$/,'Fed $1/4 boxes · $2/8 cells.'],
  [/^装配槽位 (\d+)\/8 已确认。$/,'Assembly slot $1/8 confirmed.']
 ];
 for(const [pattern,replacement] of patterns)if(pattern.test(core))return source.replace(core,core.replace(pattern,replacement));
 let result=source;for(const [zh,en]of pairs)result=result.split(zh).join(en);
 return result.replace(/，/g,', ').replace(/。/g,'. ').replace(/：/g,': ').replace(/；/g,'; ').replace(/（/g,' (').replace(/）/g,')').replace(/「|」/g,'"');
}
export function onLanguageChange(callback){listeners.add(callback);return()=>listeners.delete(callback);}
export function setLanguage(value){if(!['zh','en'].includes(value))return;language=value;try{localStorage.setItem('revolt-language',value);}catch{}for(const fn of listeners)fn();}
// Preserve original strings per text node/attribute, so live diagnostics,
// dialogs and repeated toggles remain reversible without changing game data.
export function installLanguageUI(){
 if(typeof MutationObserver==='undefined')return;
 const originals=new WeakMap(),attributes=new WeakMap();let observer;
 const sync=()=>{
  observer?.disconnect();document.documentElement.lang=language==='en'?'en':'zh-CN';
  document.title='RE:VOLT GAME';
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let node;while(node=walker.nextNode()){
   if(node.parentElement?.closest('script,style,[data-no-translate]'))continue;
   const old=originals.get(node);const source=old&&node.nodeValue===old.output?old.source:node.nodeValue;
   const output=translate(source);if(output!==node.nodeValue)node.nodeValue=output;originals.set(node,{source,output});
  }
  for(const el of document.querySelectorAll('[title],[aria-label],[alt]')){
   if(el.closest('[data-no-translate]'))continue;
   const record=attributes.get(el)||{};
   for(const key of ['title','aria-label','alt'])if(el.hasAttribute(key)){const current=el.getAttribute(key),old=record[key],source=old&&current===old.output?old.source:current,output=translate(source);if(current!==output)el.setAttribute(key,output);record[key]={source,output};}
   attributes.set(el,record);
  }
  document.querySelectorAll('[data-language]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===language)));
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','alt']});
 };
 observer=new MutationObserver(sync);onLanguageChange(sync);sync();
 const button=document.getElementById('languageButton'),menu=document.getElementById('languageMenu');
 const close=()=>{menu.hidden=true;button.setAttribute('aria-expanded','false');};
 button.onclick=e=>{e.stopPropagation();menu.hidden=!menu.hidden;button.setAttribute('aria-expanded',String(!menu.hidden));if(!menu.hidden)menu.querySelector('[data-language="'+language+'"]').focus();};
 menu.addEventListener('click',e=>{const option=e.target.closest('[data-language]');if(option){setLanguage(option.dataset.language);close();button.focus();}e.stopPropagation();});
 document.addEventListener('click',e=>{if(!e.target.closest('#languageControl'))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){close();button.focus();e.stopImmediatePropagation();}},true);
}
