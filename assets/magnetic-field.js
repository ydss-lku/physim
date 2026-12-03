(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const pick = (en, zh) => window.labLanguage.pick(en, zh);
  const map = byId('fieldMap');
  const canvas = byId('spaceMap');
  let space;
  const settings = {
    bar: {sign:1, x:0, y:86},
    wire:{sign:1, x:100, y:0, on:true},
    loop:{sign:1, x:0, y:0, on:true}
  };
  let mode = 'bar';
  const current = () => settings[mode];
  const radius = 76;
  const pole = 73;
  // Midpoint quadrature for a single circular loop in the yz plane.
  // +x is right, +y is up, +z points towards the viewer.
  const cosines = Array.from({length:96}, (_,i) => Math.cos((i+.5)*2*Math.PI/96));
  function field(source, x, y) {
    if (source === 'wire') return [-y,x]; // Direction of z-hat cross r.
    if (source === 'bar') {
      const n = Math.max(1,Math.hypot(x+pole,y))**3;
      const s = Math.max(1,Math.hypot(x-pole,y))**3;
      return [(x+pole)/n-(x-pole)/s, y/n-y/s];
    }
    let bx=0, by=0;
    for (const c of cosines) {
      const dist2 = x*x+y*y+radius*radius-2*radius*y*c;
      const weight = 1/Math.max(.001,dist2*Math.sqrt(dist2));
      bx += radius*(radius-y*c)*weight;
      by += radius*x*c*weight;
    }
    return [bx,by];
  }
  function unit(source,x,y) {
    const [dx,dy]=field(source,x,y);
    const length=Math.hypot(dx,dy) || 1;
    return [dx/length,dy/length];
  }
  // Trace from the symmetry plane to the pole, return crossing or viewport edge.
  function halfLine(source,seed) {
    const points=[[0,seed]];
    let x=0, y=seed;
    for (let i=0;i<650;i++) {
      const [ux,uy]=unit(source,x,y);
      const [dx,dy]=unit(source,x+ux,y+uy);
      const nextX=x+2*dx, nextY=y+2*dy;
      if (nextX<0 && i>1) {
        points.push([0,y+(nextY-y)*x/(x-nextX)]);
        break;
      }
      x=nextX; y=nextY; points.push([x,y]);
      if (Math.abs(x)>330 || Math.abs(y)>212 || (source==='bar' && Math.hypot(x-pole,y)<5)) break;
    }
    return points;
  }
  const traces = new Map();
  function trace(source,seed) {
    const key=source+':'+seed;
    if (!traces.has(key)) traces.set(key,halfLine(source,seed));
    return traces.get(key);
  }
  function arrow(x,y,dx,dy) {
    const angle=Math.atan2(dy,dx)*180/Math.PI;
    return `<path d="M6 0 -5 4 -3 0 -5 -4Z" fill="currentColor" transform="translate(${x} ${y}) rotate(${angle})"/>`;
  }
  // These lines leave the outward-facing pole surface. Their return paths pass
  // beyond the top or bottom of this finite view.
  function outerBarLines(sign) {
    let drawing='';
    for (const angle of [20,43,64]) {
      const radians=angle*Math.PI/180;
      let x=-pole-5*Math.cos(radians), y=5*Math.sin(radians);
      const points=[[x,y]];
      while (x>-323 && y<205 && x<0 && points.length<500) {
        const [ux,uy]=unit('bar',x,y);
        const [dx,dy]=unit('bar',x+ux,y+uy);
        x+=2*dx; y+=2*dy; points.push([x,y]);
      }
      for (const horizontal of [-1,1]) for (const vertical of [-1,1]) {
        const d=points.map(([px,py])=>(horizontal*px).toFixed(1)+' '+(vertical*py).toFixed(1)).join(' L');
        drawing+=`<path d="M${d}" fill="none" stroke="currentColor" stroke-width="1.65"/>`;
        const [ax,ay]=points[Math.floor(points.length*.55)];
        const [dx,dy]=unit('bar',horizontal*ax,vertical*ay);
        drawing+=arrow(horizontal*ax,vertical*ay,sign*dx,sign*dy);
      }
    }
    return drawing;
  }
  function drawLines() {
    const {sign,on}=current();
    let drawing='';
    if (mode==='wire') {
      for (const [i,r] of [27,46,70,99,134,175,223,281].entries()) {
        drawing+=`<circle r="${r}" stroke="currentColor" stroke-width="1.6" fill="none"/>`;
        for (const a of [.45+i*.13, Math.PI+.45+i*.13]) {
          drawing+=arrow(r*Math.cos(a),r*Math.sin(a),-sign*Math.sin(a),sign*Math.cos(a));
        }
      }
    } else {
      if (mode==='bar') drawing+=outerBarLines(sign);
      const seeds = mode==='bar' ? [34,54,81,120,172] : [22,40,54,65];
      for (const seed of seeds) {
        const half=trace(mode,seed);
        for (const side of [-1,1]) {
          const pathPoints=half.slice(1).reverse().map(([x,y])=>[-x,y*side])
            .concat(half.map(([x,y])=>[x,y*side]));
          const path=pathPoints.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join(' L');
          drawing+=`<path d="M${path}" fill="none" stroke="currentColor" stroke-width="1.65"/>`;
          // Place arrows on the visible mid-plane and either branch.
          const visible=half.filter(([x,y])=>x<285 && Math.abs(y)<183);
          const [ax,ay]=visible[Math.floor(visible.length*.48)];
          for (const h of [-1,1]) {
            const [dx,dy]=unit(mode,h*ax,side*ay);
            drawing+=arrow(h*ax,side*ay,sign*dx,sign*dy);
          }
        }
      }
      drawing+='<path d="M-320 0H320" fill="none" stroke="currentColor" stroke-width="1.65"/>';
      for (const x of [-195,130,245]) drawing+=arrow(x,0,sign*field(mode,x,0)[0],0);
    }
    byId('lines').innerHTML=on===false ? '' : drawing;
    byId('lines').style.display=byId('showLines').checked?'':'none';
  }
  function conductor(y,out,on) {
    const mark = out ? '<circle r="3.4" fill="#413021"/>' :
      '<path d="M-4 -4L4 4 M-4 4L4 -4" stroke="#413021" stroke-width="2.7"/>';
    return `<g transform="translate(0 ${y})"><circle r="11" fill="#e4b180" stroke="#845737" stroke-width="2"/>${on?mark:''}</g>`;
  }
  function drawSource() {
    const {sign,on}=current();
    const normal=sign===1;
    if (mode==='bar') {
      const block=(x,n)=>`<rect x="${x}" y="-17" width="82" height="34" fill="url(#${n?'north':'south'})"/><text x="${x+41}" y="7" text-anchor="middle" fill="white" font-family="system-ui" font-size="21" font-weight="700">${n?'N':'S'}</text>`;
      byId('apparatus').innerHTML=block(-82,normal)+block(0,!normal);
    } else {
      byId('apparatus').innerHTML=mode==='wire'?conductor(0,normal,on):
        '<path d="M0 -76V76" stroke="#b99273" stroke-width="1" stroke-dasharray="4 6"/>'+
        conductor(-radius,normal,on)+conductor(radius,!normal,on);
    }
    byId('endView').hidden=mode!=='loop';
    byId('loopArrow').setAttribute('d',normal?'M59 12l11 -5v10Z':'M89 12l-11 -5v10Z');
    byId('loopArrow').style.display=on?'':'none';
    byId('faceField').textContent=on ? (normal?'⊙':'⊗') : '—';
  }
  const directions=[
    ['Right','向右'],['Up and right','右上方'],['Up','向上'],['Up and left','左上方'],
    ['Left','向左'],['Down and left','左下方'],['Down','向下'],['Down and right','右下方']
  ];
  function drawCompass() {
    const {x,y,sign,on}=current();
    const inside = mode==='bar' ? Math.abs(x)<83 && Math.abs(y)<18 :
      mode==='wire' ? Math.hypot(x,y)<12 : Math.hypot(x,Math.abs(y)-radius)<12;
    const [dx,dy]=field(mode,x,y);
    const angle=Math.atan2(sign*dy,sign*dx)*180/Math.PI;
    byId('probe').setAttribute('transform',`translate(${x} ${-y})`);
    byId('needle').setAttribute('transform',`rotate(${-angle})`);
    byId('needle').style.display=inside || on===false ? 'none' : '';
    const direction=inside ? pick('On the source','位於裝置上') : on===false ?
      pick('No field','沒有磁場') : pick(...directions[(Math.round(angle/45)+8)%8]);
    if (byId('direction').textContent!==direction) byId('direction').textContent=direction;
    if (!canvas.hidden) space.update(mode,current(),byId('showLines').checked,angle*Math.PI/180,inside);
  }
  function captions() {
    const {sign,on}=current(), normal=sign===1;
    const views={bar:['Field around the magnet','磁鐵周圍的磁場'],wire:['Wire viewed end-on','沿直導線觀察'],loop:['Loop viewed edge-on','從側面觀察線圈']};
    byId('viewName').textContent=pick(...views[mode]);
    byId('setup').textContent=mode==='bar'?pick('Magnet poles','磁極'):pick('Conventional current','傳統電流方向');
    if (mode==='bar') {
      byId('sourceState').textContent=normal?pick('North on the left','北極在左方'):pick('North on the right','北極在右方');
    } else if (!on) {
      byId('sourceState').textContent=pick('Current is off.','電流已關閉。');
    } else if (mode==='wire') {
      byId('sourceState').textContent=normal?pick('⊙ Out of the page','⊙ 指出紙面'):pick('⊗ Into the page','⊗ 指入紙面');
    } else {
      byId('sourceState').textContent=normal?pick('Top ⊙ out of the page. Bottom ⊗ into the page.','上方 ⊙ 指出紙面，下方 ⊗ 指入紙面。'):pick('Top ⊗ into the page. Bottom ⊙ out of the page.','上方 ⊗ 指入紙面，下方 ⊙ 指出紙面。');
    }
    byId('reverse').textContent=mode==='bar'?pick('Flip magnet','對調磁極'):pick('Reverse current','反轉電流');
    byId('reverse').disabled=on===false;
    byId('power').hidden=mode==='bar';
    byId('power').textContent=on?pick('Switch off current','關閉電流'):pick('Switch on current','接通電流');
    byId('endCaption').textContent=pick('Loop seen from the right. The centre symbol shows the field.','從右方正視線圈，中央符號顯示磁場方向。');
    byId('compassTitle').textContent=pick('Compass north tip','指南針北極');
    byId('hint').textContent=pick('The red tip points along the field. Tap the map, drag the compass or use the arrow keys.','紅色針端指向磁場方向。可點按磁場圖、拖動指南針或使用方向鍵移動。');
    byId('lineLabel').textContent=pick('Show field lines','顯示磁場線');
    if (!canvas.hidden) {
      byId('viewName').textContent=pick('Drag to rotate','拖動旋轉');
      byId('align').textContent=pick('Align to 2D','對齊 2D');
      byId('homeView').textContent=pick('Reset view','重設視角');
      byId('in').setAttribute('aria-label',pick('Zoom in','放大'));
      byId('out').setAttribute('aria-label',pick('Zoom out','縮小'));
      byId('compassTitle').textContent=pick('Compass in the 2D view','指南針在 2D 圖中的方向');
      byId('hint').textContent=pick('Move the compass in 2D. In 3D, drag to rotate and pinch or scroll to zoom.','在 2D 圖移動指南針。在 3D 圖拖動旋轉，以雙指或滾輪縮放。');
      if (mode==='bar') {
        byId('sourceState').textContent=pick('Red is north. Blue is south.','紅色為北極，藍色為南極。');
      } else if (on) {
        byId('sourceState').textContent=pick('The orange arrows show the current.','橙色箭嘴表示電流方向。');
      }
      byId('endCaption').textContent=pick('View from the right of the 2D diagram. The symbol shows the central field.','從 2D 圖的右方觀察線圈，符號顯示中心磁場方向。');
    }
    drawCompass();
  }
  function render() {
    for(const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
    drawLines(); drawSource(); captions();
  }
  function theme() {
    for (const el of document.querySelectorAll('[data-cut]')) {
      if(document.documentElement.dataset.theme==='tech') el.setAttribute('data-augmented-ui',el.dataset.cut);
      else el.removeAttribute('data-augmented-ui');
    }
    if (!canvas.hidden) drawCompass();
  }
  function setView(spatial) {
    if (spatial && !space) {
      try {
        space=createMagneticView(canvas,trace,radius);
      } catch (error) {
        console.error(error);
        byId('hint').textContent=pick('3D needs WebGL. Enable hardware acceleration and reload.','3D 視圖需要 WebGL，請啟用硬件加速後重新載入。');
        return;
      }
    }
    map.toggleAttribute('hidden',spatial);
    canvas.hidden=!spatial;
    byId('cameraTools').hidden=!spatial;
    byId('flat').setAttribute('aria-pressed',String(!spatial));
    byId('spatial').setAttribute('aria-pressed',String(spatial));
    captions();
  }
  byId('flat').onclick=()=>setView(false);
  byId('spatial').onclick=()=>setView(true);
  byId('align').onclick=()=>space.reset(true);
  byId('homeView').onclick=()=>space.reset(false);
  byId('out').onclick=()=>space.zoom(1/1.2);
  byId('in').onclick=()=>space.zoom(1.2);
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.dataset.cut='tr-clip bl-clip border';
    button.onclick=()=>{mode=button.dataset.mode; render()};
  }
  byId('reverse').onclick=()=>{current().sign*=-1;render()};
  byId('power').onclick=()=>{current().on=!current().on;render()};
  byId('showLines').onchange=()=>{
    byId('lines').style.display=byId('showLines').checked?'':'none';
    drawCompass();
  };
  function move(x,y) {
    current().x=Math.max(-301,Math.min(301,x));
    current().y=Math.max(-183,Math.min(183,y));
    drawCompass();
  }
  function place(event) {
    const pt=new DOMPoint(event.clientX,event.clientY).matrixTransform(map.getScreenCTM().inverse());
    move(pt.x,-pt.y);
  }
  map.onpointerdown=event=>{
    if (!event.isPrimary || event.button!==0) return;
    map.focus({preventScroll:true});map.setPointerCapture(event.pointerId);place(event);
  };
  map.onpointermove=event=>{if(map.hasPointerCapture(event.pointerId)) place(event)};
  map.onkeydown=event=>{
    const deltas={ArrowRight:[1,0],ArrowUp:[0,1],ArrowLeft:[-1,0],ArrowDown:[0,-1]};
    const delta=deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    move(current().x+delta[0]*8,current().y+delta[1]*8);
  };
  window.addEventListener('lab-theme-change',theme);
  window.addEventListener('lab-language-change',captions);
  theme();render();
})();
