  const gravity = 9.8;
  const byId=id=>document.getElementById(id);
const chartInk = {};
function refreshChartInk() {
  const styles = getComputedStyle(document.querySelector('.shell'));
  chartInk.vectors=['horizontal','vertical','resultant'].map(key=>styles.getPropertyValue('--'+key).trim());
  for (const role of ["field", "grid", "muted", "axis", "ink", "trace", "guide", "wash"]) {
    chartInk[role] = styles.getPropertyValue("--" + role).trim();
  }
}
refreshChartInk();
window.addEventListener("lab-theme-change", refreshChartInk);

  // ====== 物理與介面狀態 (預設：θ = +45°, y0 = 0 m, 角度範圍 0° ~ +90°) ======
  const state = {
    theta: 45,
    minTheta: 0,
    maxTheta: 90,
    v0: 20,
    y0: 0,
    t: 0,
    playing: false,
    speedFactor: 1.0,
    chart: "r",
    showCompare: false
  };

  const draft = {theta: state.theta, v0: state.v0, y0: state.y0};
  let launched = false;
  let observedTime = 0;
  function needsLaunch() {
    return !launched || Object.keys(draft).some(key => draft[key] !== state[key]);
  }

  let animFrameId = null;
  let lastTimestamp = null;

  // ====== DOM 元素 ======
  const sliderTheta = byId("sliderTheta");
  const angleAnalysis=byId('angleAnalysis');
  const sliderV0 = byId("sliderV0");
  const sliderY0 = byId("sliderY0");
  const sliderTime = byId("sliderTime");

  const valTheta = byId("valTheta");
  const sceneTheta=byId('sceneTheta');
  const sceneV0=byId('sceneV0');
  const sceneY0=byId('sceneY0');
  const speedPresets=document.querySelectorAll('[data-slider="sliderV0"] button');
  let displayedPresetSpeed;
  const valV0 = byId("valV0");
  const valY0 = byId("valY0");



  const outH = byId("outH");
  const outR = byId("outR");
  const outT = byId("outT");
  const hrFormulaBox = byId("hrFormulaBox");

  const [timeReading,xReading,yReading] = document.querySelectorAll("#livePosTag output");
  const timeLabel = byId("timeLabel");

  const btnLaunch = byId("btnLaunch");
  const btnSlow = byId("btnSlow");

  const chkCompare = byId("chkCompare");

  const trajCanvas = byId("trajCanvas");
  const hCanvas = byId("hCanvas");
  const rCanvas = byId("rCanvas");

  // ====== 物理計算核心 ======

  function flight({theta,v0,y0}=state){
    const rad=theta*Math.PI/180;
    const clean=n=>Math.abs(n)<1e-9?0:n;
    const vx=clean(v0*Math.cos(rad)),vy0=clean(v0*Math.sin(rad));
    const T=clean((vy0+Math.sqrt(vy0*vy0+2*gravity*y0))/gravity);
    const tPeak=Math.max(0,vy0/gravity);
    return {vx,vy0,T,tPeak,R:vx*T,H:y0+vy0*tPeak/2};
  }
  function posAtTime(t, p) {
    const x = p.vx * t;
    const y = Math.max(0, state.y0 + p.vy0 * t - 0.5 * gravity * t * t);
    const vy = p.vy0 - gravity * t;
    return { x, y, vx: p.vx, vy };
  }

  // ====== Canvas 工具 ======
  const phoneView=matchMedia("(max-width: 640px), (max-height: 520px) and (pointer: coarse)");
  function setupCanvas(canvas) {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr=Math.min(window.devicePixelRatio||1,phoneDevice?1.25:1.5);
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Use screen dimensions so a small plot or a narrow desktop window keeps its normal ink.
    const phoneScreen = Math.min(screen.width, screen.height) < 600 && matchMedia("(pointer: coarse)").matches;
    const strokeScale = phoneScreen ? Math.max(0.5, Math.min(0.75, w / 700)) : 1;
    return { ctx, w, h, strokeScale };
  }

  function fillRoundRect(ctx,x,y,w,h,r){
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);
    else ctx.rect(x,y,w,h);
    ctx.fill();
  }
  function drawArrow(ctx,x,y,tx,ty,color,width,head){
    const length=Math.hypot(tx-x,ty-y);
    if(length<3)return;
    head=Math.min(head,length*.45);
    ctx.save();
    ctx.translate(tx,ty);
    ctx.rotate(Math.atan2(ty-y,tx-x));
    ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(-length,0);
    ctx.lineTo(-head*.55,0);
    ctx.strokeStyle=chartInk.field;ctx.lineWidth=width+2;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-head*.89,-head*.46);ctx.lineTo(0,0);ctx.lineTo(-head*.89,head*.46);
    ctx.fillStyle=color;ctx.fill();ctx.restore();
  }
  function axisLabel(value, step) {
    const precision = Math.max(0, -Math.floor(Math.log10(step)));
    return Number(value.toFixed(precision)).toString();
  }

  function niceStep(maxVal,targetTicks){
    const rough=maxVal/targetTicks;
    const unit=10**Math.floor(Math.log10(rough));
    return [5,2,1].find(step=>step*unit<=rough)*unit;
  }

  // ====== 1. 繪製即時拋射軌跡圖 ======

  const fineSettings=document.querySelector('.fine-settings');
  let renderExhibit=null;
  const modePicker=document.querySelector('.view-picker');
  const modeStatus=byId('viewStatus');
  const preferenceKey='projectile.view.v1';
  const modes=['auto','3d','2d'];
  // A phone stays a phone in landscape. A narrow desktop window stays desktop.
  const phoneDevice=navigator.userAgentData?.mobile ||
    /iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent) ||
    ((navigator.maxTouchPoints>0 || matchMedia('(pointer: coarse)').matches) &&
      Math.min(screen.width,screen.height)<600);
  if(phoneDevice){
    document.documentElement.classList.add('phone-flight');
    document.querySelector('.camera-choice').hidden=true;
    document.querySelector('.sound-credit')?.remove();
  }
  let preference='auto';
  try{
    const saved=localStorage.getItem(preferenceKey);
    if(modes.includes(saved))preference=saved;
  }catch{}
  let cachedScene=null;
  let loadingScene=false;
  let unavailable=false;
  const loadedScripts=new Set();
  async function loadScene(){
    const sources=phoneDevice ? ['assets/projectile-v2/phone-scene.js?v=direct134'] : ['assets/seawater/three.min.js','assets/projectile-v2/earth-cut.js?v=direct134',
      'assets/projectile-v2/harbour.js?v=direct134','assets/projectile-v2/exhibit.js?v=direct134'];
    const loads=await Promise.allSettled(sources.map(async src=>{
      if(loadedScripts.has(src))return;
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=src;
        const timer=setTimeout(()=>{
          script.remove();
          reject(new Error('3D loading timed out'));
        },12000);
        script.onload=()=>{clearTimeout(timer);resolve();};
        script.onerror=()=>{clearTimeout(timer);reject(new Error('Could not load '+src));};
        document.head.append(script);
      });
      loadedScripts.add(src);
    }));
    const failure=loads.find(load=>load.status==='rejected');
    if(failure)throw failure.reason;
    return (phoneDevice?createPhoneScene:createProjectileExhibit)(byId('exhibitCanvas'));
  }
  function refreshPicker(){
    for(const button of modePicker.querySelectorAll('button')){
      button.disabled=state.playing || loadingScene;
      button.classList.toggle('auto-target',preference==='auto' && button.value===(renderExhibit?'3d':'2d'));
      button.setAttribute('aria-pressed',String(button.value===preference));
    }
    modeStatus.textContent=loadingScene?'…':unavailable
      ?labLanguage.pick('3D unavailable · 2D','3D 未能載入 · 2D')
      :'';
  }
  async function chooseView(mode){
    if(state.playing || loadingScene || !modes.includes(mode))return;
    preference=mode;
    const use3d=mode==='3d' || (mode==='auto' && !phoneDevice);
    unavailable=false;
    if(use3d && !cachedScene){
      loadingScene=true;
      refreshPicker();
      btnLaunch.disabled=true;
      try{cachedScene=await loadScene();}
      catch(error){unavailable=true;console.warn(error);}
      finally{loadingScene=false;}
    }
    const next=use3d?cachedScene:null;
    if(next!==renderExhibit || !document.documentElement.dataset.render){
      clearImpact();
      resetView();
      view.launchFrame=null;
      handle=sideDrag=modelDrag=stationDrag=stationHover=hoverCue=null;
      canOrbit=false;
      trajCanvas.classList.remove('can-orbit');
      renderExhibit=next;
      angleValue.hidden=true;
      byId('rigInset').hidden=true;
      stationToggle.hidden=phoneDevice || !next;
      document.documentElement.dataset.render=next?'3d':'2d';
      document.documentElement.classList.toggle('economy-render',phoneDevice);
      fineSettings.open=!next;
      for(const [node,key] of [[sceneTheta,'theta'],[sceneV0,'v0'],[sceneY0,'y0']]){
        node.parentElement.style.color=next?next.cueColors[key]:'';
      }
      rangeLayoutKey=null;
      lastInsetPaint=-Infinity;
    }
    updatePlayButtons();
    updateUI();
  }
  modePicker.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button || button.disabled)return;
    try{localStorage.setItem(preferenceKey,button.value);}catch{}
    chooseView(button.value);
  });
  const view={launchFrame:null,active:false,yaw:0,pitch:0,zoom:1};
  const fingers=new Map();
  let canOrbit=false;
  function resetView(){
    Object.assign(view,{active:false,yaw:0,pitch:0,zoom:1});
    fingers.clear();
  }
  let handle,sideDrag;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function paintSide(ctx,w,h,scale,start,floor,p,pos){
    const base=floor+7;
    ctx.save();

    ctx.fillStyle='#142d38';
    ctx.fillRect(0,base,w,h-base);
    ctx.fillStyle='#77dacc';
    ctx.fillRect(0,base,w,2);
    const stride=Math.max(10,Math.ceil(40/(scale*10))*10);
    ctx.font='bold 11px system-ui';
    ctx.textAlign='center';
    for(let m=0;m<=pos.x+1e-6;m+=stride){
      const x=start+m*scale;
      ctx.fillRect(x,base,1,6);
      ctx.fillText(m+' m',x,base+19);
    }
    const editing=!state.playing && (!launched || state.t>=p.T);
    const setting=editing?draft:state;
    const y=floor-setting.y0*scale;
    const angle=setting.theta*Math.PI/180;
    const reach=34+setting.v0*1.3;
    const tip={x:start+reach*Math.cos(angle),y:Math.min(floor+12,y-reach*Math.sin(angle))};
    handle=editing?{x:start,y,tip,scale}:null;
    ctx.fillStyle='#334e5a';
    ctx.fillRect(start-12,y+7,24,base-y-7);
    ctx.fillStyle='#f7bd50';
    ctx.fillRect(start-17,y+7,34,3);
    if(editing){
      ctx.strokeStyle='#edb1ff';
      ctx.lineWidth=3;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(start,y);ctx.lineTo(tip.x,tip.y);ctx.stroke();
      ctx.fillStyle='#edb1ff';
      ctx.beginPath();ctx.arc(tip.x,tip.y,7,0,2*Math.PI);ctx.fill();
      ctx.font='bold 18px system-ui';ctx.fillText('↕',start-25,y+6);
      ctx.font='bold 12px system-ui';
      ctx.fillStyle='#fff';
      ctx.textAlign='left';
      ctx.fillText('v₀',tip.x+10,tip.y+4);
    }
    if(!launched || state.t>0){
      ctx.fillStyle='#ffd468';ctx.beginPath();ctx.arc(start,y,6,0,2*Math.PI);ctx.fill();
    }
    if(impactStart!==null && state.t>=p.T){
      const u=clamp((performance.now()-impactStart)/650,0,1);
      const x=start+pos.x*scale;
      ctx.globalAlpha=1-u;
      for(let i=0;i<16;i++){
        ctx.fillStyle=i%2?'#ffd977':'#c8bfa9';
        ctx.beginPath();
        ctx.arc(x+Math.cos(i*2.4)*33*u,base-(12+i%5*6)*4*u*(1-u),1+i%3,0,2*Math.PI);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  const ballInset=byId('ballInset');
  const insetCanvas=byId('insetCanvas');
  const insetToggle=byId('toggleInset');
  if(phoneDevice || phoneView.matches){ballInset.hidden=true;insetToggle.setAttribute('aria-pressed','false')}
  insetToggle.addEventListener('click',()=>{
    ballInset.hidden=!ballInset.hidden;
    if(phoneView.matches && !ballInset.hidden && renderExhibit)renderExhibit.stationOpen=false;
    insetToggle.setAttribute('aria-pressed',String(!ballInset.hidden));
    updateUI();
  });
  function drawCloseUp(ctx,w,h,vx,vy,maxSpeed,colors,flight){
    const x=w*.42,y=h/2,radius=Math.min(32,h*.095,w*.08);
    ctx.clearRect(0,0,w,h);
    const finish=ctx.createRadialGradient(x-radius*.35,y-radius*.4,0,x,y,radius);
    finish.addColorStop(0,'#fff');
    finish.addColorStop(.45,'#8da9b8');
    finish.addColorStop(.84,'#233c49');
    finish.addColorStop(1,'#8ba7ac');
    ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);ctx.fillStyle=finish;ctx.fill();
    if(flight && launched && state.t>0 && state.t<flight.model.T){
      const metresToPixels=flight.scale*radius/flight.fieldRadius;
      drawFireTrail(ctx,flight.model,state.t,metresToPixels,
        px=>x+(px-flight.pos.x)*metresToPixels,
        py=>y-(py-flight.pos.y)*metresToPixels,w,h,radius);
    }
    const scale=Math.min(w*.39,h*.38)/maxSpeed;
    const dx=vx*scale,dy=-vy*scale;
    const horizontal=Math.abs(vy)<1e-8,vertical=Math.abs(vx)<1e-8;
    const tips=[[x+dx,y],[x,y+dy],[x+dx,y+dy]];
    if(!horizontal && !vertical){
      ctx.save();
      ctx.strokeStyle=chartInk.muted;ctx.lineWidth=1;ctx.setLineDash([3,3]);
      ctx.beginPath();ctx.moveTo(...tips[0]);ctx.lineTo(...tips[2]);ctx.lineTo(...tips[1]);ctx.stroke();
      ctx.restore();
      drawArrow(ctx,x,y,...tips[0],colors[0],3,9);
      drawArrow(ctx,x,y,...tips[1],colors[1],3,9);
    }
    drawArrow(ctx,x,y,...tips[2],colors[2],3,11);
    ctx.font=w<130?'bold 12px sans-serif':'bold 16px sans-serif';
    const occupied=[];
    // Intersect the shaft with a padded label rectangle, including both arrow ends.
    function crosses(rect,tip){
      let enter=0,exit=1;
      for(const [origin,end,min,max] of [[x,tip[0],rect.l-3,rect.r+3],[y,tip[1],rect.t-3,rect.b+3]]){
        const delta=end-origin;
        if(Math.abs(delta)<1e-8){if(origin<min || origin>max)return false;continue;}
        const a=(min-origin)/delta,b=(max-origin)/delta;
        enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
      }
      return enter<=exit;
    }
    function label(text,i,preferredX,preferredY,side=0){
      const m=ctx.measureText(text);
      const width=Math.ceil(m.width)+4,ascent=Math.ceil(m.actualBoundingBoxAscent),height=ascent+Math.ceil(m.actualBoundingBoxDescent)+4;
      let best,cost=Infinity;
      function consider(l,t){
        l=Math.max(2,Math.min(w-width-2,l));t=Math.max(2,Math.min(h-height-2,t));
        const distance=(l-preferredX)**2+(t-preferredY)**2;
        if(distance>=cost)return;
        const rect={l,t,r:l+width,b:t+height};
        if((side<0 && rect.b>y-2) || (side>0 && rect.t<y+2))return;
        if(occupied.some(o=>rect.l<o.r+3 && rect.r>o.l-3 && rect.t<o.b+3 && rect.b>o.t-3))return;
        const ballGap=Math.hypot(Math.max(l-x,0,x-rect.r),Math.max(t-y,0,y-rect.b));
        const score=distance+
          (ballGap<radius+2?1e6:0)+tips.filter(tip=>crosses(rect,tip)).length*1e5;
        if(score<cost){cost=score;best=rect;}
      }
      consider(preferredX,preferredY);
      if(cost>0){
        for(let t=2;t<=h-height;t+=5)for(let l=2;l<=w-width;l+=5)consider(l,t);
      }
      occupied.push(best);
      const px=best.l+2,py=best.t+2+ascent;
      ctx.lineWidth=3;ctx.strokeStyle=chartInk.field;ctx.strokeText(text,px,py);
      ctx.fillStyle=colors[i];ctx.fillText(text,px,py);
    }
    if(horizontal && vertical){
      label('v = 0',2,x+radius+5,y-8);
    }else if(horizontal){
      label('v = vₓ',2,x+dx+5,y-8);
      label('vᵧ = 0',1,x-24,y+radius+5);
    }else if(vertical){
      label('v = vᵧ',2,x+5,y+dy-9);
      label('vₓ = 0',0,x+radius+5,y+5);
    }else{
      const rising=vy>0;
      label('vₓ',0,x+dx+4,y+(rising?4:-21),rising?1:-1);
      label('vᵧ',1,x-25,y+dy-9);
      label('v',2,x+dx+4,y+dy+(rising?-17:4),rising?-1:1);
    }
  }
  const probe=document.createElement('div'),pin=document.createElement('i');
  probe.className='flight-probe';pin.className='flight-probe-pin';
  trajCanvas.parentElement.append(pin,probe);
  function hideProbe(){probe.hidden=true;pin.hidden=true;}
  hideProbe();
  function inspectFlight(event,seek=false){
    const {p,project}=trajectoryView,rect=trajCanvas.getBoundingClientRect();
    const x=event.clientX-rect.left,y=event.clientY-rect.top;
    let best=seek?Infinity:100,time=state.t,previous=project(0,state.y0);
    // Interpolate along observed segments. Vertical flights can cross a height twice.
    for(let i=1;i<=80;i++){
      const point=posAtTime(observedTime*i/80,p),next=project(point.x,point.y);
      const dx=next.x-previous.x,dy=next.y-previous.y;
      const u=Math.max(0,Math.min(1,((x-previous.x)*dx+(y-previous.y)*dy)/(dx*dx+dy*dy||1)));
      const distance=(x-previous.x-u*dx)**2+(y-previous.y-u*dy)**2;
      const t=observedTime*(i-1+u)/80;
      if(distance<best-1e-6 || (Math.abs(distance-best)<1e-6 && Math.abs(t-state.t)<Math.abs(time-state.t))){
        best=distance;time=t;
      }
      previous=next;
    }
    if(seek){state.t=time;updatePlayButtons();updateUI();return;}
    if(best>=100){hideProbe();return;}
    const pos=posAtTime(time,p),anchor=project(pos.x,pos.y);
    const signed=(v,n)=>Math.abs(v)<.5*10**(-n)?(0).toFixed(n):(v>0?'+':'−')+Math.abs(v).toFixed(n);
    const times=[time],other=2*p.vy0/gravity-time;
    if(Math.abs(p.vx)<1e-8 && other>=0 && other<=p.T && Math.abs(other-time)>.01)times.push(other);
    probe.textContent=times.sort((a,b)=>a-b).map(t=>{
      const {vx,vy}=posAtTime(t,p),speed=Math.hypot(vx,vy);
      const angle=speed<.005?'—':signed(Math.atan2(vy,vx)*180/Math.PI,1)+'°';
      return 't   '+t.toFixed(2)+' s\nvₓ  '+signed(vx,2)+' m/s\nvᵧ  '+signed(vy,2)+' m/s\n|v| '+speed.toFixed(2)+' m/s\nθ   '+angle;
    }).join('\n\n');
    pin.hidden=probe.hidden=false;
    pin.style.left=anchor.x+'px';pin.style.top=anchor.y+'px';
    const width=probe.offsetWidth,height=probe.offsetHeight;
    probe.style.left=Math.max(2,Math.min(rect.width-width-2,anchor.x+width+15<rect.width?anchor.x+12:anchor.x-width-12))+'px';
    probe.style.top=Math.max(2,Math.min(rect.height-height-2,anchor.y-height/2))+'px';
  }
  function changeSetting(source,value){
    source.value=String(value);source.dispatchEvent(new Event('input',{bubbles:true}));
  }
  const stationSurface=byId('rigInsetCanvas'),stationLaunch=byId('rigInsetLaunch');
  const stationValue=byId('rigInsetValue');
  let stationDrag=null,stationHover=null;
  let modelDrag=null,hoverCue=null;
  const angleValue=document.createElement('output');
  angleValue.className='rig-angle-value';angleValue.hidden=true;
  trajCanvas.parentElement.append(angleValue);
  let arcPoints=[];
  function editTarget(event,station=false){
    const {muzzle,speedTip:end,liftBadge,onArc}=renderExhibit.controlAnchor(station);
    const rect=(station?stationSurface:trajCanvas).getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
    if(Math.hypot(x-liftBadge.x,y-liftBadge.y)<16)return 'y0';

    const dx=end.x-muzzle.x,dy=end.y-muzzle.y;
    const t=Math.max(.15,Math.min(1,((x-muzzle.x)*dx+(y-muzzle.y)*dy)/(dx*dx+dy*dy||1)));
    if(Math.hypot(x-muzzle.x-t*dx,y-muzzle.y-t*dy)<10)return 'v0';
    if((station?renderExhibit.angleGuidePoints(onArc):arcPoints).some(p=>Math.hypot(x-p.x,y-p.y)<9))return 'theta';
    return renderExhibit.pickControl(event.clientX,event.clientY,station);
  }
  function placeRigHints(w,h){
    angleValue.hidden=true;
    if(state.playing)hoverCue=null;
    if(!renderExhibit || state.playing)return;
    const {muzzle,pivot,onArc,liftBadge,speedTip}=renderExhibit.controlAnchor();
    arcPoints=renderExhibit.angleGuidePoints(onArc);
    const tick=arcPoints[arcPoints.length-1],focused=modelDrag?.key ?? hoverCue;
    if(!focused)return;
    angleValue.style.color=renderExhibit.cueColors[focused];
    angleValue.textContent=settingText(focused);
    angleValue.hidden=false;
    const width=angleValue.offsetWidth,height=angleValue.offsetHeight;
    const speed=focused==='v0';
    const tip=speed?speedTip:tick,base=speed?muzzle:pivot;
    const dir=Math.atan2(tip.y-base.y,tip.x-base.x);
    const dx=Math.cos(dir),dy=Math.sin(dir);
    const gap=speed?4+Math.min(width/Math.abs(dx),height/Math.abs(dy))/2:15;
    const x=focused==='y0'?liftBadge.x:tip.x+dx*gap;
    const y=focused==='y0'?liftBadge.y-height/2-15:tip.y+dy*gap;
    angleValue.style.left=clamp(x-width/2,2,w-width-2)+'px';
    angleValue.style.top=clamp(y-height/2,2,h-height-2)+'px';
  }
  const previewLabel=document.createElement('output');
  previewLabel.className='launch-preview';previewLabel.hidden=true;
  trajCanvas.parentElement.append(previewLabel);
  let trajectoryView;
  // Sample only elapsed simulation time so pausing and scrubbing reproduce the same flame.
  function drawFireTrail(ctx,p,t,scale,toX,toY,w,h,radius,project){
    const head=posAtTime(t,p);
    const speed=Math.hypot(head.vx,head.vy);

    const duration=Math.min(t,.23,86/Math.max(1,speed*scale));
    const stations=[];
    for(let j=0;j<=24;j++){
      const u=j/24,point=posAtTime(t-duration*u,p);
      const magnitude=Math.hypot(point.vx,point.vy)||1;
      const screen=project?project(point.x,point.y):{x:toX(point.x),y:toY(point.y)};
      stations.push({...screen,nx:point.vy/magnitude,ny:point.vx/magnitude,u});
    }
    const first=stations[0],last=stations[24];
    if(Math.hypot(last.x-first.x,last.y-first.y)<radius+2)return;
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.moveTo(first.x+radius,first.y);
    ctx.arc(first.x,first.y,radius,0,2*Math.PI);ctx.clip('evenodd');
    function ribbon(reach,width,phase,stops){
      const end=Math.max(2,Math.round(24*reach)),tail=stations[end];
      const fill=ctx.createLinearGradient(first.x,first.y,tail.x,tail.y);
      stops.forEach(([at,color])=>fill.addColorStop(at,color));
      const edge=(j,side)=>{
        const q=stations[j],f=j/end;
        const wave=Math.sin(phase+f*9-t*21)+.4*Math.sin(f*17+t*13);
        const offset=radius*(wave*.32*f+side*width*(1-f)**.65*(1+.19*wave));
        return [q.x+q.nx*offset,q.y+q.ny*offset];
      };
      ctx.beginPath();ctx.moveTo(...edge(0,1));
      for(let j=1;j<=end;j++)ctx.lineTo(...edge(j,1));
      for(let j=end;j>=0;j--)ctx.lineTo(...edge(j,-1));
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    }
    ribbon(1,1.3,.8,[[0,'#ff9b25'],[.38,'#ff641ad9'],[.76,'#de431381'],[1,'#bb351000']]);
    ribbon(.82,.82,2,[[0,'#fff4ab'],[.42,'#ffbc32'],[1,'#ff781000']]);
    ribbon(.52,.44,4,[[0,'#fffde5'],[.68,'#ffe484'],[1,'#ffbf3800']]);
    ctx.restore();
  }
  const landingRange=document.createElement('output');
  landingRange.className='landing-range';landingRange.hidden=true;
  trajCanvas.parentElement.append(landingRange);
  let rangeLayoutKey=null;
  function placeRange(model,project,w,h){
    const end=project(model.R,0);
    landingRange.hidden=!(launched && model.T>0 && state.t>=model.T && !state.playing &&
      end.x>=0 && end.x<=w && end.y>=0 && end.y<=h);
    if(landingRange.hidden){rangeLayoutKey=null;return;}
    const reading=model.R.toFixed(2)+' m';
    if(landingRange.textContent!==reading)landingRange.textContent=reading;
    const width=landingRange.offsetWidth,height=landingRange.offsetHeight;
    const insetBounds=ballInset.hidden?null:ballInset.getBoundingClientRect();
    const key=[w,h,end.x,end.y,model.R,model.T,width,height,view.yaw,view.pitch,view.zoom,insetBounds?.width,insetBounds?.height].join('/');
    if(key===rangeLayoutKey)return;
    rangeLayoutKey=key;
    const curve=[];
    for(let i=0;i<=80;i++){
      const point=posAtTime(model.T*i/80,model);
      curve.push(project(point.x,point.y));
    }
    let best=-Infinity;
    for(const [dx,dy] of [[12,15],[-width-12,15],[12,-height-13],[-width-12,-height-13],[12,-height/2],[-width-12,-height/2]]){
      const x=Math.max(3,Math.min(w-width-3,end.x+dx)),y=Math.max(3,Math.min(h-height-3,end.y+dy));
      const clearance=Math.min(...curve.map(q=>Math.hypot(Math.max(x-q.x,0,q.x-x-width),Math.max(y-q.y,0,q.y-y-height))));
      if(!renderExhibit && y+height>h-30)continue;
      const underInset=!ballInset.hidden && x<ballInset.offsetLeft+ballInset.offsetWidth && x+width>ballInset.offsetLeft && y<ballInset.offsetTop+ballInset.offsetHeight && y+height>ballInset.offsetTop;
      const score=Math.min(20,clearance)-(underInset?100:0);
      if(score>best){best=score;landingRange.style.left=x+'px';landingRange.style.top=y+'px';}
      if(best===20)break;
    }
  }
  let impactStart=null,impactFrame=0;
  function clearImpact(){
    if(impactFrame)cancelAnimationFrame(impactFrame);
    impactFrame=0;impactStart=null;
  }
  function beginImpact(){
    clearImpact();
    if(phoneDevice)return;

    impactStart=performance.now();
    let previousImpactTime=impactStart;
    function fade(now){
      renderExhibit?.observeFrame(now-previousImpactTime);previousImpactTime=now;
      if(now-impactStart>=(renderExhibit?.impactDurationMs ?? 650)){impactFrame=0;drawTrajectory();return;}
      if(!renderExhibit?.stepImpact?.((now-impactStart)/1000))drawTrajectory();
      impactFrame=requestAnimationFrame(fade);
    }
    impactFrame=requestAnimationFrame(fade);
  }

  function paintCues(redraw=true){
    renderExhibit?.focusCue(stationDrag?.key ?? modelDrag?.key ?? stationHover ?? hoverCue,redraw);
  }
  function sideFrame(w,h,p,reference){
    const start=48,floor=h-38;
    const topMargin=Math.max(54,48+Math.sin(draft.theta*Math.PI/180)*(34+draft.v0*1.3));
    const maxHeight=launched?Math.max(p.H,draft.y0,reference?.H||0):40;
    const scale=Math.min((w-start-22)/Math.max(launched?p.R:0,reference?.R||0,12),
      (floor-topMargin)/Math.max(12,maxHeight));

    return {start,floor,scale};
  }

  let lastInsetPaint=-Infinity,lastInsetTime=-1;
  // On phones the camera and the background stay fixed between launch and landing.
  // Keep canvas dimensions, projection and shot parameters out of the frame loop.
  let advanceOverlay=null;
  function drawTrajectory(){
    advanceOverlay=null;
    const {ctx,w,h} = setupCanvas(trajCanvas);
    const p = flight();
    const reference = angleAnalysis.open && state.showCompare ? flight({...state,theta:45}) : null;
    canOrbit=Boolean(renderExhibit && launched && p.T>0 && state.t>=p.T && !state.playing);
    trajCanvas.classList.toggle('can-orbit',canOrbit);
    if(!canOrbit && (view.active || fingers.size))resetView();
    const pos=posAtTime(state.t,p);
    const ready=!launched;


    // The 3D views fit their own cameras.
    const {start,floor,scale}=renderExhibit
      ? {start:w/2,floor:h/2,scale:Math.min(w/(pos.x+5),h/(Math.abs(pos.y-state.y0)+4))}
      : sideFrame(w,h,p,reference);
    const toPxX = x => start+x*scale;
    const toPxY = y => floor-y*scale;
    const frameTime=performance.now();
    const insetDue=!state.playing ? !impactFrame || state.t!==lastInsetTime : frameTime-lastInsetPaint>=32;
    const inset=!ballInset.hidden && insetDue ? setupCanvas(insetCanvas) : null;
    if(inset){lastInsetPaint=frameTime;lastInsetTime=state.t;}
    if(ballInset.hidden){lastInsetPaint=-Infinity;lastInsetTime=-1;}
    const preview=draft.theta!==state.theta || draft.v0!==state.v0 || draft.y0!==state.y0 ? draft : null;
    previewLabel.hidden=!preview;
    if(preview)previewLabel.textContent=labLanguage.pick("Preview","預覽");
    if(renderExhibit)paintCues(false);
    const project=renderExhibit ? renderExhibit({editable:!state.playing,editSpeed:draft.v0,ready,preview,impactAge:impactStart===null?-1:(performance.now()-impactStart)/1000,w,h,start,muzzleY:toPxY(state.y0),x:toPxX(pos.x),y:toPxY(pos.y),theta:state.theta,size:scale,view,flight:{...p,time:state.t,y0:state.y0,g:gravity}})
      : (x,y)=>({x:toPxX(x),y:toPxY(y)});
    hideProbe();
    trajectoryView = {p,project};
    if(!ballInset.hidden){
      const point=project(pos.x,pos.y);
      const left=ballInset.offsetLeft,top=ballInset.offsetTop;
      const overlaps=point.x>=left-8 && point.x<=left+ballInset.offsetWidth+8 &&
        point.y>=top-8 && point.y<=top+ballInset.offsetHeight+8;
      ballInset.classList.toggle('is-over-ball',launched && overlaps);
    }
    placeRange(p,project,w,h);

    if(renderExhibit){
      stationLaunch.disabled=(!ready && !canOrbit) || btnLaunch.disabled;
      if(!canOrbit)stationHover=null;
      if(!state.playing || state.t===0){
        if(!phoneDevice)updateStationValue();
        placeRigHints(w,h);
      }
    }

    function path(model,end,color,dash,width=2,outline=false){
      const first=project(0,state.y0);
      ctx.beginPath();ctx.moveTo(first.x,first.y);
      if(renderExhibit && !phoneDevice){
        // Perspective needs samples. Stop at the current simulation time.
        const samples=Math.min(80,Math.ceil(end*32));
        for(let i=1;i<=samples;i++){
          const point=posAtTime(end*i/samples,model),pt=project(point.x,point.y);
          ctx.lineTo(pt.x,pt.y);
        }
      }else{
        const last=posAtTime(end,model);
        const ctrl=project(model.vx*end/2,state.y0+model.vy0*end/2);
        const stop=project(last.x,last.y);
        ctx.quadraticCurveTo(ctrl.x,ctrl.y,stop.x,stop.y);
      }
      ctx.save();ctx.lineCap="round";ctx.lineJoin="round";ctx.setLineDash(dash);
      if(outline){ctx.strokeStyle=chartInk.field;ctx.lineWidth=width+2;ctx.stroke();}
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.restore();
    }
    function paintFrame(pos){
      ctx.clearRect(0,0,w,h);
      if(!renderExhibit)paintSide(ctx,w,h,scale,start,floor,p,pos);
      else if(phoneDevice && launched)drawDeckMarks(ctx,project,pos.x);
      if(reference && launched)path(reference,Math.min(state.t,reference.T),chartInk.guide,[6,5]);

      path(p,state.t,chartInk.trace,[],1.8,true);
      if(launched){
        ctx.save();
        ctx.fillStyle='#ffe1a2';ctx.strokeStyle='#384344';ctx.lineWidth=1;
        for(let t=.5;t<=state.t;t+=.5){
          const sample=posAtTime(t,p),dot=project(sample.x,sample.y);
          ctx.beginPath();ctx.arc(dot.x,dot.y,3,0,2*Math.PI);ctx.fill();ctx.stroke();
        }
        ctx.restore();
      }
      const fieldRadius=renderExhibit?Math.max(4,.235*scale):6;
      if(!phoneDevice && launched && state.t>0 && state.t<p.T){
        drawFireTrail(ctx,p,state.t,scale,toPxX,toPxY,w,h,fieldRadius,project);
      }
      if(!phoneDevice && !state.playing)renderExhibit?.clearSpeedSilhouette(ctx,w,h);

      if(inset)drawCloseUp(inset.ctx,inset.w,inset.h,p.vx,pos.vy,Math.hypot(p.vx,p.vy0-gravity*p.T)||1,chartInk.vectors,{model:p,pos,scale,fieldRadius});
      if((!renderExhibit || phoneDevice) && launched){
        const {x,y}=project(pos.x,pos.y);
        ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.fillStyle="#ffce50";ctx.fill();ctx.strokeStyle="#142531";ctx.lineWidth=2;ctx.stroke();

      }
    }
    paintFrame(pos);
    if(phoneDevice && state.playing)advanceOverlay=()=>paintFrame(posAtTime(state.t,p));
  }

  function drawDeckMarks(ctx,project,distance){
    const level=0;
    ctx.save();
    ctx.lineWidth=1.2;
    ctx.font='bold 10px system-ui';
    ctx.textAlign='center';
    for(let r=10;r<=distance+1e-8;r+=10){
      const center=project(r,level),next=project(r+10,level);
      const spacing=Math.hypot(next.x-center.x,next.y-center.y);
      const stride=10*Math.max(1,Math.ceil(35/Math.max(1,spacing)));
      if(r%stride)continue;
      ctx.strokeStyle='#98e5de';ctx.fillStyle='#ccfffb';
      ctx.beginPath();
      for(let i=-8;i<=8;i++){
        const a=i*.026,pt=project(r*Math.cos(a),level,r*Math.sin(a));
        if(i===-8)ctx.moveTo(pt.x,pt.y);else ctx.lineTo(pt.x,pt.y);
      }
      ctx.stroke();
      const at=project(r*Math.cos(.15),level,r*Math.sin(.15));
      ctx.fillText(r+' m',at.x,at.y+11);
    }
    ctx.restore();
  }

  function drawAngleChart(canvas,type){
    const {ctx,w,h,strokeScale:s}=setupCanvas(canvas);
    ctx.clearRect(0,0,w,h);
    const {minTheta:min,maxTheta:max,theta,v0,y0}=state;
    const optimum=type==='H'?90:Math.atan2(v0,Math.sqrt(v0*v0+2*gravity*y0))*180/Math.PI;
    const value=theta=>flight({theta,v0,y0})[type];
    const cap=Math.max(1,value(optimum)*1.15),bottom=h-42,right=w-20;
    const x=d=>52+(right-52)*(d-min)/(max-min);
    const y=v=>bottom-(bottom-24)*v/cap;
    function line(x1,y1,x2,y2,ink=chartInk.grid,width=1.5,dash=0){
      ctx.strokeStyle=ink;ctx.lineWidth=width*s;
      ctx.setLineDash(dash?[dash,dash]:[]);
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    }
    const degrees=d=>(d>0?'+':'')+d+'°';
    ctx.font='bold 11.5px sans-serif';ctx.fillStyle=chartInk.muted;
    ctx.textAlign='center';ctx.textBaseline='top';
    for(let d=min;d<=max;d+=(max-min<=90?15:30)){
      line(x(d),24,x(d),bottom);
      ctx.fillText(degrees(d),x(d),bottom+7);
    }
    const step=niceStep(cap,4);
    ctx.textAlign='right';ctx.textBaseline='middle';
    for(let v=0;v<=cap;v+=step){
      line(52,y(v),right,y(v));
      ctx.fillText(axisLabel(v,step),45,y(v));
    }
    if(min<0)line(x(0),24,x(0),bottom,chartInk.guide,2,5);
    line(52,24,52,bottom,chartInk.axis,2.6);
    line(52,bottom,right,bottom,chartInk.axis,2.6);
    ctx.fillStyle=chartInk.ink;ctx.font='bold 12.5px sans-serif';
    ctx.fillText('θ (°)',right,bottom+24);
    ctx.textAlign='left';ctx.fillText(type+' (m)',10,11);

    ctx.beginPath();
    for(let d=min;d<=max;d+=.5)ctx.lineTo(x(d),y(value(d)));
    ctx.strokeStyle=chartInk.trace;ctx.lineWidth=4.5*s;ctx.lineJoin='round';ctx.stroke();
    ctx.lineTo(right,bottom);ctx.lineTo(52,bottom);
    ctx.fillStyle=chartInk.wash;ctx.fill();
    if(type==='R'){
      const ox=x(optimum),oy=y(value(optimum));
      line(ox,oy,ox,bottom,chartInk.trace,2,4);
      ctx.font='bold 11.5px sans-serif';ctx.fillStyle=chartInk.trace;
      ctx.textAlign='center';ctx.textBaseline='bottom';
      ctx.fillText('θ*='+optimum.toFixed(1)+'°',clamp(ox,84,right-32),Math.max(38,oy-6));
    }
    const v=value(theta),cx=x(theta),cy=y(v);
    line(cx,24,cx,bottom,chartInk.ink,1.6,3);
    ctx.setLineDash([]);ctx.beginPath();ctx.arc(cx,cy,7.5*s,0,2*Math.PI);
    ctx.fillStyle=chartInk.field;ctx.fill();ctx.lineWidth=3.8*s;ctx.stroke();
    const label=degrees(theta)+', '+v.toFixed(1)+'m';
    ctx.font='bold 12px sans-serif';
    const width=ctx.measureText(label).width+12;
    const left=cx+width+16>w?cx-width-10:cx+10,top=cy<30?cy+10:cy-26;
    ctx.fillStyle=chartInk.ink;fillRoundRect(ctx,left,top,width,22,5);
    ctx.fillStyle=chartInk.field;ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.fillText(label,left+6,top+11);
  }
  // ====== 更新按鈕狀態 ======
  function updatePlayButtons() {
    refreshPicker();
    const p = flight();
    const pending=needsLaunch();
    btnLaunch.disabled = loadingScene || (pending ? flight(draft).T <= 0 : p.T <= 0);
    const label = pending ? labLanguage.pick("Launch","發射") : state.playing ? labLanguage.pick("Pause","暫停")
      : state.t >= p.T && p.T > 0 ? labLanguage.pick("Replay","重播")
      : state.t > 0 ? labLanguage.pick("Resume","繼續") : labLanguage.pick("Play","播放");
    btnLaunch.querySelector(".action-label").textContent = label;
    btnLaunch.title = label;
    btnLaunch.setAttribute("aria-label", label);
    btnLaunch.querySelector("path").setAttribute("d", state.playing && !pending ? "M8 5v14 M16 5v14" : "M6 4l14 8-14 8z");

  }

  // ====== 更新介面數據與重繪 ======
  const flightPhase=byId('flightPhase');
  const flightCharts=[...document.querySelectorAll('.flight-charts .flight-chart:not(.speed-chart)')];
  byId('jumpPeak')?.addEventListener('click',()=>{
    state.playing=false;
    stopAnimationLoop();
    state.t=flight().tPeak;
    updatePlayButtons();
    updateUI();
  });
  let chartsVisible=true;
  const chartObserver=new IntersectionObserver(([entry])=>{
    chartsVisible=entry.isIntersecting;
    if(chartsVisible){const p=flight();updateFlightPanels(p,state.t,p.vy0-gravity*state.t);}
  });
  chartObserver.observe(document.querySelector('.flight-charts'));
  const speedChart=document.querySelector('.speed-chart');
  let tickLayout='';
  const resetTickLayout=()=>{tickLayout=''};
  window.addEventListener('resize',resetTickLayout);
  document.fonts?.addEventListener('loadingdone',resetTickLayout);
  function drawSpeedChart(p,t){
    const speedAt=time=>Math.hypot(p.vx,p.vy0-gravity*time);
    const ceiling=Math.max(5,5*Math.ceil(Math.max(speedAt(0),speedAt(p.T))/5));
    const x=time=>49+278*(p.T?time/p.T:0),y=time=>100-84*speedAt(time)/ceiling;
    const minimumTime=Math.max(0,Math.min(p.T,p.vy0/gravity));
    const guides=speedChart.querySelector('.minimum');
    const reveal=t>minimumTime+1e-9;
    guides.setAttribute('display',reveal?'inline':'none');
    if(reveal){
      const mx=x(minimumTime),my=y(minimumTime);
      guides.querySelector('path').setAttribute('d',`M49 ${my}H${mx}V100`);
      const speedLabel=guides.querySelector('.min-speed'),timeLabel=guides.querySelector('.min-time');
      const marker=guides.querySelector('.min-dot');
      marker.setAttribute('cx',mx);
      marker.setAttribute('cy',my);
      speedLabel.setAttribute('y',my+3);
      speedLabel.textContent=speedAt(minimumTime).toFixed(2);
      timeLabel.setAttribute('x',mx);
      timeLabel.setAttribute('text-anchor',mx<70?'start':mx>300?'end':'middle');
      timeLabel.textContent=minimumTime.toFixed(2)+' s';
    }

    const curve=['M49 '+y(0).toFixed(2)];
    const step=p.T/64;
    for(let i=1;i<=64 && step>0;i++){
      const end=Math.min(t,i*step);
      if(minimumTime>(i-1)*step && minimumTime<end)curve.push('L'+x(minimumTime)+' '+y(minimumTime));
      curve.push('L'+x(end).toFixed(2)+' '+y(end).toFixed(2));
      if(end>=t)break;
    }
    speedChart.querySelector('.trace').setAttribute('d',curve.join(' '));
    const dot=speedChart.querySelector('svg > circle');
    dot.setAttribute('cx',x(t));dot.setAttribute('cy',y(t));
    speedChart.querySelector('.upper').textContent=ceiling;
    speedChart.querySelector('.mid').textContent=ceiling/2;
    speedChart.querySelector('.end-time').textContent=p.T.toFixed(2);
    speedChart.querySelector('output').textContent=speedAt(t).toFixed(2)+' m/s';
    const layout=[p.T,minimumTime,ceiling,speedAt(minimumTime),reveal,document.documentElement.dataset.theme].join('/');
    if(layout===tickLayout)return;
    tickLayout=layout;
    for(const tick of speedChart.querySelectorAll('.upper,.mid,.zero-speed,.start-time,.end-time')){
      let crowded=false;
      if(reveal){
        const timeTick=tick.matches('.start-time,.end-time');
        const a=tick.getBBox(),b=guides.querySelector(timeTick?'.min-time':'.min-speed').getBBox();
        crowded=timeTick ? a.x<b.x+b.width+3 && b.x<a.x+a.width+3
                         : a.y<b.y+b.height+2 && b.y<a.y+a.height+2;
      }
      tick.style.visibility=crowded?'hidden':'visible';
    }
  }
  function updateFlightPanels(p,t,vy){

  const stage = !launched ? ["Ready to launch","準備發射"] : !p.T ? ['No flight','沒有飛行階段'] : !t ? ['Launch','發射一刻'] : t>=p.T ? ['At impact','觸地一刻'] : Math.abs(vy)<1e-8 ? ['Highest point','最高點'] : vy>0 ? ['Rising','上升中'] : ['Falling','下降中'];
  flightPhase.textContent=labLanguage.pick(...stage);
  if(!chartsVisible && (state.playing || (impactFrame || phoneDevice) && t===p.T))return;
  drawSpeedChart(p,t);
  const limit=Math.max(5,5*Math.ceil(Math.max(p.vx,Math.abs(p.vy0),Math.abs(p.vy0-gravity*p.T))/5));
  const x=49+278*(p.T?t/p.T:0);
  const level=value=>56-40*value/limit;
  flightCharts.forEach((panel,index)=>{
    const start=index?p.vy0:p.vx;
    const value=index && Math.abs(vy) < 1e-9 ? 0 : index ? vy : p.vx;
    const y=level(value);
    panel.querySelector('output').textContent=value.toFixed(2)+' m/s';
    panel.querySelector('.upper').textContent=limit;
    panel.querySelector('.lower').textContent=-limit;
    panel.querySelector('.end-time').textContent=p.T.toFixed(2);
    panel.querySelector('.trace').setAttribute('d',`M49 ${level(start)} L${x} ${y}`);
    panel.querySelector('circle').setAttribute('cx',x);
    panel.querySelector('circle').setAttribute('cy',y);
    if(index===1){
      const zeroTime=p.vy0/gravity;
      const mark=panel.querySelector('.vertical-zero');
      const reached=launched && zeroTime>=0 && zeroTime<=p.T && t>=zeroTime;
      mark.setAttribute('display',reached?'inline':'none');
      if(reached){
        const zx=49+278*(p.T?zeroTime/p.T:0);
        mark.querySelector('circle').setAttribute('cx',zx);
        mark.querySelector('circle').setAttribute('cy',level(0));
        const label=mark.querySelector('text');
        label.setAttribute('x',zx);
        label.setAttribute('text-anchor',zx<95?'start':zx>280?'end':'middle');
        label.textContent='0 m/s · '+zeroTime.toFixed(2)+' s';
      }
    }
  });
}
  let lastReadingPaint=-Infinity;
  function updateDraft(){
      valTheta.textContent = `${draft.theta > 0 ? "+" : ""}${draft.theta}°`;
      if(displayedPresetSpeed!==draft.v0){
        for(const preset of speedPresets)preset.setAttribute('aria-pressed',String(Number(preset.value)===draft.v0));
        displayedPresetSpeed=draft.v0;
      }
      sceneTheta.value=draft.theta+'°';
      sceneV0.value=draft.v0+' m/s';
      sceneY0.value=draft.y0+' m';
      valV0.textContent = `${draft.v0} m/s`;
      valY0.textContent = draft.y0;
  }
  function updateUI(tick=false){
    const p=flight();
    if(state.t===0){
      updateDraft();
      outH.textContent = `${p.H.toFixed(2)} m`;
      outR.textContent = `${p.R.toFixed(2)} m`;
      outT.textContent = `${p.T.toFixed(2)} s`;
      hrFormulaBox.textContent = state.theta > 0
        ? "H = y₀ + (v₀ sin θ)² / (2g)"
        : "H = y₀";
    }
    const ratio = p.T > 0 ? Math.min(1, state.t / p.T) : 0;

    sliderTime.disabled = !observedTime;
    byId('jumpPeak').disabled = !launched || observedTime < p.tPeak;
    sliderTime.value = ratio;
    const curT = p.T > 0 ? Math.min(state.t, p.T) : 0;
    const cur = posAtTime(curT, p);

    updateFlightPanels(p,curT,cur.vy);

    timeLabel.textContent = `${curT.toFixed(2)} / ${p.T.toFixed(2)} s`;
    timeReading.value = curT.toFixed(2) + " s";
    xReading.value = cur.x.toFixed(1) + " m";
    yReading.value = cur.y.toFixed(1) + " m";

    if(tick===true && advanceOverlay)advanceOverlay();
    else drawTrajectory();
    if (angleAnalysis.open && (!state.playing || state.t===0)) {
      if (state.chart === "r") drawAngleChart(rCanvas, "R");
      else drawAngleChart(hCanvas, "H");
    }
  }

  // ====== 動畫迴圈 (確保從 t = 0 穩定起飛，絕不中途跳動) ======
  function stopAnimationLoop() {
    audio.stop();
    cancelAnimationFrame(animFrameId);
    animFrameId=null;
    lastTimestamp = null;
  }

  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && state.playing){
      state.playing=false;
      stopAnimationLoop();
      updatePlayButtons();
      updateUI();
    }
  });
  function animate(ts) {
    if (!state.playing) {
      stopAnimationLoop();
      return;
    }

    // The clock starts once the still frame has been prepared.
    if(lastTimestamp===null)lastTimestamp=ts;

    const rawDt = (ts - lastTimestamp) / 1000;
    if(!phoneDevice)renderExhibit?.observeFrame(rawDt*1000);
    lastTimestamp = ts;

    // Keep foreground playback on the simulation clock, even after a delayed frame.
    const dt = Math.max(0,rawDt) * state.speedFactor;

    const p = flight();
    state.t += dt;
    if(state.t<p.T && soundSwitch.checked && audio.track)audio.track(state.speedFactor);
    observedTime = Math.max(observedTime,Math.min(state.t,p.T));

    if (state.t >= p.T) {
      state.t = p.T;
      beginImpact();

      state.playing = false;
      stopAnimationLoop();
      if(soundSwitch.checked)audio.land();
      updatePlayButtons();
      updateUI();
      return;
    }

    // Draw motion at display cadence. Batch readouts, SVG and timeline updates.
    if(ts-lastReadingPaint>=(phoneDevice?125:80)){
      lastReadingPaint=ts;
      updateUI(true);
    }else if(advanceOverlay)advanceOverlay();
    else drawTrajectory();
    if(state.playing)animFrameId=requestAnimationFrame(animate);
  }

  // Phones never construct HTML media elements or open audio files.
  const soundSwitch=byId('launchSound');
  const AudioEngine=window.AudioContext || window.webkitAudioContext;
  if(phoneDevice && !AudioEngine)soundSwitch.closest('.launch-sound').remove();
  const soundKey=phoneDevice?'projectile.phone.cues':'projectile-launch-sound';
  soundSwitch.checked=!phoneDevice;
  try{
    const saved=localStorage.getItem(soundKey);
    if(saved!==null)soundSwitch.checked=saved==='on';
  }catch{}
  if(phoneDevice && !AudioEngine)soundSwitch.checked=false;
  const audio=phoneDevice?phoneCues():desktopSound();
  soundSwitch.addEventListener('change',()=>{
    if(soundSwitch.checked)audio.start(false,flight().T);
    else audio.mute();
    try{localStorage.setItem(soundKey,soundSwitch.checked?'on':'off');}catch{}
  });

  function phoneCues(){
    let context,output;
    function enable(){
      try{
        if(!context){
          context=new AudioEngine({latencyHint:'interactive'});
          output=context.createGain();
          output.connect(context.destination);
        }
        output.gain.value=1;
        if(context.state!=='running')context.resume().catch(()=>{soundSwitch.checked=false;});
        return true;
      }catch{soundSwitch.checked=false;return false;}
    }
    function cue(from,to){
      const tone=context.createOscillator(),gain=context.createGain(),t=context.currentTime;
      tone.frequency.setValueAtTime(from,t);
      tone.frequency.exponentialRampToValueAtTime(to,t+.068);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.14,t+.003);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.084);
      tone.connect(gain).connect(output);
      tone.start(t);tone.stop(t+.09);
    }
    return {
      start(firing){if(enable() && firing)cue(400,760);},
      land(){if(context?.state==='running')cue(300,105);},
      stop(){},
      mute(){if(output)output.gain.value=0;}
    };
  }

  function desktopSound(){
    const launchSound=new Audio('assets/projectile-v2/harbour-launch.mp3');
    launchSound.preload='auto';
    launchSound.volume=.48;
    const airSound=new Audio('assets/projectile-v2/air-descent.wav');
    const impactSound=new Audio('assets/projectile-v2/quay-impact.mp3?v=attack61');
    airSound.loop=false;airSound.preservesPitch=true;airSound.preload='auto';
    impactSound.preload='auto';impactSound.volume=.38;
    const whistleLength=3; // Seconds in the one-shot descent recording.
    let whistleStarted=false,shotDuration=0;
    airSound.volume=.20;
    function syncWhistle(clockRate){
      const offset=whistleLength-(shotDuration-state.t);
      if(!soundSwitch.checked || offset<0 || offset>=whistleLength)return;
      if(!whistleStarted){
        whistleStarted=true;
        airSound.currentTime=offset;
        airSound.playbackRate=Math.max(.1,Math.min(2,clockRate));
        airSound.play().catch(()=>{});
      }else{
        // Follow the simulation clock without seeking or retriggering the recording.
        const correction=(offset-airSound.currentTime)*.65;
        airSound.playbackRate=Math.max(.1,Math.min(2,clockRate+correction));
      }
    }
    function stop(){airSound.pause();whistleStarted=false;}
    return {
      stop,track:syncWhistle,
      start(firing,duration){
        if(firing)impactSound.pause();
        shotDuration=duration;
        if(state.playing)syncWhistle(state.speedFactor);
        if(firing){launchSound.currentTime=0;launchSound.play().catch(()=>{});}
      },
      land(){impactSound.currentTime=0;impactSound.play().catch(()=>{});},
      mute(){stop();launchSound.pause();impactSound.pause();}
    };
  }
  function togglePauseResume() {
    const firing=needsLaunch() || (!state.playing && state.t >= flight().T);
    if (firing) {
      view.launchFrame=launched && renderExhibit?.cameraFrame ? renderExhibit.cameraFrame() : null;
      resetView();

      clearImpact();
      stopAnimationLoop();
      Object.assign(state,draft);
      state.minTheta = state.y0 > 0 ? -90 : 0;
      state.t = 0;
      observedTime = 0;
      launched = true;
      state.playing = false;
    }
    const p = flight();
    if (p.T <= 0) return;

    if (state.playing) {
      state.playing = false;
      stopAnimationLoop();
    } else {
      if (state.t >= p.T - 1e-6) state.t = 0;
      stopAnimationLoop();
      state.playing = true;
      if(soundSwitch.checked)audio.start(firing,p.T);
      animFrameId = requestAnimationFrame(animate);
    }
    updatePlayButtons();
    updateUI();
    if(state.playing && phoneDevice){
      lastTimestamp=performance.now();
      lastReadingPaint=lastTimestamp;
    }
  }

  function syncAngleRange() {
    const minAngle = draft.y0 > 0 ? -90 : 0;
    sliderTheta.min = minAngle;
    draft.theta = Math.max(draft.theta, minAngle);
    sliderTheta.value = draft.theta;
    for (const tick of document.querySelectorAll('[data-slider="sliderTheta"] button')) {
      const angle = Number(tick.value);
      tick.hidden = angle < minAngle;
      tick.disabled = tick.hidden;
      tick.style.left = (100 * (angle - minAngle) / (state.maxTheta - minAngle)) + "%";
    }
  }

  for(const [key,slider] of Object.entries({theta:sliderTheta,v0:sliderV0,y0:sliderY0})){
    slider.addEventListener('input',()=>{
      draft[key]=slider.valueAsNumber;
      if(key==='y0')syncAngleRange();
      updatePlayButtons();
      updateDraft();
      drawTrajectory();
    });
  }

  sliderTime.addEventListener("input", (e) => {
    state.playing = false;
    stopAnimationLoop();
    const p = flight();
    state.t = Math.min(observedTime, parseFloat(e.target.value) * p.T);
    updatePlayButtons();
    updateUI();
  });

  for (const scale of document.querySelectorAll(".scale-ticks")) {
    const slider = byId(scale.dataset.slider);
    scale.addEventListener("click", event => {
      const tick = event.target.closest("button");
      if (!tick) return;
      changeSetting(slider,tick.value);
    });
  }
  btnLaunch.addEventListener("click", togglePauseResume);

  btnSlow.addEventListener("click", () => {
    state.speedFactor = state.speedFactor === 1.0 ? 0.5 : 1.0;
    btnSlow.textContent = state.speedFactor === 1.0 ? "1×" : "½×";
  });

  chkCompare.addEventListener("change", (e) => { state.showCompare = e.target.checked; updateUI(); });

  let zoomFrame=0;
  function zoomView(factor){
    const next=Math.min(6,Math.max(.35,view.zoom*factor));
    if(next===view.zoom)return;
    view.active=true;
    view.zoom=next;
    if(!zoomFrame)zoomFrame=requestAnimationFrame(()=>{
      zoomFrame=0;
      drawTrajectory();
    });
  }
  function pinchDistance(){
    const [a,b]=fingers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  trajCanvas.addEventListener("wheel",event=>{
    if(!canOrbit)return;
    event.preventDefault();
    // Precision trackpads deliver a stream of fractional wheel deltas.
    const unit=event.deltaMode===1?16:event.deltaMode===2?trajCanvas.clientHeight:1;
    const pixels=event.deltaY*unit;
    const gain=event.ctrlKey?.004:.0013;
    const change=Math.max(-.10,Math.min(.10,-pixels*gain));
    zoomView(Math.exp(change));
  },{passive:false});
  function adjustFromPointer(drag,event){
      const {key,coords,start,value}=drag,pt=coords(event.clientX,event.clientY);
      if(pt){
        if(key==='v0'){
          const angle=draft.theta*Math.PI/180;
          const along=(pt.horizontal-start.horizontal)*Math.cos(angle)+(pt.height-start.height)*Math.sin(angle);
          changeSetting(sliderV0,Math.round(value+along/.16));
          return;
        }
        const delta=key==='y0'?pt.height-start.height:((pt.angle-start.angle+540)%360)-180;
        changeSetting(key==='y0'?sliderY0:sliderTheta,Math.round(value+delta));
      }
  }
  function settingText(key){
    if(key==='theta')return 'θ = '+draft.theta+'°';
    return key==='v0'?'v₀ = '+draft.v0+' m/s':'y₀ = '+draft.y0+' m';
  }
  function updateStationValue(){
    const key=stationDrag?.key ?? stationHover;
    stationValue.textContent=key?settingText(key):'';
    if(key)stationValue.style.color=renderExhibit.cueColors[key];
  }
  stationSurface.addEventListener('pointerdown',event=>{
    if((launched && !canOrbit) || !event.isPrimary || event.button!==0)return;
    const key=editTarget(event,true);
    if(!key)return;
    const coords=renderExhibit.dragCoordinates(true),start=coords(event.clientX,event.clientY);
    if(!start)return;
    stationDrag={id:event.pointerId,key,coords,start,value:draft[key]};
    renderExhibit.stationPointer.value=event.pointerId;
    stationSurface.setPointerCapture(event.pointerId);
    event.preventDefault();updateStationValue();paintCues();
  });
  stationSurface.addEventListener('pointermove',event=>{
    if(stationDrag?.id===event.pointerId){adjustFromPointer(stationDrag,event);updateStationValue();return;}
    if((launched && !canOrbit) || event.pointerType==='touch')return;
    const hit=editTarget(event,true);
    if(hit!==stationHover){stationHover=hit;updateStationValue();paintCues();}
    stationSurface.style.cursor=hit==='y0'?'ns-resize':hit?'grab':'';
  });
  stationSurface.addEventListener('lostpointercapture',()=>{
    stationDrag=stationHover=null;renderExhibit.stationPointer.value=-1;updateStationValue();paintCues();
  });
  stationSurface.addEventListener('pointerleave',()=>{
    if(stationHover){stationHover=null;updateStationValue();paintCues();}
  });
  const stationToggle=byId('toggleRigInset');
  stationToggle.hidden=phoneDevice || !renderExhibit;
  stationToggle.addEventListener('click',()=>{
    renderExhibit.stationOpen=byId('rigInset').hidden;
    if(phoneView.matches && renderExhibit.stationOpen){ballInset.hidden=true;insetToggle.setAttribute('aria-pressed','false')}
    stationHover=null;drawTrajectory();
  });
  stationLaunch.addEventListener('click',()=>btnLaunch.click());
  let graphPress;
  trajCanvas.addEventListener("pointerdown", event => {
    hideProbe();
    if(handle && event.isPrimary && event.button===0){
      const rect=trajCanvas.getBoundingClientRect();
      const x=event.clientX-rect.left,y=event.clientY-rect.top;
      const height=Math.hypot(x-handle.x+25,y-handle.y)<21;
      if(height || Math.hypot(x-handle.tip.x,y-handle.tip.y)<24){
        sideDrag={id:event.pointerId,rect,height,origin:handle,startY:y,y0:draft.y0};
        trajCanvas.setPointerCapture(event.pointerId);
        event.preventDefault();
        return;
      }
    }
    if(event.button===0 && event.isPrimary && renderExhibit && !state.playing){
      const key=editTarget(event);
      if(key){
        const coords=renderExhibit.dragCoordinates(),start=coords(event.clientX,event.clientY);
        if(start){
          modelDrag={id:event.pointerId,key,coords,start,value:draft[key]};
          hoverCue=null;
          paintCues();
          placeRigHints(trajCanvas.clientWidth,trajCanvas.clientHeight);
          trajCanvas.setPointerCapture(event.pointerId);event.preventDefault();return;
        }
      }
    }
    if(canOrbit && event.button===0){
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      trajCanvas.setPointerCapture(event.pointerId);
      return;
    }
    if (!event.isPrimary || event.button !== 0) return;
    graphPress = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    trajCanvas.setPointerCapture(event.pointerId);
    if (state.playing) {
      state.playing = false;
      stopAnimationLoop();
      updatePlayButtons();
      updateUI();
    } else if(launched)inspectFlight(event,true);
  });
  trajCanvas.addEventListener("pointermove", event => {
    if(sideDrag?.id===event.pointerId){
      const {rect,origin,height,y0,startY}=sideDrag;
      const x=event.clientX-rect.left,y=event.clientY-rect.top;
      if(height){
        changeSetting(sliderY0,Math.round(y0+(startY-y)/origin.scale));
      }else{
        const dx=Math.max(0,x-origin.x),dy=origin.y-y;
        sliderTheta.value=Math.round(Math.atan2(dy,dx)*180/Math.PI);
        draft.theta=Number(sliderTheta.value);
        changeSetting(sliderV0,Math.round((Math.hypot(dx,dy)-34)/1.3));
      }
      return;
    }
    if(modelDrag && event.pointerId===modelDrag.id){
      adjustFromPointer(modelDrag,event);
      return;
    }
    if(!event.buttons && event.pointerType!=="touch" && renderExhibit && !state.playing){
      const hit=editTarget(event);
      setHoverCue(hit);
      if(hit)hideProbe();
      trajCanvas.style.cursor=hit==='y0'?'ns-resize':hit?'grab':'';
    }
    const previous=fingers.get(event.pointerId);
    if(previous){
      const distance=fingers.size===2?pinchDistance():0;
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(distance>0){const next=pinchDistance();if(next>0)zoomView((next/distance)**.68);return;}
      if(fingers.size===1){
        view.active=true;
        const turnLimit=Math.PI;
        const deltaX=event.clientX-previous.x;
        const deltaY=event.clientY-previous.y;
        if(!deltaX && !deltaY)return;
        const tiltPerPixel=Math.PI/(2*trajCanvas.clientHeight);
        view.pitch=Math.max(-Math.PI/5,Math.min(Math.PI/18,view.pitch-deltaY*tiltPerPixel));
        const radiansPerPixel=Math.PI/(3*trajCanvas.clientWidth);
        view.yaw=Math.max(-turnLimit,Math.min(turnLimit,view.yaw-deltaX*radiansPerPixel));
        drawTrajectory();
      }
      return;
    }
    if(!hoverCue && !event.buttons && event.pointerType!=="touch" && trajectoryView && launched && !state.playing && state.t>=trajectoryView.p.T && trajectoryView.p.T>0){
      inspectFlight(event);return;
    }
    if (graphPress?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - graphPress.x, event.clientY - graphPress.y) >= 3) graphPress.dragging = true;
    if (graphPress.dragging && launched) inspectFlight(event,true);
  });
  trajCanvas.addEventListener("lostpointercapture", event => { sideDrag=null;fingers.delete(event.pointerId);if(modelDrag?.id===event.pointerId){modelDrag=null;paintCues();}angleValue.hidden=true;graphPress=null; });

  function setHoverCue(key){
    if(hoverCue===key)return;
    hoverCue=key;
    paintCues();
    placeRigHints(trajCanvas.clientWidth,trajCanvas.clientHeight);
  }
  trajCanvas.addEventListener("pointerleave",()=>{hideProbe();setHoverCue(null);trajCanvas.style.cursor='';});
  window.addEventListener('blur',()=>setHoverCue(null));

  for(const canvas of [hCanvas,rCanvas]){
    function scrub(event){
      if(!canvas.hasPointerCapture(event.pointerId))return;
      const rect=canvas.getBoundingClientRect();
      const fraction=clamp((event.clientX-rect.left-52)/(rect.width-72),0,1);
      const min=Number(sliderTheta.min);
      const theta=Math.round(min+fraction*(state.maxTheta-min));
      if(theta!==draft.theta)changeSetting(sliderTheta,theta);
    }
    canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);scrub(e);});
    canvas.addEventListener('pointermove',scrub);
  }

  const chartButtons=angleAnalysis.querySelectorAll("button[data-chart]");
  function selectChart(chart) {
    state.chart = chart;
    for (const panel of angleAnalysis.querySelectorAll("[data-plot]")) panel.hidden = panel.dataset.plot !== chart;
    for (const button of chartButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.chart === chart));
    }
    updateUI();
  }
  for (const button of chartButtons) {
    button.addEventListener("click", () => selectChart(button.dataset.chart));
  }
  angleAnalysis.addEventListener('toggle',updateUI);
  syncAngleRange();
  selectChart(state.chart);
  const ro = new ResizeObserver(() => updateUI());
  for(const canvas of [trajCanvas,hCanvas,rCanvas])ro.observe(canvas.parentElement);

  updatePlayButtons();
  updateUI();

  chooseView(preference);
