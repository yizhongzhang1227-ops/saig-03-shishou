// All distances in original raster pixels. Only body landmarks enter the rules.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pair=(p,i)=>({x:(p[i].x+p[i+1].x)/2,y:(p[i].y+p[i+1].y)/2,v:(p[i].v+p[i+1].v)/2});
// A partial view is an independent review cue, never full-body evidence.
export function torsoCue(p,W,H){
 if(!p)return null;
 const keys=[11,12,23,24];
 if(keys.some(i=>p[i].v<.75||p[i].x<0||p[i].y<0||p[i].x>=W||p[i].y>=H))return null;
 const s=pair(p,11),h=pair(p,23),len=dist(s,h);
 const angle=Math.atan2(Math.abs(s.y-h.y),Math.abs(s.x-h.x))*180/Math.PI;
 if(len<.23*Math.max(W,H)||angle>24||Math.abs(p[11].y-p[12].y)<len*.19)return null;
 const exit=h.x+(h.x-s.x);
 if(exit>=0&&exit<=W)return null;
 const points=Object.fromEntries(keys.map(i=>[i,p[i]]));
 const bounds=(axis,bound)=>[Math.max(0,Math.min(...keys.map(i=>p[i][axis]))-.18*len),Math.min(bound,Math.max(...keys.map(i=>p[i][axis]))+.18*len)];
 const [a,b]=bounds('x',W),[c,d]=bounds('y',H);
 return {state:'partial',label:'横卧线索 · 下肢不全',reason:'肩髋清晰且接近水平，腿部证据不足。仅记录局部线索，请人工核对。',center:h,len,angle,box:[a,c,b,d],points}
}
export function measure(p,W,H){
 const unclear=reason=>({state:'unknown',label:'姿态不清',reason});
 if(!p)return unclear('没有清晰的单人姿态。请人工查看原图。');
 const [s,h,k,a]=[11,23,25,27].map(i=>pair(p,i));
 const len=dist(s,h);
 if(Math.min(s.v,h.v)<.56||Math.min(k.v,a.v)<.38||len<.055*Math.max(W,H)||
   [s,h,k,a].some(q=>q.x<0||q.y<0||q.x>W||q.y>H))
   return unclear('肩髋或腿部证据不足，无法判断支撑关系。');
 const angle=Math.atan2(Math.abs(s.y-h.y),Math.abs(s.x-h.x))*180/Math.PI;
 const flat=Math.abs(s.x-a.x)/len, lift=(a.y-h.y)/len;
 const band=(Math.max(s.y,h.y,k.y,a.y)-Math.min(s.y,h.y,k.y,a.y))/len;
 const points=[11,12,13,14,15,16,23,24,25,26,27,28].filter(i=>p[i].v>.35);
 const box=axis=>points.map(i=>p[i][axis]);
 const b=[Math.max(1,Math.min(...box('x'))-.6*len),Math.max(1,Math.min(...box('y'))-.55*len),Math.min(W-1,Math.max(...box('x'))+.5*len),Math.min(H-1,Math.max(...box('y'))+.55*len)];
 const common={angle,flat,lift,band,box:b,center:h,len,points:Object.fromEntries(points.map(i=>[i,p[i]]))};
 if(angle<=30&&flat>=1.28&&band<1.18&&Math.abs(lift)<.82)
  return {...common,state:'low',label:'疑似倒地姿态',reason:'躯干接近水平，肩踝横向展开，腿部未形成明显支撑。'};
 if(angle<=30&&flat>=1.28)
  return {...common,...unclear('躯干倾斜，但肩踝高度或腿部支撑关系不明确。')};
 if(angle<54&&lift>.64)
  return {...common,state:'normal',label:'弯腰或屈身',reason:'躯干前倾，踝部明显低于髋部，仍有腿部支撑。'};
 if(lift<1.17||Math.abs(h.y-k.y)/len<.40)
  return {...common,state:'normal',label:'坐姿或蹲姿',reason:'腿部屈曲，肩踝没有沿地面充分展开。'};
 return {...common,state:'normal',label:'未见倒地姿态',reason:'未同时满足躯干水平、身体展开及低位条件。'}
}
export const GAP=3000;
export function analyze(frames,threshold=10){
 if(!Number.isInteger(threshold)||threshold<1||threshold>60)throw Error('提示时长须为 1 至 60 的整数。');
 let start=null,last=null,fired=false;const alerts=[];
 const rows=frames.map((f,i)=>{
   if(!Number.isSafeInteger(f.t)||!Number.isFinite(new Date(f.t).getTime())||last&&f.t<=last.t)throw Error('有无效、重复或倒序时间，请检查拍摄时间。');
   let reset='';
   if(last&&f.t-last.t>GAP)reset='间隔超过 3 秒';
   else if(last&&last.camera!==f.camera)reset='位置发生变化';
   else if(start!==null&&['low','partial'].includes(f.state)&&f.state!==last.state)reset='证据类型改变';
   else if(start!==null&&['low','partial'].includes(f.state)&&dist(f.center,last.center)>Math.max(f.len,last.len)*.84)reset='髋部位置突变';
   if(!['low','partial'].includes(f.state)||reset){start=null;fired=false}
   if(['low','partial'].includes(f.state)&&start===null)start=i;
   const duration=start===null?0:f.t-frames[start].t;
   const trigger=!fired&&duration>threshold*1000;
   if(trigger){alerts.push({index:i,first:start,duration});fired=true}
   last=f;
   return {...f,index:i,start,duration,trigger,fired,reset};
 });
 return {rows,alerts};
}
export function parseStamp(s){
 const m=s.match(/^(\d{4})-?(\d\d)-?(\d\d)[_T ](\d\d):?(\d\d):?(\d\d)(?:[._](\d{3}))?$/);
 if(!m)throw Error('时间须为 YYYYMMDD_HHMMSS，可加三位毫秒。');
 const [,y,mo,d,h,mi,se,ms='000']=m;
 const iso=y+'-'+mo+'-'+d+'T'+h+':'+mi+':'+se+'.'+ms;
 const t=Date.parse(iso+'+08:00');
 if(!Number.isFinite(t)||new Date(t+28800000).toISOString().slice(0,23)!==iso)throw Error('拍摄时间无效，请检查年月日与时分秒。');
 return t;
}
export function localTime(t){return new Date(t+28800000).toISOString().slice(0,23).replace('T',' ')}
export function prepare(files,mode,stamp,step){
 if(!files.length||files.length>90)throw Error('一次请选择 1 至 90 张图片。');
 if(!files.every(f=>/\.(png|jpe?g|webp)$/i.test(f.name)&&f.size<=16*1024*1024))throw Error('仅接受每张不超过 16 MB 的 JPG、PNG 或 WebP 图片。');
 const sorted=[...files].sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}));
 if(new Set(sorted.map(f=>f.name)).size!==files.length)throw Error('存在同名图片。请先按拍摄顺序编号。');
 if(mode==='filenames'){
  const plan=sorted.map(f=>({file:f,t:parseStamp(f.name.replace(/\.[^.]+$/,''))})).sort((a,b)=>a.t-b.t);
  if(plan.some((f,i)=>i&&f.t===plan[i-1].t))throw Error('有重复拍摄时间，请检查文件名。');
  return plan;
 }
 if(!Number.isFinite(step)||step<.1||step>60)throw Error('真实采样间隔须在 0.1 到 60 秒之间。');
 const t0=parseStamp(stamp.length===16?stamp+':00':stamp);
 return sorted.map((f,i)=>({file:f,t:t0+Math.round(i*step*1000)}));
}
