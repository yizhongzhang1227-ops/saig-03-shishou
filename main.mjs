import {hash,digest,historyList,persist,forget,assessment,count,offset,kind,clipInfo} from './audit.mjs';
import {init,inspectFrame} from './engine.mjs';
import {analyze,localTime,parseStamp,prepare} from './rules.mjs';
import {draw,choices} from './scene.mjs';
const $=s=>document.getElementById(s);
const icons={
 book:'M4 4h6l2 2 2-2h6v15h-6l-2 2-2-2H4z M12 6v15',upload:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
 pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0 M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 scan:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M5 12h14',expand:'M3 9V3h6M3 3l6 6m6-6h6v6m0-6-6 6M3 15v6h6m-6 0 6-6m12 0v6h-6m6 0-6-6',
 play:'M7 4v16l13-8z',pause:'M8 5v14M16 5v14',prev:'M6 6v12M18 5 9 12l9 7z',next:'M18 6v12M6 5l9 7-9 7z',
 out:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-8 0 3-4M9 2h6m-3 0v4m6 2 2-2',
 shield:'M12 2 3 6v6q1 7 9 10 8-3 9-10V6zM8 12l3 3 5-6',refresh:'M3 11a9 9 0 0 1 16-5l2 3h-6m6 0V3M21 13a9 9 0 0 1-16 5l-2-3h6m-6 0v6',x:'M5 5l14 14M5 19 19 5',right:'m9 5 7 7-7 7'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const pad=n=>String(n).padStart(2,'0');
const decimal=n=>Number((n/1000).toFixed(3));
const stamp=t=>localTime(t).replace(/\.000$/,'');
const at=(t,m=meta)=>m.clip?'片中 '+offset(t):stamp(t);
const colors={region:'#287ba0',trunk:'#8654b3',partial:'#9951b1',normal:'#229282',low:'#e5a025',unknown:'#8a989c',warn:'#e26436'};
const stateOf=r=>r.fired?'warn':r.state;
let initialized=false,busy=false,pos=0,threshold=10,frames=[],rows=[],alerts=[],decisions=new Map(),mode='fall',variant=0,showPose=true,playing=null,opened=null,feedback,meta={};
function notify(m){clearTimeout(feedback);$('toast').hidden=false;$('toast').textContent=m;feedback=setTimeout(()=>$('toast').hidden=true,3100)}
function enabled(){
 for(let id of ['mark','replay','thresholdPreset','peak','zoomCrop','play','prev','next','expand','overlay','clear'])$(id).disabled=busy||!rows.length;
 for(let id of ['choose','variant','threshold','less','more'])$(id).disabled=busy||!initialized;
 $('export').disabled=busy||!alerts.length;
 for(const b of document.querySelectorAll('#samples button,#events button,#strip button,#clips button,#history,#basis,#credits,#originOpen,#engine,#breakdown button'))b.disabled=busy;
}
function stop(){clearTimeout(playing);playing=null;$('play').firstChild.innerHTML=icon('play')}
function togglePlay(){
 if(playing){stop();return}
 if(rows.length<2)return notify('单张图无法播放连续时序。');
 if(pos===rows.length-1)show(0);
 $('play').firstChild.innerHTML=icon('pause');
 const tick=()=>{if(pos>=rows.length-1){stop();return}playing=setTimeout(()=>{show(pos+1);tick()},Math.min(3000,rows[pos+1].t-rows[pos].t))};tick()
}
function render(r,c,marks=true,m=meta){
 const a=r.canvas,w=a.width,h=a.height;
 c.width=w;c.height=h;
 const g=c.getContext('2d');g.drawImage(a,0,0);
 const scale=Math.min(w/700,Math.max(w/980,Math.min(w/720,h/530))),color=colors[stateOf(r)];
 g.save();g.scale(scale,scale);
 if(r.box&&marks){
  if(r.others)for(const o of r.others){
   const [x,y,u,v]=o.box.map(n=>n/scale);g.strokeStyle='#e8f7ff';g.lineWidth=2;g.strokeRect(x,y,u-x,v-y)
  }
  const [x,y,right,btm]=r.box.map(n=>n/scale);
  g.strokeStyle=r.fired?'#ff7139':r.state==='low'?'#ffca52':r.state==='region'?'#72ddff':'#3cffd1';
  g.shadowColor='#001e1e';g.shadowBlur=4;g.lineWidth=3;g.beginPath();
  for(const [u,v,dx,dy] of [[x,y,1,1],[right,y,-1,1],[right,btm,-1,-1],[x,btm,1,-1]]){
   g.moveTo(u+dx*20,v);g.lineTo(u,v);g.lineTo(u,v+dy*20)
  }g.stroke();g.shadowBlur=0;
  const lines=[[11,12],[11,23],[12,24],[23,24],[11,13],[12,14],[13,15],[14,16],[23,25],[24,26],[25,27],[26,28]];
  for(const stroke of ['#102832a8','#eaffef']){
   g.strokeStyle=stroke;g.lineWidth=stroke==='#eaffef'?2:4;g.beginPath();
   for(let [i,j] of lines){const a=r.points[i],b=r.points[j];if(a&&b){g.moveTo(a.x/scale,a.y/scale);g.lineTo(b.x/scale,b.y/scale)}}
   g.stroke()
  }
  for(const p of Object.values(r.points)){g.beginPath();g.arc(p.x/scale,p.y/scale,4,0,Math.PI*2);g.fillStyle='#fbffff';g.fill();g.strokeStyle='#154943';g.lineWidth=1.6;g.stroke()}
 }
 const chip=(text,x,y,col='#113034dd',dot=false)=>{
   g.font='500 17px -apple-system, "PingFang SC", sans-serif';
   let length=Math.min(w/scale-32,g.measureText(text).width+(dot?49:25));
   if(x<0)x=w/scale-length-17;
   g.fillStyle=col;g.beginPath();g.roundRect(x,y,length,34,7);g.fill();g.fillStyle='white';
   if(dot){g.beginPath();g.arc(x+16,y+17,5,0,Math.PI*2);g.fillStyle=color;g.fill();g.fillStyle='white'}
   g.fillText(text,x+(dot?30:12),y+23,length-(dot?40:23));
 };
 chip(at(r.t,m),17,15);
 chip(r.fired?'请人工复核':r.label,-1,15,'#113034e6',true);
 g.restore();
}
function evidence(r){
 const c=document.createElement('canvas'),out=document.createElement('canvas');render(r,c,true);
 out.width=Math.max(960,c.width);const height=Math.round(c.height*out.width/c.width);
 out.height=height+110;const g=out.getContext('2d');
 g.fillStyle='#113034';g.fillRect(0,0,out.width,out.height);g.drawImage(c,0,0,out.width,height);
 g.fillStyle='#fff';g.font='bold 23px -apple-system, "PingFang SC", sans-serif';
 g.fillText('#03   '+kind(r)+'   /   '+decimal(r.duration)+' 秒   /   '+at(r.t)+(meta.clip?'':' UTC+8')+'    ·    仅供人工复核',24,height+41,out.width-48);
 g.fillStyle='#c5e7df';g.font='20px -apple-system, "PingFang SC", sans-serif';g.fillText((meta.clip?meta.license.author+' · '+meta.license.license+' · '+meta.license.title+' · ':meta.sample||meta.synthetic?'合成示例 · ':'本机图片 · ')+r.camera,24,height+82,out.width-48);
 return out.toDataURL('image/jpeg',.93)
}
function chart(){
 const width=360,max=Math.max(threshold*1.12,...rows.map(r=>r.duration/1000));
 const x=i=>rows.length===1?180:7+(width-14)*(rows[i].t-rows[0].t)/(rows.at(-1).t-rows[0].t),y=s=>65-55*s/max;
 const points=rows.map((r,i)=>[x(i),y(r.duration/1000)]);
 $('chartLegend').textContent='虚线为提示阈值 '+threshold+' 秒';
 let lines='',dots='';
 for(const [i,r] of rows.entries()){
  const [xx,yy]=points[i],color=colors[stateOf(r)];
  if(i&&!r.reset&&r.state!=='unknown'&&rows[i-1].state!=='unknown'){
    const [a,b]=points[i-1];lines+='<path d="M'+a+' '+b+' L'+xx+' '+yy+'" stroke="'+color+'" stroke-width="2.3"/>'
  }
  dots+='<circle cx="'+xx+'" cy="'+yy+'" r="'+(i===pos?5:3.3)+'" fill="'+color+'" stroke="#fff" stroke-width="1.2"/>';
 }
 $('chart').innerHTML='<svg viewBox="0 0 360 75" preserveAspectRatio="none"><path d="M3 65H357" stroke="#d3e4e0"/><path d="M3 '+y(threshold)+' H357" stroke="#c78054" stroke-dasharray="4 4"/><path d="M'+x(pos)+' 4V69" stroke="#749694"/>'+lines+dots+'</svg>';
 $('chart').onclick=e=>{let off=width*(e.clientX-$('chart').getBoundingClientRect().left)/$('chart').clientWidth;stop();show(points.reduce((prev,pt,i)=>Math.abs(pt[0]-off)<Math.abs(points[prev][0]-off)?i:prev,0))};
}
function show(index){
 if(!rows.length)return;
 pos=Math.max(0,Math.min(rows.length-1,index));const r=rows[pos],kind=stateOf(r);
 render(r,$('view'),showPose);
 const active=$('strip').children[pos];
 $('strip').querySelector('.active')?.classList.remove('active');active.classList.add('active');
 if(active.offsetLeft+active.offsetWidth>$('strip').scrollLeft+$('strip').clientWidth||active.offsetLeft<$('strip').scrollLeft)$('strip').scrollLeft=active.offsetLeft-$('strip').clientWidth/2;
 $('counter').textContent=pad(pos+1)+' / '+pad(rows.length);$('clock').textContent=(meta.clip?offset(r.t):stamp(r.t).slice(11));
 $('durationLabel').textContent=r.state==='partial'?'局部横卧持续':r.state==='unknown'?'证据不足，已中断':'连续倒地姿态';$('flag').textContent=r.fired?'请人工复核':r.label;
 document.querySelector('.reading').className='panel reading '+kind;
 $('seconds').textContent=r.state==='unknown'?'—':decimal(r.duration);
 $('progress').style.strokeDasharray=Math.min(100,r.duration/(threshold*10))+' 101';
 $('angle').textContent=r.angle==null?'—':r.angle.toFixed(1)+'°';
 $('flat').textContent=r.flat==null?'—':r.flat.toFixed(2)+' 倍';
 $('explain').textContent=r.reason+(r.verified?' 已通过局部复核。':r.crop?' 已由局部放大复测。':r.turn?' 已旋转复测。':'');
 let hint=rows.length===1?'单图只能判断姿态，不能确认持续时间。':
 r.fired?(r.state==='partial'?'下肢不全，单列复核。':'')+'已超过 '+threshold+' 秒，'+(r.trigger?'此图首次触发。':'本段已提示，不重复记录。'):
 ['low','partial'].includes(r.state)?'从 '+at(rows[r.start].t)+' 起观察，'+(r.duration===threshold*1000?'等于阈值，尚未超过。':'还未超过 '+threshold+' 秒。'):
 r.state==='unknown'?'证据不足，计时中断。请人工核查。':'本图不计入倒地持续时间。';
 if(r.reset)hint=r.reset+'，重新计时。'+hint;
 if(['region','trunk'].includes(r.state)){
  $('seconds').textContent='—';$('durationLabel').textContent='不累计倒地时间';
  hint=r.state==='region'?'只确认局部直立，不能判断整张图安全。':'仅见肩髋，无法确认地面和腿部支撑。'
 }
 $('hint').textContent=hint;
 $('exposure').textContent='第 '+(pos+1)+' 张 · '+(r.route==='person+pose'?'远景局部复核':r.route==='oblique'?'肩髋交叉复核':r.route==='rotated'?'旋转视图复核':r.state==='unknown'?'需看原画面':r.crop?'放大复核':'全图姿态')+' · '+Math.round(r.ms)+' ms';
 $('zoomCrop').hidden=!r.box;
 $('mark').textContent=manual(r.index)?'已标记 · '+manual(r.index):'逐图复核';chart();
}
function listEvents(){
 $('total').textContent=alerts.length;$('events').replaceChildren();
 if(!alerts.length){
  const div=document.createElement('div');div.className='noevent';div.textContent=rows.every(x=>x.state==='unknown')?'本组全部无法判读，请换用更近的授权图片。':'本组未触发提示。无法判读的图片须另行核对。';$('events').append(div)
 }
 for(const [i,al] of alerts.entries()){
  const r=rows[al.index],b=document.createElement('button');b.className='event';
  b.innerHTML='<img alt=""><div><strong></strong><small></small></div><i>'+icon('right')+'</i>';
  b.firstChild.src=r.thumb;
  b.querySelector('strong').textContent=kind(r)+' · '+(decisions.get(al.index)?.status||'待复核');
  b.querySelector('small').textContent=(meta.clip?offset(r.t):stamp(r.t).slice(11))+'　持续 '+decimal(r.duration)+' 秒';
  b.onclick=()=>{stop();show(al.index);opened=al;$('snapshot').src=evidence(r);$('details').textContent=r.camera+'　|　'+at(r.t)+(meta.clip?'':' UTC+8')+'　|　首次可疑 '+at(rows[al.first].t)+'　|　持续 '+decimal(al.duration)+' 秒　|　阈值 '+threshold+' 秒　|　'+meta.timing;
    const d=decisions.get(al.index);$('decision').value=d?.status||'待复核';$('note').value=d?.note||'';$('report').showModal()};
  $('events').append(b)
 }
}
function resetSensitive(){
 stop();decisions.clear();opened=null;
 for(const id of ['snapshot','large'])$(id).removeAttribute('src');
 $('details').textContent='';$('note').value='';$('decision').value='待复核';
 $('form').reset();$('picked').textContent='选择图片或拖放到此处';$('timeMode').onchange();$('fileError').textContent='';
}
function calculate(initial=false){
 ({rows,alerts}=analyze(frames,threshold));
 $('strip').replaceChildren();
 for(let r of rows){
  const b=document.createElement('button');b.className='tile';
  b.style.setProperty('--state',colors[stateOf(r)]);
  const img=document.createElement('img');img.src=r.thumb;img.alt='';
  const label=document.createElement('span');label.textContent='+'+decimal(r.t-rows[0].t)+'s';b.append(img,label);
  b.title=at(r.t)+' · '+r.label;b.setAttribute('aria-label',b.title);
  b.onclick=()=>{stop();show(r.index)};$('strip').append(b)
 }
 $('interval').textContent=meta.interval;
 listEvents();show(initial?(alerts[0]?.index??rows.length-1):pos);enabled()
}
const tick=()=>new Promise(res=>setTimeout(res,0));
const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()))));
let cancelled=false,expected=null,engineStatus={},metric={},actions=[],sessionId='',summarySaved=true;
const now=()=>new Date().toISOString();
const hold=async ms=>{const until=performance.now()+ms;while(!cancelled&&performance.now()<until)await new Promise(r=>setTimeout(r,Math.min(50,until-performance.now())))};
const section=(title,paragraphs=[])=>{
 stop();const body=$('panelBody');body.replaceChildren();$('panelTitle').textContent=title;
 for(const text of paragraphs){const p=document.createElement('p');p.textContent=text;body.append(p)}
 if(!$('panel').open)$('panel').showModal();$('panel').scrollTop=0;return body
};
function failure(text){
 $('failure').querySelector('span').textContent=text+(rows.length?' 上一组结果保持不变。':' 未保存结果。');$('failure').hidden=false;
 $('failure').scrollIntoView({block:'nearest'})
}
$('ack').onclick=()=>$('failure').hidden=true;
function persistRun(){
 if(!rows.length)return;
 summarySaved=persist({version:'3.0',id:sessionId,digest:meta.digest,camera:meta.camera,created:meta.created,time:now(),threshold,counts:count(rows),events:alerts.length,actions:actions.slice(-80),n:rows.length,clip:meta.clip||'',action:meta.action,variant:meta.variant,synthetic:!!(meta.synthetic||meta.sample)});
 statistics()
}
function statistics(){
 const ct=count(rows);$('breakdown').replaceChildren();
 for(const [key,label] of Object.entries({normal:'非倒地',low:'倒地姿态',partial:'横卧线索',region:'局部直立',trunk:'斜向躯干',unknown:'无法判读'})){
  const b=document.createElement('button');b.dataset.state=key;b.innerHTML='<b>'+ct[key]+'</b>'+label;b.disabled=!ct[key];b.title='定位下一张'+label;
  b.onclick=()=>{stop();show((rows.find(r=>r.index>pos&&r.state===key)||rows.find(r=>r.state===key)).index);$('stage').scrollIntoView({block:'nearest'})};$('breakdown').append(b)
 }
 $('summary').textContent=(summarySaved?'':'历史未写入 · ')+rows.length+' 张　/　局部待核 '+(ct.trunk+ct.region+ct.partial)+' 张　/　无法判读 '+ct.unknown+' 张　/　'+(metric.visibleMs!=null?'首条提示可见 '+(metric.visibleMs/1000).toFixed(2)+' 秒　/　':'')+'整组 '+((metric.totalMs||0)/1000).toFixed(2)+' 秒 · 分析时阈值 '+metric.threshold+' 秒';
 $('receipt').disabled=!rows.length||busy
}
function manual(index){
 return actions.filter(a=>a.kind==='frame'&&a.index===index).at(-1)?.status||''
}
$('mark').onclick=()=>{
 stop();const row=rows[pos];
 const body=section('逐图复核', [meta.camera+' · '+at(row.t), '自动判断　'+row.label,'人工标记只留在复核日志，不改变原判断或计时。导出复算记录可保留完整操作。']);
 const img=document.createElement('img');img.src=$('view').toDataURL('image/jpeg',.85);img.style.cssText='width:100%;max-height:240px;object-fit:contain;background:#132f33;border-radius:10px';body.append(img);
 const container=document.createElement('div');container.className='annotation';
 for(const label of ['需要补图','人工存疑','已核对','撤销标记']){
  const b=document.createElement('button');b.textContent=label;
  if(manual(pos)===label)b.className='primary';
  b.onclick=()=>{actions.push({kind:'frame',time:now(),index:pos,t:row.t,status:label==='撤销标记'?'':label,threshold});$('panel').close();show(pos);persistRun();notify('已更新人工记录，自动结果保持不变。')};
  container.append(b)
 }
 body.append(container)
};
function preset(){
 const enabled=!!meta.clip;$('sourceInfo').hidden=!enabled;
 if(!enabled)return;
 $('sceneLabel').textContent=meta.license.title;
 $('sceneText').textContent=meta.license.note+' 当前阈值 '+threshold+' 秒'+(threshold===10?'（默认）。':'（已调整）。');
 $('thresholdPreset').textContent=threshold===10?'2 秒短片演练':'还原默认 10 秒';
}
$('thresholdPreset').onclick=()=>setLimit(threshold===10?2:10);
$('peak').onclick=()=>{
 if(!rows.length)return;
 stop();const best=rows.reduce((x,y)=>y.duration>x.duration?y:x);
 if(!best.duration)return notify('没有连续的可计时片段，请逐张核实。');
 show(best.index);$('stage').scrollIntoView({block:'center'});notify('最长持续 '+decimal(best.duration)+' 秒 · 起点 '+at(rows[best.start].t))
};
$('zoomCrop').onclick=()=>{
 const row=rows[pos];if(!row?.box)return;
 stop();const [x,y,u,v]=row.box;const c=document.createElement('canvas'),tmp=document.createElement('canvas');
 render(row,tmp,showPose);const w=u-x,h=v-y;
 c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));c.getContext('2d').drawImage(tmp,x,y,w,h,0,0,c.width,c.height);
 $('large').src=c.toDataURL('image/png');$('zoom').showModal()
};
function badge(){
 preset();
 $('origin').textContent=meta.clip?meta.license.author+' · '+meta.license.license+' '+clipInfo[meta.clip][2]+'　片中 '+offset(rows[0].t)+' – '+offset(rows.at(-1).t):meta.timing+'　·　'+(meta.sample||meta.synthetic?'合成姿态':'授权图片')+'　·　点击右侧计数可以定位原图';
}
async function readInput(p,i,metadata){
 if(!p.file){
  const c=draw(metadata.action,i,metadata.variant);
  return {c,sha:await hash(c.getContext('2d').getImageData(0,0,c.width,c.height).data)}
 }
 const bytes=await p.file.arrayBuffer(),sig=new Uint8Array(bytes,0,Math.min(12,bytes.byteLength));
 const valid=(sig[0]===255&&sig[1]===216&&sig[2]===255)||(sig[0]===137&&sig[1]===80&&sig[2]===78&&sig[3]===71)||(String.fromCharCode(...sig.slice(8))==='WEBP');
 if(!valid)throw Error('第 '+(i+1)+' 张格式无效。');
 const sha=await hash(bytes);if(p.check&&sha!==p.check)throw Error('样片校验不一致。');
 const b=await createImageBitmap(p.file).catch(()=>{throw Error('第 '+(i+1)+' 张无法解码。')});
 if(b.width*b.height>36000000||Math.min(b.width,b.height)<140||Math.max(b.width/b.height,b.height/b.width)>4){b.close();throw Error('第 '+(i+1)+' 张尺寸不合适，短边至少 140 像素，总计不超过 3600 万像素，长宽比不超过 4。')}
 const z=Math.min(1,1120/Math.max(b.width,b.height));
 const c=document.createElement('canvas');c.width=Math.round(b.width*z);c.height=Math.round(b.height*z);
 const g=c.getContext('2d');g.fillStyle='#d8d8d8';g.fillRect(0,0,c.width,c.height);g.drawImage(b,0,0,c.width,c.height);b.close();
 return {c,sha}
}
async function processSequence(plan,metadata){
 if(busy)return;
 const origin=performance.now(),recheck=expected;
 const trial={paced:!!metadata.paced,visibleMs:null,totalMs:null,started:now(),threshold:recheck?.threshold||threshold,frames:[],first:null};
 const priorHeader=['camera','source','project'].map(id=>$(id).textContent);
 document.querySelector('.grid').classList.add('processing');
 $('camera').textContent=metadata.camera;$('source').textContent='本机分析中';$('project').textContent='核对新一组图片';
 $('view').width=1000;$('view').height=560;
 busy=true;cancelled=false;stop();clearTimeout(feedback);$('toast').hidden=true;$('failure').hidden=true;
 enabled();$('loading').hidden=true;$('live').hidden=false;$('live').classList.remove('triggered');
 $('liveStatus').textContent='准备图片…';$('stage').scrollIntoView({block:'center'});
 $('receipt').disabled=true;const next=[];
 try{
  for(const [i,p] of plan.entries()){
   if(metadata.paced)await hold(p.t-plan[0].t-(performance.now()-origin));
   if(cancelled)throw Error('本次导入已中断。');
   if(!trial.first)$('liveStatus').textContent='分析 '+(i+1)+' / '+plan.length+' 张 · 当前组尚未保存';
   await tick();
   const begin=performance.now();
   const {c,sha}=await readInput(p,i,metadata);
   if(i&&(c.width!==next[0].canvas.width||c.height!==next[0].canvas.height))throw Error('图片尺寸不一致，请核对机位。');
   const result=inspectFrame(c,p.t,next.at(-1));
   const sm=document.createElement('canvas');sm.width=168;sm.height=94;sm.getContext('2d').drawImage(c,0,0,168,94);
   const done=performance.now();
   next.push({...result,canvas:c,thumb:sm.toDataURL('image/jpeg',.82),camera:metadata.camera,t:p.t,sha,ms:Math.round(done-begin)});
   const row=analyze(next,trial.threshold).rows.at(-1);
   trial.frames.push({i,received:Math.round(begin-origin),analyzed:Math.round(done-origin),state:row.state});
   if(!trial.first||row.trigger){
    render(row,$('view'),showPose,metadata);
    if(row.trigger&&!trial.first){
     trial.first={index:i,start:row.start,t:p.t,duration:row.duration};
     $('live').classList.add('triggered');
     $('liveStatus').textContent='待复核 · '+kind(row)+' '+decimal(row.duration)+' 秒';
     {
       const painted=await paint();
       const b=$('live').getBoundingClientRect();
       trial.inViewport=b.top>=0&&b.bottom<=innerHeight&&b.height>0&&!document.hidden;
       trial.visibleMs=Math.round(painted-origin);
       trial.fromOnsetMs=trial.visibleMs-trial.frames[row.start].received;
     }
    }
   }else $('liveStatus').textContent='待复核 · '+kind(next[trial.first.index])+'　'+(i+1)+' / '+plan.length+' 张';
   if(cancelled)throw Error('本次导入已中断。')
  }
  const code=await digest([metadata.camera,!!(metadata.synthetic||metadata.sample),metadata.clip||'',next.map(r=>[r.t,r.sha])]);
  if(recheck&&recheck.digest!==code)throw Error('机位、时间或图片内容与历史不一致，已拒绝恢复。');
  if(cancelled)throw Error('本次导入已中断。');
  resetSensitive();expected=null;actions=recheck?.actions?.slice()||[];threshold=trial.threshold;$('threshold').value=threshold;
  sessionId=recheck?.id||crypto.randomUUID();
  meta={...metadata,batch:sessionId.slice(0,12),created:recheck?.created||now(),digest:code};
  mode=metadata.action;frames=next;variant=metadata.variant??variant;
  metric=trial;
  for(const act of actions)if(act.kind==='review'&&act.threshold===threshold)decisions.set(act.index,{status:act.status,updatedAt:act.time,note:''});
  $('camera').textContent=meta.camera;$('camera').title=meta.camera;
  $('source').textContent=meta.clip?'演练 / 实拍':meta.sample?'合成图例 · '+String.fromCharCode(65+variant):meta.synthetic?'导入 · 合成':'本机导入';
  $('project').textContent=meta.clip?clipInfo[meta.clip][0]+' · 片段复核':meta.sample?choices.find(c=>c[0]===mode)[1]+' · 序列复核':(next.length===1?'单图姿态复核':'导入序列复核');
  $('timelabel').textContent=meta.clip?'片中时间':'拍摄时间';
  if(meta.clip)switchList(Object.keys(groups).find(k=>groups[k].includes(meta.clip)));
  for(const b of document.querySelectorAll('#clips button'))b.classList.toggle('active',b.dataset.clip===meta.clip);
  samples();calculate(true);badge();$('live').hidden=true;document.querySelector('.grid').classList.remove('processing');
  trial.totalMs=Math.round((await paint())-origin);
  if(recheck){actions.push({kind:'restore',time:now()});notify('图片、时间和机位均已核对，复核状态已恢复。')}
  persistRun()
 }catch(e){
  ['camera','source','project'].forEach((id,i)=>$(id).textContent=priorHeader[i]);
  expected=null;failure(e.message);
  if(rows.length)show(pos);else{$('view').width=1000;$('loading').hidden=false;$('loadingText').textContent='未保存，重新导入即可。';document.querySelector('.loader').hidden=true}
 }finally{document.querySelector('.grid').classList.remove('processing');busy=false;$('live').hidden=true;enabled();if(rows.length)statistics()}
}
$('cancel').onclick=()=>{cancelled=true;$('liveStatus').textContent='正在放弃本组…'};
// The mentor download does not contain the local real-image library.
function clip(){expected=null;notify('此记录属于另一版，请选取已授权的原组图片。')}
function switchList(){}
$('originOpen').onclick=()=>section('来源与时间',meta.clip?[meta.license.title+' · '+meta.license.author,meta.license.note,meta.license.source,meta.license.license+' · '+meta.license.terms,'静音抽帧、等比缩放并生成 JPEG。截图沿用原许可。无绝对拍摄时间，导出时间为本机记录创建时间，片中时间另列。',meta.license.t.map(offset).join('  /  ')]:[meta.timing||'尚未导入','导入文件按 UTC+8 解析，手工间隔由提供者核对。单张图片不计时。仅使用有权处理的图片。']);
$('engine').onclick=()=>{
 const lines=['时守 3.0 浏览器版　·　本机 CPU / WebAssembly','MediaPipe Pose Landmarker Lite · FP16 v1 [1–4]','EfficientDet Lite0 FP16 v1 [11] · MoveNet Lightning v4 [12]','引擎与网页校验 '+engineStatus.checked+' / '+engineStatus.total+'　·　浏览器本地校验'];
 if(rows.length)lines.push('本次处理 '+frames.length+' 张，单张最慢 '+Math.max(...frames.map(r=>r.ms))+' ms。'+(metric.paced?'按真实间隔送图。':'批量导入。'),
 '初始阈值 '+metric.threshold+' 秒。'+(metric.first?'首张可疑 '+at(rows[metric.first.start].t)+'，提示 '+at(metric.first.t)+'。':'未产生提示。'),
 '从开始分析至首条提示绘制 '+(metric.visibleMs==null?'无记录':metric.visibleMs+' ms')+'，整组 '+metric.totalMs+' ms。按两次浏览器动画帧近似可见时间，不含选图和人工反应。');
 const el=section('引擎与耗时',lines);
 for(const [label,value] of [['原始权重 SHA-256',engineStatus.model],['人体定位 SHA-256',engineStatus.detector],['MoveNet 两个分片 SHA-256',engineStatus.pose2?.join(' / ')],['运行文件清单 SHA-256',engineStatus.build],['本组内容 SHA-256',meta.digest]])if(value){
  const h=document.createElement('h3'),v=document.createElement('code');h.textContent=label;v.textContent=value;el.append(h,v)
 }
};
$('history').onclick=()=>{
 const el=section('复核历史',['仅此浏览器最近 20 组。保留机位、统计、时间、内容摘要及人工操作，不保存图片或自由备注。重新加载须全部图片、时间、机位与合成属性一致。']);
 for(const hist of historyList()){
  const row=document.createElement('div'),txt=document.createElement('div'),button=document.createElement('button');
  row.className='recordrow';txt.textContent=hist.camera+' · '+hist.n+' 张 · '+hist.events+' 条提示\n'+new Date(hist.time).toLocaleString('zh-CN')+' · 阈值 '+hist.threshold+' 秒\n'+hist.actions.slice(-3).map(a=>a.kind==='review'?a.status:a.kind==='restore'?'已恢复':a.kind==='frame'?'第 '+(a.index+1)+' 张 '+(a.status||'撤销标记'):'调阈值').join(' → ');
  button.textContent=hist.clip||hist.action?'重新复核':'核对原图';button.onclick=()=>{
   $('panel').close();expected=hist;
   if(hist.clip)clip(hist.clip);else if(hist.action)sample(hist.action,hist.variant);
   else{$('form').reset();$('timeMode').onchange();$('location').value=hist.camera;$('synthetic').checked=hist.synthetic;$('picked').textContent='重新选择原组图片';$('fileError').textContent='恢复核对 · 请用同一组图片、机位和原始时标';$('upload').showModal()}
  };row.append(txt,button);el.append(row)
 }
 const b=document.createElement('button');b.textContent='移除所有本机历史';b.onclick=()=>{if(confirm('清除本机历史？当前画面会保留，未来复核将重新记录。')){forget();actions=[];$('panel').close()}};el.append(b)
};
$('receipt').onclick=async()=>{
 const doc={version:'3.0',model:engineStatus.model,build:engineStatus.build,digest:meta.digest,clip:meta.clip||'',synthetic:!!(meta.sample||meta.synthetic),threshold,rows:rows.map(assessment),counts:count(rows),events:alerts,actions,metric,origin:meta.license||meta.timing};
 const link=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));save(link,'时守-独立复算-'+sessionId.slice(0,8)+'.json');setTimeout(()=>URL.revokeObjectURL(link),15000)
};
function sample(action='fall',n=variant){
 if(busy)return;
 const start=parseStamp('20261219_142302')+n*60000;
 return processSequence(Array.from({length:9},(_,i)=>({t:start+i*2000})),{sample:true,action,variant:n,camera:['训练室 · 机位 A','训练室 · 机位 B','训练室 · 机位 C'][n%3],timing:'合成时标（UTC+8）',interval:'每 2 秒一张'})
}
function samples(){
 $('samples').replaceChildren();
 for(const [key,title,desc] of choices){
   const b=document.createElement('button');b.className=key===mode?'active':'';b.title=desc;b.dataset.key=key;
   const img=new Image(),sm=document.createElement('canvas');sm.width=120;sm.height=100;
   sm.getContext('2d').drawImage(draw(key,key==='rise'?7:key==='empty'?5:3,variant),166,0,672,560,0,0,120,100);
   img.src=sm.toDataURL('image/jpeg',.88);img.alt='';b.append(img,title);b.onclick=()=>sample(key);$('samples').append(b)
 }
}
function save(url,name){const a=document.createElement('a');a.download=name;a.href=url;document.body.append(a);a.click();a.remove()}
$('export').onclick=()=>{
 const data=alerts.map(al=>{
  const r=rows[al.index],d=decisions.get(al.index);
  return {id:'T01-03-'+meta.batch+'-'+r.t+'-'+al.index,source:'#03',time:meta.clip?meta.created:new Date(r.t).toISOString(),clipOffsetMs:meta.clip?r.t:null,clipFirstMs:meta.clip?rows[al.first].t:null,license:meta.license||null,camera:r.camera,type:kind(r),summary:kind(r)+'持续 '+decimal(r.duration)+' 秒，提交人工复核',image:evidence(r),durationMs:r.duration,thresholdSeconds:threshold,firstTime:meta.clip?null:new Date(rows[al.first].t).toISOString(),review:d||{status:'待复核'},synthetic:!!(meta.sample||meta.synthetic),timeOrigin:meta.clip?'time 为本机导入时间，片中时间另见 clipOffsetMs':meta.timing}
 });
 const link=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));save(link,'时守-03-复核-'+rows[0].t+'.json');setTimeout(()=>URL.revokeObjectURL(link),15000)
};
$('save').onclick=()=>{decisions.set(opened.index,{status:$('decision').value,note:$('note').value.trim(),updatedAt:new Date().toISOString()});actions.push({kind:'review',index:opened.index,status:$('decision').value,time:now(),threshold});$('report').close();listEvents();persistRun();notify('本次复核已保留在当前页面。')};
$('saveImage').onclick=()=>save($('snapshot').src,'时守-03-'+rows[opened.index].t+'.jpg');
function setLimit(n){
 if(!Number.isInteger(n)||n<1||n>60){$('threshold').value=threshold;notify('请输入 1–60 的整数秒。');return}
 if(n===threshold)return;
 stop();threshold=n;preset();$('threshold').value=n;
 if(frames.length){actions.push({kind:'threshold',time:now(),threshold});decisions.clear();for(const act of actions)if(act.kind==='review'&&act.threshold===threshold)decisions.set(act.index,{status:act.status,updatedAt:act.time});calculate();persistRun();if(alerts.length)show(alerts[0].index)}
}
$('less').onclick=()=>setLimit(threshold-1);$('more').onclick=()=>setLimit(threshold+1);$('threshold').onchange=()=>setLimit(Number($('threshold').value));
$('threshold').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
$('play').onclick=togglePlay;$('prev').onclick=()=>{stop();show(pos-1)};$('next').onclick=()=>{stop();show(pos+1)};
$('overlay').onclick=()=>{showPose=!showPose;$('overlay').setAttribute('aria-pressed',showPose);show(pos)};
$('expand').onclick=()=>{stop();$('large').src=$('view').toDataURL('image/jpeg',.95);$('zoom').showModal()};
$('basis').onclick=$('credits').onclick=()=>{stop();$('guide').showModal()};
$('variant').onclick=()=>sample(mode||'fall',(variant+1)%3);
$('upload').addEventListener('close',()=>{if(!busy)expected=null});
$('choose').onclick=()=>{expected=null;stop();$('fileError').textContent='';$('upload').showModal()};
$('files').onchange=()=>{$('picked').textContent=$('files').files.length?'已选 '+$('files').files.length+' 张 · 点击重选':'选择图片或拖放到此处'};
$('timeMode').onchange=()=>{
 const use=$('timeMode').value==='fixed';$('fixed').hidden=!use;$('start').required=use;$('step').disabled=!use;
 $('format').textContent=use?'按文件名自然顺序排列。请核对实际拍摄间隔，不能用估计值充当时长。':'例如 20261219_143205.jpg 或 20261219_143205_250.png。按东八区解析，自动按时间排序。'
};
$('form').onsubmit=e=>{
 e.preventDefault();const camera=$('location').value.trim(),sort=$('timeMode').value;
 try{
  if(!camera)throw Error('请填写机位与位置。');
  const plan=prepare([...$('files').files],sort,$('start').value,Number($('step').value));
  $('upload').close();
  processSequence(plan,{camera,paced:$('paced').checked,sample:false,synthetic:$('synthetic').checked,action:null,timing:sort==='filenames'?'文件名时间（UTC+8）':'人工提供固定间隔（UTC+8）',interval:plan.length===1?'单张图片':sort==='filenames'?'按文件名时标':'每 '+$('step').value+' 秒一张'})
 }catch(e){$('fileError').textContent=e.message}
};
$('clear').onclick=()=>{
 resetSensitive();actions=[];expected=null;metric={};$('origin').textContent='';$('summary').textContent='页面已清空 · 可在复核历史中管理已有记录';$('failure').hidden=true;$('breakdown').replaceChildren();$('receipt').disabled=true;for(const b of document.querySelectorAll('#clips button'))b.classList.remove('active');rows=[];frames=[];alerts=[];mode=null;meta={};$('sourceInfo').hidden=true;$('exposure').textContent='';$('zoomCrop').hidden=true;$('view').width=1000;$('view').height=560;
 $('project').textContent='街区图像复核';$('strip').replaceChildren();$('events').replaceChildren();$('total').textContent='0';$('camera').textContent='未导入图片';$('source').textContent='本机';$('counter').textContent='00 / 00';
 $('chart').replaceChildren();$('chart').onclick=null;$('chartLegend').textContent='';
 for(const id of ['angle','flat','seconds','clock','flag'])$(id).textContent='—';
 for(const id of ['hint','interval','explain','fileError'])$(id).textContent='';
 $('progress').style.strokeDasharray='0 101';$('loading').hidden=false;$('loadingText').textContent='请选择下方图例或导入本机图片。';document.querySelector('.loader').hidden=true;
 samples();enabled();notify('当前分析和复核记录已清空。')
};
document.onkeydown=e=>{
 if(busy||!rows.length||document.querySelector('dialog[open]')||e.target.matches('input,button,select'))return;
 if(e.key==='ArrowLeft')$('prev').click();if(e.key==='ArrowRight')$('next').click();if(e.key===' '){e.preventDefault();togglePlay()}
};
$('retry').onclick=()=>location.reload();
async function boot(){
 enabled();
 try{const text=await (await fetch('./assets.json')).text();
 const files=JSON.parse(text);
 let checked=0;
 for(const [url,expected] of Object.entries(files)){
   $('loadingText').textContent='首次载入模型与运行库 · '+checked+' / '+Object.keys(files).length;
   const response=await fetch('./'+url);
   if(!response.ok||await hash(await response.arrayBuffer())!==expected)throw Error('资源校验失败 '+url);
   checked++;
 }
 engineStatus={verified:true,checked,total:checked,model:files['vendor/pose_landmarker_lite.task'],detector:files['vendor/objects.tflite'],pose2:[files['vendor/pose2/group1-shard1of2.bin'],files['vendor/pose2/group1-shard2of2.bin']],build:await hash(new TextEncoder().encode(text))};
 if(!engineStatus.verified)throw Error('引擎未核验');await init();initialized=true;$('health').className='health ok';$('health').textContent='本机计算';await sample()}
 catch(e){$('loadingText').textContent='模型加载失败。请检查网络和浏览器支持后重试。';$('retry').hidden=false;$('health').textContent='模型不可用';console.error(e)}
}
boot()
