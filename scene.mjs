// Original procedural illustrations. Only raster pixels and timestamps reach inference.
const palette=[
 ['#db632e','#b24427','#24344a','#16273d'],['#e65b3b','#ae422b','#2d3842','#171e2d'],
 ['#36a6a3','#11747d','#212a42','#171f2c'],['#6284c6','#3f60a2','#292f3c','#161e30'],
 ['#efded2','#cfae94','#50657d','#314a60']
];
export const choices=[
 ['fall','持续倒地','观察时间与首条提示'],['rise','短时倒地后起身','检查计时是否清零'],
 ['sit','坐在长椅上','髋膝弯曲，躯干直立'],['tie','弯腰系鞋带','检查弯腰时的腿部支撑'],
 ['squat','下蹲休息','膝部折叠，脚在身体下方'],['photo','蹲下拍照','检查手臂抬高时的判断'],
 ['empty','空镜与中断','中间空镜打断连续计时']
];
export function draw(action, frame, variant=0, overrides={}){
 const canvas=document.createElement('canvas'); canvas.width=1000;canvas.height=560;
 const g=canvas.getContext('2d');
 const fill=(c)=>g.fillStyle=c;
 function poly(c,...points){fill(c);g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
 function line(c,w,...p){g.beginPath();g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()}
 function rect(c,x,y,w,h,r=0){fill(c);g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 function oval(c,x,y,w,h,a=0){fill(c);g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);g.fill()}
 function grad(x,y,h,...cs){let t=g.createLinearGradient(x,y,x,y+h);cs.forEach((c,i)=>t.addColorStop(i/(cs.length-1),c));return t}
 let seed=831+variant*93;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const kind=(action==='rise'&&frame>=5?'stand':action==='empty'&&frame===5?'blank':frame<1?'stand':['empty','rise'].includes(action)?'fall':action);
 const x=overrides.x??(variant===0?500:380+rand()*215);
 const k=overrides.scale??(variant===0?1:0.73+rand()*.36);
 const floor=overrides.y??(variant===0?457:405+rand()*88);
 const flipped=overrides.flip??(variant%2===1);
 const tone=variant%3;
 // Public practice studio: no gallery imagery is included.
 rect(grad(0,0,380,'#dceae7','#f6f4e8'),0,0,1000,560);
 for(let j=0;j<8;j++)rect('#ffffff65',j*133,0,6,287);
 rect('#b6ccc2',0,279,1000,10);
 rect(grad(0,287,273,'#dac5ad','#f3e4c9'),0,289,1000,271);
 for(let j=-8;j<9;j++)line('#a58d7528',2,[500+j*73,289],[500+j*144,561]);
 for(let y of [310,348,398,468,554])line('#a58d7535',2,[0,y],[1000,y]);
 rect('#8eb1a8',82,91,184,114,7);rect('#fff6df',94,103,160,90,2);
 for(let x of [116,138,160,182,204])rect('#63988a',x,132,9,28,4);
 for(let x of [824,853,882])oval('#499382',x,178,14,57,(x-853)/58);
 rect('#a5654a',810,204,86,86,12);
 const bench=(x,y,s)=>{g.save();g.translate(x,y);g.scale(s,s);oval('#2f44462c',14,3,178,13);
  for(let a of [-116,108]){rect('#24383c',a,-175,12,179,4);rect('#344c52',a+14,-87,11,89,2)}
  for(let i=0;i<3;i++){rect('#83563c',-142,-174+i*24,291,20,3);rect('#b97d4e',-142,-174+i*24,291,6,3)}
  rect('#573f35',-148,-95,302,17,4);rect('#c18a59',-148,-99,302,10,4);g.restore()};
 if(kind==='sit')bench(x,floor,k*1.17);
 if(kind==='blank')return canvas;
 // Articulated illustration in local coordinates. Hip is the origin.
 const moving=Math.sin(frame*.8+variant)*2.4;
 let pose={stand:[0,213,[-23,95],[-30,192],[27,95],[39,192],[-54,-60],[-55,5],[56,-60],[60,5]],
  fall:[-87,56,[-23,95],[-28,194],[16,93],[34,177],[-71,-54],[-61,20],[48,-40],[49,28]],
  sit:[13,123,[62,0],[68,101],[103,3],[127,101],[45,-60],[72,-23],[72,-64],[107,-27]],
  squat:[36,80,[87,-33],[5,60],[130,-24],[73,58],[95,-49],[97,4],[127,-43],[144,-1]],
  photo:[24,82,[91,-24],[-5,60],[131,-18],[85,60],[115,-69],[112,-128],[142,-89],[119,-136]],
  tie:[69,171,[33,68],[38,150],[100,42],[139,141],[111,29],[127,118],[139,30],[149,118]]}[kind];
 let [angle,height,k1,a1,k2,a2,e1,w1,e2,w2]=pose;
 const down=kind==='fall',up=kind==='stand';
 if(down)angle+=overrides.angle??(variant===0?0:rand()*20-11);
 angle=angle*Math.PI/180;
 const [shirt,shade,pants,dark]=palette[variant%palette.length],skin='#da9669',skinShade='#b97452';
 oval('#32383338',x+(up||down?0:34),floor, (down?233:up?67:118)*k,12*k);
 g.save();g.translate(x,floor-height*k);g.scale(flipped?-k:k,k);
 if(down){
  const v=angle; const rot=([a,b])=>[a*Math.cos(v)-b*Math.sin(v),a*Math.sin(v)+b*Math.cos(v)];
  [k1,a1,k2,a2,e1,w1,e2,w2]=[k1,a1,k2,a2,e1,w1,e2,w2].map(rot)
 }
 let side=up||down?1:.32;
 const shoulder=(offset,y=-125)=>[offset*side*Math.cos(angle)-y*Math.sin(angle),offset*side*Math.sin(angle)+y*Math.cos(angle)];
 function leg(start,knee,ankle,front){
  const color=front?pants:dark; line(color,45,start,knee);line(color,34,knee,ankle);line(color,39,knee,[(knee[0]+ankle[0])/2,(knee[1]+ankle[1])/2]);
  line('#ffffff18',2,[start[0]+4,start[1]],knee,ankle);
  g.save();g.translate(...ankle);g.rotate(down?angle:0);rect('#f4e6d6',-13,-4,26,21,2);
  poly('#f9f6e8',[-16,3],[6,4],[30,10],[34,18],[-18,18]);line('#353e48',4,[-16,19],[29,19]);line('#c8b090',3,[4,5],[0,12]);g.restore()
 }
 function arm(s,e,w,front){
  const c=front?shirt:shade; w=[w[0]+moving,w[1]];
  line(c,31,s,e);line(c,25,e,w);line(shade,24,[(e[0]+5*w[0])/6,(e[1]+5*w[1])/6],w);
  const aa=Math.atan2(w[1]-e[1],w[0]-e[0]);
  oval(skin,w[0]+11*Math.cos(aa),w[1]+11*Math.sin(aa),16,9,aa)
 }
 const hips=up?17:down?9:8;
 arm(shoulder(-31),e1,w1,false);leg([down?0:-hips,down?hips:0],k1,a1,false);leg([down?0:hips,down?-hips:0],k2,a2,true);
 g.save();g.rotate(angle);
 rect(shade,-37,-138,77,146,20);poly(shirt,[-33,-136],[12,-148],[37,-135],[36,-78],[40,-11],[34,6],[-36,5],[-31,-79]);
 rect(shade,-39,-6,77,13,4);line('#ffffff35',3,[-13,-46],[25,-46],[35,-23]);rect(skinShade,-13,-174,29,46,7);
 oval(shade,-7,-139,40,16);oval(shirt,-10,-140,39,13);
 // Deliberately non-identifying silhouette.
 g.rotate(moving/100);
 oval(skin,4,-175,25,31,-.1);poly(skin,[23,-184],[35,-169],[22,-168]);
 oval('#212937',-2,-190,29,21,-.2);oval('#202936',-16,-179,14,23,-.24);
 oval('#283344',12,-197,20,9,-.27);oval(skin,-4,-172,6,8);
 if(variant%3===2){oval('#b85536',-1,-197,31,14);rect('#9c422a',-1,-199,46,7,4)}
 g.restore();arm(shoulder(30),e2,w2,true);if(kind==='photo'){rect('#1e2c39',104,-165,34,41,5);oval('#558185',128,-153,6,6)}
 g.restore();
 if(overrides.dark){rect('rgba(16,34,57,.35)',0,0,1000,560)}
 return canvas;
}
