import {FilesetResolver,PoseLandmarker} from './vendor/vision_bundle.mjs';
import {load} from './extra.mjs';
import {secondary,early} from './field.mjs';
let landmarker;
export async function init(){
 if(landmarker)return;
 await load();
 const wasm=await FilesetResolver.forVisionTasks('./vendor/wasm');
 landmarker=await PoseLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:'./vendor/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'IMAGE',numPoses:1,minPoseDetectionConfidence:.32,minPosePresenceConfidence:.38});
}
export function infer(canvas,turn=0){
 const w=canvas.width,h=canvas.height;
 let a=canvas;
 if(turn){
  a=document.createElement('canvas');a.width=h;a.height=w;
  const g=a.getContext('2d');g.translate(h/2,w/2);g.rotate(turn*Math.PI/2);g.drawImage(canvas,-w/2,-h/2)
 }
 const r=landmarker.detect(a).landmarks[0];if(!r)return null;
 return r.map(({x,y,visibility:v},i)=>i<11||i>28?null:{x:w*(turn===1?y:turn===-1?1-y:x),y:h*(turn===1?1-x:turn===-1?x:y),v})
}
import {measure,torsoCue} from './rules.mjs';
export function inspect(canvas,seeking=false){
 let best;
 for(const turn of [0,1,-1]){
  const p=infer(canvas,turn);
  const result=measure(p,canvas.width,canvas.height);
  if(result.state==='unknown'){
   const cue=torsoCue(p,canvas.width,canvas.height);
   if(cue)return {...cue,turn}
  }
  if(!best||result.center)best={...result,turn};
  if(result.state==='low'||result.state==='normal'&&!seeking)break;
 }
 return best
}
// The same model must see the posture again at a different scale before a
// new interval starts. Never replace evidence with a predicted trajectory.
function cropMeasurement(canvas,anchor,side,turns){
 const {width:w,height:h}=canvas;
 const cx=Math.round(anchor.center.x-side/2),cy=Math.round(anchor.center.y-side/2);
 const cut=document.createElement('canvas');cut.width=cut.height=512;
 const g=cut.getContext('2d');g.fillStyle='#a6a6a6';g.fillRect(0,0,512,512);
 g.drawImage(canvas,-cx*512/side,-cy*512/side,w*512/side,h*512/side);
 for(const turn of turns){
  const p=infer(cut,turn);
  if(!p)continue;
  const r=measure(p.map(q=>q?{x:cx+q.x*side/512,y:cy+q.y*side/512,v:q.v}:null),w,h);
  if(r.state!=='unknown')return {...r,turn};
 }
 return null
}
function close(a,b,d){return Math.hypot(a.center.x-b.center.x,a.center.y-b.center.y)<b.len*d}
function initialFrame(canvas,t,previous=null){
 let raw=inspect(canvas,previous?.state==='partial');
 const {width:W,height:H}=canvas;
 if(previous?.state==='partial'&&raw.state!=='partial'&&t-previous.t<=3000){
  // Retest this image around the most recent torso, omitting a second person above.
  const top=Math.max(0,Math.floor(previous.center.y-previous.len*.64));
  const tile=document.createElement('canvas');tile.width=W;tile.height=H-top;
  tile.getContext('2d').drawImage(canvas,0,-top);
  for(const turn of [0,1,-1]){
   const p=infer(tile,turn);
   const cue=torsoCue(p?.map(q=>q?{...q,y:q.y+top}:null),W,H);
   if(cue&&close(cue,previous,.55))return {...cue,turn,crop:true}
  }
 }
 if(raw.state==='unknown'){
  // A lower-band zoom is for small single actors. Detection still uses only pixels.
  const tile=document.createElement('canvas');const side=Math.round(Math.min(W,H)*.86);
  tile.width=tile.height=496;
  const g=tile.getContext('2d');g.filter='contrast(118%) brightness(116%)';
  const ox=(W-side)/2,oy=H-side;
  g.drawImage(canvas,ox,oy,side,side,0,0,496,496);
  const p=infer(tile);
  const retry=measure(p?.map(q=>q?{...q,x:q.x*side/496+ox,y:q.y*side/496+oy}:null),W,H);
  if(retry.state!=='unknown')raw={...retry,turn:0,crop:true};
 }
 const follow=previous?.state==='low'&&t>previous.t&&t-previous.t<=3000;
 if(raw.state==='low'){
  if(follow&&close(raw,previous,.65))return raw;
  for(const factor of [4.5,4]){
   const alt=cropMeasurement(canvas,raw,Math.round(raw.len*factor),[0]);
   if(alt?.state==='low'&&close(alt,raw,.4)&&alt.len>raw.len*.65&&alt.len<raw.len*1.45)
     return {...raw,verified:true}
  }
  return {state:'unknown',label:'姿态不清',reason:'全图与局部未同时确认横卧特征，暂不计时。请人工查看。'}
 }
 if(raw.state!=='unknown'||!follow)return raw;
 const {width:w,height:h}=canvas;
 // Fix the window on the last full-frame observation to avoid crop drift.
 const anchor=previous.cropWindow||{center:previous.center,len:previous.len};
 for(const mult of [5,4]){
  const side=Math.min(Math.max(w,h),Math.max(160,Math.round(mult*anchor.len/32)*32));
  const r=cropMeasurement(canvas,anchor,side,[0,1,-1]);
  if(r&&close(r,previous,.65))return {...r,crop:true,cropScale:mult,cropWindow:anchor}
 }
 return raw
}
// Additional search for an unresolved subject. No extrapolation: this frame
// must contain two geometrically compatible observations at different scales.
function classic(canvas,original){
 if(original.state!=='unknown')return original;
 const w=canvas.width,h=canvas.height, candidates=[];
 const large=Math.min(w,1.85*h);
 for(const [relative,cy] of [[.65,.68],[.8,.62],[.53,.72],[.45,.72]]){
  const side=Math.round(large*relative),ox=Math.round((w-side)/2),oy=Math.round(h*cy-side/2);
  const c=document.createElement('canvas');c.width=c.height=480;
  const g=c.getContext('2d');g.fillStyle='#949494';g.fillRect(0,0,480,480);
  g.filter='contrast(140%) brightness(115%)';g.drawImage(canvas,-ox*480/side,-oy*480/side,w*480/side,h*480/side);
  for(const turn of [0,-1,1]){
   const p=infer(c,turn);if(!p)continue;
   const m=measure(p.map(q=>q?{...q,x:q.x*side/480+ox,y:q.y*side/480+oy}:null),w,h);
   if(!['low','normal'].includes(m.state)||m.center.y<h*.33||m.center.x<ox||m.center.x>ox+side||m.center.y<oy||m.center.y>oy+side)continue;
   const agree=candidates.find(q=>q.scale!==relative&&q.state===m.state&&close(m,q,.46)&&Math.abs(q.angle-m.angle)<20&&m.len/q.len>.65&&m.len/q.len<1.52);
   if(agree)return {...m,turn,crop:true,rescue:[agree.scale,relative],verified:m.state==='low',reason:m.reason+' 本帧多尺度一致。'};
   candidates.push({...m,scale:relative});
   if(m.state==='low')break;
  }
 }
 return original
}

export function inspectFrame(canvas,t,previous=null){
 const initial=initialFrame(canvas,t,previous);
 // Test crowded/partial evidence before trying 12 expensive single-person crops.
 const hint=initial.state==='unknown'?early(canvas):null;
 if(hint?.local)return hint.local;
 return secondary(canvas,classic(canvas,initial),previous,hint)
}
