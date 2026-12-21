(()=>{
'use strict';
const $=id=>document.getElementById(id);
const pick=window.labLanguage.pick;
const words={
  title:['Bungee jump','笨豬跳'],settings:['Parameters','參數設定'],mass:['Mass','質量'],
  length:['Natural length','原長'],spring:['Spring constant','彈性常數'],defaults:['Restore defaults','還原預設值'],
  law:['Light elastic cord · Hooke’s law · No air resistance','輕質彈性繩 · 遵循胡克定律 · 忽略空氣阻力'],
  strain:['Peak strain','最大伸長率'],
  study:['Peak strain is the maximum extension divided by the original length. The study gives 200% as a typical body-harness example and considers a design range above 200% and below 300%. This idealised model is for classroom comparisons only.','最大伸長率是最大伸長量除以繩的原長。研究以 200% 為使用身體安全帶的典型例子，建議的設計伸長率高於 200% 且低於 300%。本理想模型只供課堂比較，不能用來判斷實際跳躍是否安全。'],
  typical:['Matches the published example','與文獻示例相符'],
  within:['Within the study’s range','在文獻參考範圍內'],
  lower:['Below the study’s range','低於文獻參考範圍'],
  upper:['Above the study’s range','高於文獻參考範圍'],
  boundary:['At the upper boundary','位於文獻參考範圍的上界'],
  drop:['Drop','下落距離'],stretch:['Extension','伸長量'],jumper:['Jumper','跳躍者'],forces:['Force arrows','力箭嘴'],
  forceTitle:['Force vectors','力的方向和大小'],noDrag:['No air resistance','忽略空氣阻力'],
  velocity:['Velocity','速度'],accel:['Acceleration','加速度'],rebound:['Rebound','回彈'],
  vGraph:['Velocity–time graph','速度－時間圖'],aGraph:['Acceleration–time graph','加速度－時間圖'],tGraph:['Tension–time graph','張力－時間圖'],
  sign:['Downwards is positive.','向下為正方向。'],scrub:['Drag on any graph to change the time.','在任一圖上拖動可改變時間。'],
  T:['Tension','張力'],W:['Weight','重量'],net:['Resultant force','合力'],
  play:['Play','播放'],pause:['Pause','暫停'],replay:['Replay','重播'],reset:['Return to the start','返回起點'],
  points:['Go to a point','跳至指定位置'],rate:['Playback speed','播放速度'],time:['Time','時間'],down:['downwards','向下'],up:['upwards','向上'],
  slack:['Slack cord','繩鬆弛'],extending:['Cord stretching','繩正在伸長'],contracting:['Cord shortening','繩正在縮短'],
  O:['Released from rest','由靜止釋放'],P:['Cord just taut','繩剛好拉直'],Q:['Equilibrium position','平衡位置'],R:['Lowest point','最低點'],top:['Back at O','返回 O 點']
};
const tr=key=>pick(...words[key]);
const letters='OPQR', inputs=['mass','length','spring'], units=['kg','m','N/m'];
const checkpoints=[...document.querySelectorAll('.points button')];
const charts=[...document.querySelectorAll('.chart')];
const meterData=[['T','tension','T'],['W','weight','W'],['net','net','F<sub>net</sub>']];
let model, now=0, running=false, stamp=0, frame=0, rate=0.5, end, events, plots=[];
const origin=48, bottom=285;
const value=(el,v)=>{if(el.textContent!==v)el.textContent=v};
const attr=(el,k,v)=>{if(el.getAttribute(k)!==String(v))el.setAttribute(k,v)};
const label=(el,v)=>{attr(el,'aria-label',v);if(el instanceof HTMLElement)attr(el,'title',v)};
const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
const pos=y=>origin+y*(bottom-origin)/model.depth[3];
const direction=n=>n===0?'':tr(n>0?'down':'up');
function fixed(n,dp){
  const s=n.toFixed(dp);
  return Number(s)===0?(0).toFixed(dp):s.replace('-','−');
}
function force(n){
  const a=Math.abs(n);
  if(a>0&&a<.05)return '<0.1';
  return Number(a.toFixed(1)).toString();
}
function motion(n){
  if(n!==0&&Math.abs(n)<.005)return '≈0.00';
  return fixed(n,2);
}
function skin(){
  const night=document.documentElement.dataset.theme==='tech';
  for(const [el,shape] of [[document.querySelector('.workbench'),'tl-clip tr-clip br-clip bl-clip border'],[$('play'),'tl-clip br-clip border']]){
    if(night)attr(el,'data-augmented-ui',shape);
    else el.removeAttribute('data-augmented-ui');
  }
}
function localize(){
  document.querySelectorAll('[data-word]').forEach(el=>value(el,tr(el.dataset.word)));
  label($('reset'),tr('reset'));label($('rate'),tr('rate'));label($('timeline'),tr('time'));
  label(document.querySelector('.points'),tr('points'));
  checkpoints.forEach((btn,i)=>label(btn,letters[i]+' · '+tr(letters[i])));
  for(const [i,id] of inputs.entries())attr($(id),'aria-label',tr(id)+' / '+units[i]);
  for(const svg of charts)label(svg,tr(svg.id)+' · '+tr('time'));
  compareStrain();sizeLayout();paint();
}
function compareStrain(){
  // The published body-harness example is at 2, distinct from the open interval (2,3).
  const strain=(model.depth[3]-model.length)/model.length;
  const near=n=>Math.abs(strain-n)<1e-9;
  const kind=near(2)?'typical':near(3)?'boundary':strain<2?'lower':strain>3?'upper':'within';
  // Avoid rounding a nearby combination onto either reference boundary.
  const percent=strain*100, rounded=Number(percent.toFixed(1));
  const digits=(rounded===200||rounded===300)&&!near(2)&&!near(3)?3:1;
  value($('strainValue'),Number(percent.toFixed(digits))+'%');
  value($('comparison'),tr(kind));
  $('reference').toggleAttribute('data-outside',['lower','upper','boundary'].includes(kind));
}
function configure(){
  const [m,L,k]=inputs.map(id=>+$(id).value);
  model=jumpModel(m,L,k);
  inputs.forEach((id,i)=>{
    const control=$(id);
    const text=+control.value+' '+units[i];
    value(document.querySelector('output[for="'+id+'"]'),text);
    attr(control,'aria-valuetext',text);
  });
  compareStrain();now=0;
  domain();
}
function domain(){
  end=model.tR*($('returnTrip').checked?2:1);
  events=model.times.map((t,i)=>({t,i}));
  if(end>model.tR)for(const i of [2,1,0])events.push({t:end-model.times[i],i});
  $('timeline').max=end;
  now=Math.min(now,end);
  sizeLayout();paint();
}
// A single signed, linear scale for all three meters. Positive force points down.
$('meters').innerHTML=meterData.map(([field,color,symbol])=>
  `<div class="${color}"><span data-word="${field}"></span><i>${symbol}</i>
  <div class="track"><svg aria-hidden="true" id="meter-${field}"></svg></div>
  <b id="read-${field}"></b></div>`).join('');
let scale=1, baseline=0;
function sizeLayout(){
  const scene=$('scene'), width=340*scene.clientWidth/Math.max(1,scene.clientHeight);
  attr(scene,'viewBox',`${-width/2} 0 ${width} 340`);
  const stationX=limit(width*.5-97,60,117);
  const depths=width>310;
  $('stations').innerHTML=model.depth.map((y,i)=>{
    const x=depths?stationX:width/2-41;
    const d=Number(y.toFixed(1));
    return `<g class="station" transform="translate(0 ${pos(y)})" data-point="${i}">
    <line x1="36" x2="${x}"/><circle cx="${x}" r="3.3"/>
    <text x="${x+10}" y="6">${letters[i]}</text>
    ${depths?`<text class="depth" x="${x+36}" y="5">${d} m</text>`:''}
    <rect class="hit" x="${x-14}" y="-14" width="96" height="28"/></g>`;
  }).join('');
  const meter=$('meter-T'), w=meter.clientWidth, h=meter.clientHeight;
  scale=(h-10)/(model.peakT+model.W);
  baseline=h-5-model.W*scale;
  const spacing=model.W*scale/(model.peakT/model.W>3.4?1:2);
  let ticks='';
  for(let i=-Math.floor(baseline/spacing);i*spacing<h-baseline;i++){
    const y=baseline+i*spacing;
    if(i!==0)ticks+=`<line x1="0" y1="${y}" x2="5" y2="${y}"/>`;
  }
  for(const [field] of meterData){
    const svg=$('meter-'+field);
    attr(svg,'viewBox',`0 0 ${w} ${h}`);
    svg.innerHTML=ticks+`<line x1="3" x2="${w-3}" y1="${baseline}" y2="${baseline}"/>
      <text x="-5" y="${baseline+4}" class="zero" text-anchor="end">0</text>
      <path id="bar-${field}" transform="translate(${w/2} ${baseline})"/>`;
  }
  plots=charts.map(buildPlot);
}
function arrow(d,shaft=5,cap=11){
  const len=Math.abs(d),sign=Math.sign(d),head=Math.min(cap,len*.5);
  if(!len)return '';
  const half=Math.min(shaft/2,head*.58),wide=Math.min(cap*.82,head*.84),base=d-sign*head;
  return `M${-half} 0V${base}H${-wide}L0 ${d}L${wide} ${base}H${half}V0Z`;
}
function updateForces(s){
  for(const [field] of meterData){
    const signed=field==='T'?-s.T:s[field], read=force(signed)+' N';
    const el=$('read-'+field);
    value(el,read);
    attr(el,'aria-label',`${tr(field)} ${read} ${direction(signed)}`);
    attr($('bar-'+field),'d',arrow(signed*scale,6,12));
  }
  value($('vel'),motion(s.v));value($('acc'),motion(s.a));
  for(const [id,q,max] of [['vArrow',s.v,model.vMax],['aArrow',s.a,Math.max(model.g,(model.peakT-model.W)/model.mass)]]){
    const dy=47*q/max;
    attr($(id),'d',arrow(dy,3.3,8));
    attr($(id),'transform','translate(12 '+(30-dy/2)+')');
  }
}
// The slack loop is a cubic whose arc length is fitted to the unstretched cord.
// Its endpoints converge to a straight line of length L as the jumper reaches P.
function cord(drop,L){
  if(drop>=L-1e-6)return `M0 ${origin}v${drop}`;
  let lo=0,hi=L;
  for(let i=0;i<12;i++){
    const r=(lo+hi)/2;
    let sum=0,x0=0,y0=0;
    for(let j=1;j<=18;j++){
      const t=j/18,u=1-t;
      const x=-3*t*u*r*(u*1.72+t*.45), y=drop*t+3*t*u*r*(u*.54+t*1.65);
      sum+=Math.hypot(x-x0,y-y0);x0=x;y0=y;
    }
    if(sum>L)hi=r;else lo=r;
  }
  const r=(lo+hi)/2;
  return `M0 ${origin}c${-r*1.72} ${r*.54+drop/3} ${-r*.45} ${r*1.65+2*drop/3} 0 ${drop}`;
}
function drawScene(s){
  const y=pos(s.y), rope=cord(y-origin,pos(model.length)-origin);
  attr($('ropeShadow'),'d',rope);attr($('rope'),'d',rope);
  attr($('traveller'),'transform',`translate(0 ${y})`);
  const dive=Math.min(1,s.y/model.length), stretch=s.T/model.peakT;
  const lean=12+76*dive-76*stretch;
  attr($('jumper'),'transform',`rotate(${lean})`);
  attr($('rearArm'),'transform',`rotate(${-24*dive-28*stretch} 4 -13)`);
  attr($('frontArm'),'transform',`rotate(${15*dive+24*stretch} -3 -12)`);
  attr($('backLeg'),'transform',`rotate(${-20+35*dive-14*stretch})`);
  attr($('frontLeg'),'transform',`rotate(${10+14*dive})`);
  const base=Math.min(38,153*model.W/model.peakT), tLength=base*s.T/model.W;
  attr($('weightArrow'),'d',arrow(base,4.6,9));attr($('tensionArrow'),'d',arrow(-tLength,4.6,9));
  attr($('weightTag'),'x',10);attr($('weightTag'),'y',base+5);
  attr($('tensionTag'),'x',-21);attr($('tensionTag'),'y',-Math.max(16,tLength-3));
  attr($('tensionTag'),'visibility',s.T>0?'visible':'hidden');
  for(const [i,btn] of checkpoints.entries()){
    const active=s.at===i;
    btn.classList.toggle('point-active',active);
    attr(btn,'aria-pressed',active);
    $('stations').children[i].classList.toggle('here',active);
  }
  attr($('scene'),'aria-label',`${tr('drop')} ${s.y.toFixed(2)} m · ${tr('stretch')} ${s.x.toFixed(2)} m`);
}
function buildPlot(svg){
  const id=svg.id[0], field=id==='t'?'T':id;
  const W=350,H=196, left=46,right=330,top=43,bottomY=159;
  attr(svg,'viewBox',`0 0 ${W} ${H}`);
  attr(svg,'aria-valuemin',0);attr(svg,'aria-valuemax',end);
  const extent=model.vMax<=20?20:30;
  const aMin=-10*Math.ceil((model.peakT-model.W)/model.mass/10);
  const tMax=500*Math.ceil(model.peakT/500);
  const stepT=tMax<=2500?500:1000;
  let ticks=[],min,max,unit;
  switch(field){
    case 'v': min=end>model.tR?-extent:0;max=extent;unit='v / m s⁻¹';break;
    case 'a': min=aMin;max=10;unit='a / m s⁻²';break;
    case 'T': min=0;max=tMax;unit='T / N';break;
  }
  const x=t=>left+(right-left)*t/end, y=n=>top+(bottomY-top)*(max-n)/(max-min);
  const step=field==='T'?stepT:field==='v'&&min===0&&max===20?5:10;
  for(let n=min;n<=max;n+=step)ticks.push(n);
  if(ticks.at(-1)!==max)ticks.push(max);
  const grid=ticks.map(n=>`<path class="grid" d="M${left} ${y(n)}H${right}"/>
    <text x="${left-7}" y="${y(n)+5}" text-anchor="end">${String(n).replace('-','−')}</text>`).join('');
  const tight=x(model.tQ)-x(model.tP)<21;
  const markers=events.map(({i,t})=>`<path class="guide" d="M${x(t)} ${top-3}V${bottomY}"/>
    <text class="mark" x="${x(t)}" y="${tight&&i===2?12:33}" text-anchor="middle">${letters[i]}</text>`).join('');
  let timeTicks='';
  const delta=end>5.5?2:1;
  for(let t=0;t<=end+.00001;t+=delta)timeTicks+=`<path class="axes" d="M${x(t)} ${bottomY}v4"/><text x="${x(t)}" y="${bottomY+19}" text-anchor="middle">${t}</text>`;
  const ref=field==='T'?`<path class="reference" d="M${left} ${y(model.W)}H${right}"/><text x="${right+1}" y="${y(model.W)+5}" class="weightLabel">W</text>`:'';
  // Add exact event samples to the curve, including discontinuities of slope at P.
  const samples=Array.from({length:421},(_,i)=>i*end/420).concat(events.map(e=>e.t)).sort((a,b)=>a-b);
  const curve='M'+samples.map(t=>x(t).toFixed(3)+' '+y(model.state(t)[field]).toFixed(3)).join('L');
  const prefix=svg.id;
  svg.innerHTML=`<defs><clipPath id="${prefix}Crop"><rect x="${left-4}" y="${top-6}" height="${bottomY-top+12}"/></clipPath></defs>
    <text x="1" y="12" class="unit">${unit}</text>${grid}${markers}
    <path class="axes" d="M${left} ${top-4}V${bottomY}M${left} ${y(0)}H${right}M${left} ${bottomY}H${right}"/>
    ${timeTicks}<text x="347" y="194" text-anchor="end" class="unit">t / s</text>${ref}
    <path class="trace" d="${curve}" clip-path="url(#${prefix}Crop)"/>
    <path class="cursor"/><circle class="probe" r="4.8"/>`;
  const clip=svg.querySelector('clipPath rect'), guide=svg.querySelector('.cursor'), dot=svg.querySelector('.probe'), marks=svg.querySelectorAll('.mark');
  return {svg,left,right,W,update(s){
    const px=x(now),py=y(s[field]);
    attr(clip,'width',px-left+4.01);
    attr(guide,'d',`M${px} ${top}V${bottomY}`);
    attr(dot,'cx',px);attr(dot,'cy',py);
    attr(svg,'aria-valuenow',now.toFixed(3));attr(svg,'aria-valuetext',`${now.toFixed(2)} s · ${fixed(s[field],2)} ${unit.split('/ ')[1]}`);
    marks.forEach((el,i)=>el.classList.toggle('here',Math.abs(events[i].t-now)<1e-8));
  }};
}
function paint(){
  const s=model.state(now);
  const name=s.at===0&&s.up?tr('top'):s.at>=0?letters[s.at]+' · '+tr(letters[s.at]):tr(s.x===0?'slack':s.up?'contracting':'extending');
  value($('phaseName'),name);
  value($('distance'),s.y.toFixed(2));value($('extension'),s.x.toFixed(2));
  value($('balance'),'W '+(s.net===0?'=':s.net>0?'>':'<')+' T');
  value($('clock'),now.toFixed(2)+' s');
  $('timeline').value=now;
  attr($('timeline'),'aria-valuetext',now.toFixed(2)+' s');
  drawScene(s);updateForces(s);plots.forEach(p=>p.update(s));
  const icon=running?'pause':now>=end?'replay':'play';
  attr($('play'),'data-lab-icon',icon);label($('play'),tr(icon));
}
function stop(){
  running=false;cancelAnimationFrame(frame);
}
function tick(ms){
  if(!running)return;
  // Suspend the clock across browser stalls, e.g. while the renderer starts.
  // A normal crossing is drawn at its exact event time. Carry the fraction
  // of a frame left over to the next tick so playback speed stays unchanged.
  const elapsed=Math.max(0,ms-stamp);
  const next=Math.min(end,now+(elapsed>120?1000/60:elapsed)*rate/1000);
  const crossing=events.find(event=>event.t>now && event.t<=next);
  now=crossing?crossing.t:next;
  stamp=ms-(next-now)*1000/rate;
  if(now>=end)stop();
  paint();
  if(running)frame=requestAnimationFrame(tick);
}
function toggle(){
  if(running){stop();paint();return}
  if(now>=end)now=0;
  running=true;stamp=performance.now();paint();
  frame=requestAnimationFrame(tick);
}
function seek(t,snap=false){
  stop();
  const near=snap&&events.find(e=>Math.abs(e.t-t)<end*.009);
  now=near?near.t:limit(t,0,end);paint();
}
function point(i){
  // The four shortcuts always refer to the first descent in the question.
  seek(model.times[i]);
}
function keySeek(ev){
  const jump=ev.shiftKey ? .1 : .01;
  const actions={Home:0,End:end,ArrowLeft:now-jump,ArrowRight:now+jump,ArrowUp:now+jump,ArrowDown:now-jump,PageUp:now+.1,PageDown:now-.1};
  if(Object.hasOwn(actions,ev.key)){ev.preventDefault();seek(actions[ev.key])}
}
$('play').onclick=toggle;
$('reset').onclick=()=>seek(0);
$('timeline').onpointerdown=()=>{stop();paint()};
$('timeline').oninput=ev=>seek(+ev.target.value,true);
$('timeline').onkeydown=keySeek;
$('rate').onchange=ev=>{rate=+ev.target.value};
$('returnTrip').onchange=()=>{stop();domain()};
$('vectors').onclick=()=>{
  const v=$('vectors').getAttribute('aria-pressed')!=='true';
  attr($('vectors'),'aria-pressed',v);attr($('forceArrows'),'visibility',v?'visible':'hidden');
};
$('configure').onclick=()=>{
  $('settings').hidden=!$('settings').hidden;
  attr($('configure'),'aria-expanded',!$('settings').hidden);
};
$('defaults').onclick=()=>{
  stop();for(const id of inputs)$(id).value=$(id).defaultValue;
  configure();
};
for(const id of inputs)$(id).oninput=()=>{stop();configure()};
checkpoints.forEach((el,i)=>el.onclick=()=>point(i));
$('stations').onclick=ev=>{
  const target=ev.target.closest('[data-point]');
  if(target)point(+target.dataset.point);
};
charts.forEach((svg,i)=>{
  function scrub(ev){
    const box=svg.getBoundingClientRect(),p=plots[i];
    const x=(ev.clientX-box.left)*p.W/box.width;
    seek(end*(x-p.left)/(p.right-p.left),true);
  }
  svg.onpointerdown=ev=>{
    if(!ev.isPrimary||ev.button!==0)return;
    svg.setPointerCapture(ev.pointerId);scrub(ev);
  };
  svg.onpointermove=ev=>{if(svg.hasPointerCapture(ev.pointerId))scrub(ev)};
  svg.onkeydown=keySeek;
});
window.addEventListener('keydown',ev=>{
  if(ev.target.closest('input,button,select,lab-navigation,[role=slider]')||ev.ctrlKey||ev.altKey||ev.metaKey)return;
  if(ev.code==='Space'&&!ev.repeat){ev.preventDefault();toggle()}
  else if(ev.key.length===1&&letters.includes(ev.key.toUpperCase()))point(letters.indexOf(ev.key.toUpperCase()));
  else keySeek(ev);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();paint()}});
window.addEventListener('lab-theme-change',skin);
window.addEventListener('lab-language-change',localize);
skin();configure();localize();
const layout=new ResizeObserver(()=>{sizeLayout();paint()});
layout.observe($('scene'));layout.observe($('meter-T'));
})();
