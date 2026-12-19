// Recheck difficult images from pixels only. Coordinates stay in the original raster.
import {bodies,focus} from './extra.mjs';
const mean=(p,i)=>({x:(p[i].x+p[i+1].x)*.5,y:(p[i].y+p[i+1].y)*.5,v:(p[i].v+p[i+1].v)*.5});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const axial=(a,b)=>Math.atan2(Math.abs(a.y-b.y),Math.abs(a.x-b.x))*180/Math.PI;
function common(a,p,keys,route){
 const s=mean(p,11),h=mean(p,23),k=mean(p,25),f=mean(p,27);
 const len=distance(s,h),angle=axial(s,h);
 const points=Object.fromEntries(keys.filter(i=>p[i].v>.17&&p[i].x>=0&&p[i].x<a.width&&p[i].y>=0&&p[i].y<a.height).map(i=>[i,p[i]]));
 const range=(xy,max)=>[Math.max(0,Math.min(...Object.values(points).map(q=>q[xy]))-len*.45),Math.min(max,Math.max(...Object.values(points).map(q=>q[xy]))+len*.45)];
 const [l,r]=range('x',a.width),[u,d]=range('y',a.height);
 return {s,h,k,f,pose:{angle,len,center:h,route,points,box:[l,u,r,d],flat:keys.length>4?Math.abs(s.x-f.x)/len:undefined}}
}
const limbs=[11,12,23,24,25,26,27,28];
function inside(a,q){return q.x>=0&&q.x<a.width&&q.y>=0&&q.y<a.height}
function pass(a,b,z,rot=0){return focus(a,b,z,rot)}
function scope(a,boxes){
 // A verified upright person is evidence only for that rectangle. It never clears a crowd.
 let candidates=boxes.filter(b=>b.score>=.36&&b.h>1.47*b.w&&b.h>=34&&b.h<a.height*.45);
 const accepted=[];
 for(const b of candidates.slice(0,10)){
  const p=pass(a,b,1.29);
  const {s,h,k,f,pose}=common(a,p,limbs,'person+pose');
  if([s,h,k,f].some(q=>!inside(a,q)||q.v<.20)||Math.min(s.v,h.v)<.31||pose.angle<54||!(s.y<h.y&&h.y<k.y&&k.y<f.y))continue;
  if(f.y-s.y<b.h*.5||f.y-s.y>b.h*1.12||Math.abs(h.x-b.x-b.w/2)>b.w*.55||Math.abs(f.x-s.x)>b.h*.45)continue;
  if(accepted.some(x=>distance(x.center,h)<b.w*.7))continue;
  accepted.push({...pose,box:[Math.max(0,b.x),Math.max(0,b.y),Math.min(a.width,b.x+b.w),Math.min(a.height,b.y+b.h)],prob:b.score});
  if(accepted.length===3)break
 }
 if(accepted.length)return {...accepted[0],others:accepted.slice(1),state:'region',label:'局部直立 · 全景待核',reason:'仅框内 '+accepted.length+' 处肩、髋、膝、踝呈直立排列。画面其他区域仍可能有人倒地，请放大复核。'}
}
function trunk(a,boxes){
 const candidates=[];
 for(const b of boxes.filter(b=>b.w>.36*a.width&&b.h>.37*a.height&&b.score>=.4).slice(0,3)){
  for(const z of [1.29,1.1,1.48,1.2]){
   const p=pass(a,b,z);
   const {s,h,k,f,pose:m}=common(a,p,limbs.slice(0,4),'oblique');
   const conf=Math.min(s.v,h.v);
   if(!inside(a,s)||!inside(a,h)||conf<.30||m.len<.22*Math.max(a.width,a.height)||m.len>.68*Math.max(a.width,a.height))continue;
   if(Math.abs(h.x-s.x)<.33*m.len||m.angle>67||h.y<a.height*.68||h.y<s.y||Math.min(k.v,f.v)>.24)continue;
   if(h.y+(h.y-s.y)*1.3<a.height&&Math.min(h.x,a.width-h.x)>.6*m.len)continue;
   const alt=candidates.find(q=>distance(q.center,h)<m.len*.35&&distance(q.s,s)<m.len*.32&&Math.abs(q.angle-m.angle)<18&&q.z!==z);
   if(alt)return {...m,prob:b.score,state:'trunk',label:'斜向躯干 · 待核',reason:'两次取景均检出斜向肩髋，下肢未能核实。不能排除坐姿或弯腰，不计为倒地或正常。'};
   candidates.push({...m,s,z});
  }
 }
}
function recumbent(a,boxes,previous){
 // Two geometrically coherent views of the same full pose are required.
 const w=a.width,h=a.height;
 const windows=boxes.filter(b=>b.w>b.h*1.25&&b.w>w*.19&&b.score>.33).slice(0,2);
 for(const side of [.89,.68]){
  const size=w*side;
  windows.push({x:(w-size)/2,y:.73*h-size/2,h:size,w:size})
 }
 if(previous?.state==='low'&&previous.len>0){
  const m=previous.center,l=previous.len*4.6;windows.unshift({x:m.x-l*.5,y:m.y-l*.5,h:l,w:l})
 }
 const list=[];
 for(const b of windows)for(const rot of [1,-1,0]){
  const p=pass(a,b,b.score?1.28:1,rot),{s,h:hip,k,f,pose:m}=common(a,p,limbs,'rotated');
  if([s,hip,k,f].some(q=>!inside(a,q)||q.v<.19)||Math.min(s.v,hip.v)<.28||m.len<.061*w||m.len>.44*w||m.angle>32||m.flat<1.28||hip.y<.33*h)continue;
  if(Math.abs(f.y-hip.y)>m.len*.85||Math.abs(k.y-hip.y)>m.len*.98||Math.abs(f.y-s.y)>m.len*1.3)continue;
  if((k.x-hip.x)*(hip.x-s.x)<0||Math.sign(f.x-hip.x)!==Math.sign(hip.x-s.x))continue;
  if(list.some(q=>q.b!==b&&distance(q.center,hip)<m.len*.48&&distance(q.s,s)<m.len*.5&&distance(q.f,f)<m.len*.73)){
    return {...m,verified:true,state:'low',label:'疑似倒地姿态',reason:'局部放大和旋转复查均出现近水平躯干及连续展开的腿部，请人工核对。'}
  }
  list.push({...m,b,s,f})
 }
}
export function early(a){
 const boxes=bodies(a);
 return {boxes,local:(boxes.length>=5&&scope(a,boxes))||trunk(a,boxes)}
}
export function secondary(a,original,previous,earlyResult=null){
 if(!['unknown','normal'].includes(original.state))return original;
 if(original.state==='normal'&&original.len>=.10*a.width&&!original.turn)return original;
 const boxes=earlyResult?.boxes||bodies(a);
 if(!earlyResult&&boxes.length>=5){
  const q=scope(a,boxes);
  if(q)return q
 }
 const torso=earlyResult?null:trunk(a,boxes);
 if(torso)return torso;
 if(original.state==='normal'){
  const match=boxes.some(b=>original.center.x>=b.x&&original.center.x<b.x+b.w&&original.center.y>=b.y&&original.center.y<b.y+b.h&&Math.max(b.h,b.w)<original.len*6&&Math.max(b.h,b.w)>1.55*original.len);
  if(match||!original.turn)return original;
  return {state:'unknown',label:'姿态不清',route:'uncertain',reason:'旋转检测只得到了孤立关节，人体框无法交叉确认，暂不归为正常。'}
 }
 const lying=recumbent(a,boxes,previous);
 if(lying)return lying;
 return {...original,route:'uncertain',reason:boxes.length>=4?'多人遮挡，局部也缺少可靠的肩髋膝踝证据。请缩小取景范围。':boxes.length?'只看到部分身体，无法核实腿部支撑或姿态。请改用同一机位较完整的画面。':'未找到可核实的全身姿态。请补充全身入镜的授权图片。'}
}
