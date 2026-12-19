import {ObjectDetector,FilesetResolver} from './vendor/vision_bundle.mjs';
let detector,pose;
export async function load(){
 if(detector&&pose)return;
 await tf.wasm.setWasmPaths('./vendor/pose2/');
 await tf.setBackend('wasm');await tf.ready();pose=await tf.loadGraphModel('./vendor/pose2/model.json');
 detector=await ObjectDetector.createFromOptions(await FilesetResolver.forVisionTasks('./vendor/wasm'),{baseOptions:{modelAssetPath:'./vendor/objects.tflite',delegate:'CPU'},scoreThreshold:.29,categoryAllowlist:['person'],maxResults:20,runningMode:'IMAGE'});
}
export function bodies(a){
 const w=a.width,h=a.height;
 let boxes=[];
 function scan(x,y,W,H){
  const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').drawImage(a,-x,-y);
  for(let t of detector.detect(c).detections){
    const b=t.boundingBox;boxes.push({x:b.originX+x,y:b.originY+y,w:b.width,h:b.height,score:t.categories[0].score})
  }
 }
 scan(0,0,w,h);
 if(boxes.length>=3||boxes.every(q=>q.h<h*.36&&q.w<w*.32)){
  for(let j=0;j<3;j++)scan(Math.round(j*w*.32),Math.round(h*.33),Math.round(.36*w),Math.round(h*.65))
 }
 return boxes.sort((a,b)=>b.score-a.score)
}
export function focus(a,b,zoom=1.29,rot=0){
 let c=document.createElement('canvas');c.width=c.height=192;
 const g=c.getContext('2d');
 const size=Math.max(b.h,b.w)*zoom, u=b.x+b.w*.5,v=b.y+b.h*.5;
 g.translate(96,96);g.rotate(rot*Math.PI/2);g.scale(192/size,192/size);g.drawImage(a,-u,-v);
 const pred=tf.tidy(()=>pose.predict(tf.browser.fromPixels(c).expandDims(0).toInt()).dataSync());
 const r=Array(29).fill(null);
 const keys=[11,12,13,14,15,16,23,24,25,26,27,28];
 for(let j=0;j<keys.length;j++){
  let i=(j+5)*3,dy=(pred[i]-.5)*size,dx=(pred[i+1]-.5)*size;
  r[keys[j]]={x:u+(rot===1?dy:rot===-1?-dy:dx),y:v+(rot===1?-dx:rot===-1?dx:dy),v:pred[i+2]}
 }
 return r
}
