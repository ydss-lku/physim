(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const tray = byId('tray'), graph = byId('graph'), theory = byId('theory');
  const pick = (en, zh) => document.documentElement.lang === 'zh-HK' ? zh : en;
  const night = () => document.documentElement.dataset.theme === 'tech';
  const initial = 1000;
  const faces = new Uint8Array(initial);
  let history, timer;
  const expected = n => initial * (5 / 6) ** n;
  const patterns = [[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  function surface(canvas) {
    const {width, height} = canvas.getBoundingClientRect();
    const scale = devicePixelRatio || 1;
    const w = Math.round(width * scale), h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,width,height);
    return {ctx,width,height};
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pending = null, frameTimer, step = 0;
  let sprites, spriteTheme;
  function makeSprite(face, tilt) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 32;
    const pen = tile.getContext('2d');
    pen.translate(16,16);
    pen.rotate(tilt);
    pen.fillStyle = face === 6 ? '#ff927f' : night() ? '#e6e2cd' : '#bcd1c7';
    pen.beginPath();
    pen.roundRect(-12,-12,24,24,3.4);
    pen.fill();
    pen.fillStyle = '#1e3938';
    for (const pip of patterns[face]) {
      pen.beginPath();
      pen.arc(6.5*((pip%3)-1),6.5*(Math.floor(pip/3)-1),2.2,0,2*Math.PI);
      pen.fill();
    }
    return tile;
  }
  function drawTray() {
    if (!sprites || spriteTheme !== night()) {
      spriteTheme = night();
      sprites = [0,.44,-.44].map(angle => patterns.map((_,face) => makeSprite(face,angle)));
    }
    const {ctx,width,height} = surface(tray);
    const cols = Math.max(1, Math.ceil(Math.sqrt(initial * width / height)));
    const rows = Math.ceil(initial / cols);
    const cell = Math.min(width / cols,height / rows);
    const size = cell * 1.08;
    for (let i = 0; i < initial; i++) {
      const face = faces[i];
      if (face === 6) continue;
      const x = (width - cols * cell)/2 + (i % cols)*cell;
      const y = Math.floor(i/cols)*cell;
      const rolling = pending && step < 4;
      const tilt = rolling ? 1 + ((i + step) % 2) : 0;
      const shown = rolling ? 1 + (pending[i] + step * 3 + i) % 5 : pending ? pending[i] : face;
      const offset = rolling ? (i % 3 - 1) * cell * .045 : 0;
      ctx.drawImage(sprites[tilt][shown],x - cell*.04,y - cell*.04 + offset,size,size);
    }
  }
  function drawGraph() {
    const {ctx,width,height} = surface(graph);
    const n = history.length-1;
    const limit = Math.max(10,Math.ceil(n/10)*10);
    const left=42, right=width-12, top=32, bottom=height-44;
    const x = r => left+(right-left)*r/limit;
    const y = count => bottom-(bottom-top)*count/initial;
    const ink = night() ? '#c4dce3' : '#34524b';
    const sample = night() ? '#84d9ec' : '#126778';
    const model = night() ? '#ffb08c' : '#a64727';
    ctx.font='12px system-ui';ctx.fillStyle=ink;
    ctx.fillText(pick('Dice remaining','剩餘骰子數目'),0,13);
    ctx.textAlign='right';
    ctx.fillStyle=sample;ctx.fillText(pick('● Observed','● 實測'),theory.checked ? right-80 : right,13);
    if(theory.checked){ctx.fillStyle=model;ctx.fillText(pick('– – Theory','– – 理論'),right,13);}
    ctx.fillStyle=ink;
    for(const count of [0,250,500,750,1000]) {
      ctx.strokeStyle = night() ? '#3b5057' : '#c2ccc8';
      ctx.beginPath();ctx.moveTo(left,y(count));ctx.lineTo(right,y(count));ctx.stroke();
      ctx.fillText(String(count),left-6,y(count)+4);
    }
    ctx.textAlign='center';
    for(let i=0;i<=5;i++) ctx.fillText(String(i*limit/5),x(i*limit/5),bottom+17);
    ctx.fillText(pick('Roll number','輪數'),(left+right)/2,height-3);
    if(theory.checked) {
      ctx.strokeStyle=model;ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.beginPath();
      for(let i=0;i<=200;i++){
        const r=limit*i/200;
        if(i===0)ctx.moveTo(x(r),y(expected(r)));else ctx.lineTo(x(r),y(expected(r)));
      }
      ctx.stroke();ctx.setLineDash([]);
    }
    ctx.fillStyle=sample;
    for(let r=0;r<=n;r++) {
      ctx.beginPath();ctx.arc(x(r),y(history[r]),3.2,0,2*Math.PI);ctx.fill();
    }
    ctx.lineWidth=1;
  }
  function updateRecords() {
    const body = byId('rollData');
    const panel = body.closest('.record-scroll');
    const follow = panel.scrollHeight - panel.clientHeight - panel.scrollTop < 3;
    panel.classList.toggle('with-theory', theory.checked);
    if (body.rows.length > history.length) body.replaceChildren();
    const added = body.rows.length < history.length;
    for (let n = body.rows.length; n < history.length; n++) {
      const row = body.insertRow();
      const removed = n ? history[n - 1] - history[n] : '—';
      for (const value of [n, removed, history[n].toLocaleString('en-US'), expected(n).toFixed(1)]) {
        row.insertCell().textContent = value;
      }
    }
    if (added && follow) panel.scrollTop = panel.scrollHeight;
  }
  function render() {
    for (const el of document.querySelectorAll('[data-en][data-zh]')) el.textContent=pick(el.dataset.en,el.dataset.zh);
    const n=history.length-1, count=history[n];
    byId('round').textContent=n;
    byId('remaining').textContent=count.toLocaleString('en-US');
    byId('removed').textContent=n ? history[n-1]-count : 0;
    updateControls();
    updateRecords();
    drawTray();drawGraph();
  }
  function updateControls() {
    const count = history.at(-1);
    byId('autoLabel').textContent=timer ? pick('Pause','暫停') : pick('Auto-roll','連續擲骰');
    byId('roll').disabled=Boolean(timer || pending)||count===0;
    byId('auto').disabled=count===0 || Boolean(pending && !timer);
    byId('explain').hidden=!theory.checked;
    byId('expected').textContent=pick('Expected this round','本輪理論值')+' ≈ '+expected(history.length - 1).toFixed(1);
  }
  function pause() {clearInterval(timer);timer=null;}
  function finishRoll() {
    clearTimeout(frameTimer);
    if (!pending) return;
    faces.set(pending);
    pending = null;
    const count = faces.reduce((total,face) => total + (face !== 6),0);
    history.push(count);
    if (!count) pause();
    render();
  }
  function animateRoll() {
    drawTray();
    if (step === 4) {
      frameTimer = setTimeout(finishRoll,170);
    } else {
      frameTimer = setTimeout(() => {
        step++;
        animateRoll();
      },65);
    }
  }
  function roll() {
    if (pending || !history.at(-1)) return;
    pending = faces.map(face => face === 6 ? 6 : 1 + Math.floor(Math.random()*6));
    step = 0;
    if (reduced.matches || document.hidden) return finishRoll();
    updateControls();
    animateRoll();
  }
  function reset() {
    pause();
    clearTimeout(frameTimer);
    pending = null;
    faces.fill(0);
    history = [initial];
    theory.checked = false;
    render();
  }
  function frame() {
    const shell=document.querySelector('.shell');
    if(night())shell.setAttribute('data-augmented-ui','tl-clip tr-clip br-clip bl-clip border');
    else shell.removeAttribute('data-augmented-ui');
  }
  byId('roll').onclick=roll;
  byId('auto').onclick=()=>{if(timer){pause();finishRoll();updateControls();}else{timer=setInterval(roll,850);roll();}};
  byId('reset').onclick=reset;
  theory.onchange=render;
  window.addEventListener('lab-theme-change',()=>{frame();render();});
  window.addEventListener('lab-language-change',render);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
      finishRoll();
      updateControls();
    }
  });
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',render);
  frame();reset();
  const resize=new ResizeObserver(()=>{drawTray();drawGraph();});
  resize.observe(tray);resize.observe(graph);
})();
