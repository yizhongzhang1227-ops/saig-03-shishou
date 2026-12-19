const key='shishou-v3-practice';
export const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export const digest=obj=>hash(new TextEncoder().encode(JSON.stringify(obj)));
export function historyList(){
 try{
  const rows=JSON.parse(localStorage.getItem(key)||'[]');
  return Array.isArray(rows)?rows.filter(x=>x&&x.version==='3.0'&&typeof x.digest==='string'&&Array.isArray(x.actions)).slice(0,20):[]
 }catch{return []}
}
export function persist(item){
 try{const before=historyList();localStorage.setItem(key,JSON.stringify([item,...before.filter(x=>x.id!==item.id)].slice(0,20)));return true}catch{return false}
}
export function forget(){localStorage.removeItem(key)}
export function assessment(f){
 return {t:f.t,sha256:f.sha,state:f.state,camera:f.camera,reset:f.reset||'',duration:f.duration,trigger:f.trigger,reason:f.reason,angle:f.angle==null?null:+f.angle.toFixed(2),center:f.center?[f.center.x,f.center.y]:null,len:f.len??null,route:f.route||'pose',box:f.box||null,extraBoxes:f.others?.map(o=>o.box)||[],computeMs:f.ms}
}
export function count(rows){
 return Object.fromEntries(['normal','low','partial','region','trunk','unknown'].map(k=>[k,rows.filter(r=>r.state===k).length]));
}
export const offset=ms=>String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
export const kind=r=>r.state==='partial'?'横卧线索 · 下肢不全':'疑似倒地';
export const clipInfo={};
