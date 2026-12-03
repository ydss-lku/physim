// Orthographic camera facing the original xy section. Only the rig rotates.
function createMagneticView(canvas, trace, radius) {
  const T = window.THREE;
  const point = (x,y,z) => new T.Vector3(x,y,z);
  const up = point(0,1,0);
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const camera = new T.OrthographicCamera(-320,320,202,-202,1,2400);
  camera.position.z = 1200;
  const scene = new T.Scene();
  const light = new T.DirectionalLight(0xffffff,2);
  light.position.set(4,7,6);
  scene.add(light,new T.HemisphereLight(0xffffff,0xc7d5eb,1.65));
  const fieldInk = new T.MeshBasicMaterial();
  const copper = new T.MeshStandardMaterial({color:0xd78a50,metalness:.28,roughness:.38});
  const currentInk = new T.MeshBasicMaterial({color:0xffb357});
  const red = new T.MeshStandardMaterial({color:0xcd4448});
  const blue = new T.MeshStandardMaterial({color:0x3b74ad});
  const models = new Map();
  let model;
  const mesh = (parent,geometry,material,position) => {
    const obj = new T.Mesh(geometry,material);
    if (position) obj.position.copy(position);
    parent.add(obj);
    return obj;
  };
  function letterTexture(letter) {
    const surface = document.createElement('canvas');
    surface.width=surface.height=128;
    const pen=surface.getContext('2d');
    pen.fillStyle='white';
    pen.font='bold 100px Arial';
    pen.textAlign='center';
    pen.fillText(letter,64,99);
    const texture=new T.CanvasTexture(surface);
    texture.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
  }
  const letters=[letterTexture('N'),letterTexture('S')];
  const fieldHead=new T.ConeGeometry(3.6,11,14);
  const currentHead=new T.ConeGeometry(7,17,20);
  function build(mode) {
    const rig=new T.Group(), lines=new T.Group(), current=new T.Group();
    rig.add(lines,current);
    const arrows=[];
    const blocks=[];
    const start=new T.Quaternion().setFromEuler(new T.Euler(...{
      bar:[.27,-.53,.08],wire:[-1.1,0,-.18],loop:[.32,-.69,.05]
    }[mode]));
    rig.quaternion.copy(start);
    function head(position,direction) {
      const cone=mesh(lines,fieldHead,fieldInk,position);
      arrows.push({cone,direction:direction.normalize()});
    }
    function curve(points,positions,closed=false) {
      const path=new T.CatmullRomCurve3(points,closed);
      mesh(lines,new T.TubeGeometry(path,closed?128:88,.64,6,closed),fieldInk);
      for (const t of positions) head(path.getPointAt(t),path.getTangentAt(t));
    }
    if (mode==='wire') {
      const wire=mesh(rig,new T.CylinderGeometry(7,7,330,32),copper);
      wire.rotation.x=Math.PI/2;
      for (const z of [-122,122]) {
        const shaft=mesh(current,new T.CylinderGeometry(1.8,1.8,32,12),currentInk,point(21,0,z));
        shaft.rotation.x=Math.PI/2;
        const cone=mesh(current,currentHead,currentInk,point(21,0,z));
        arrows.push({cone,direction:point(0,0,1),origin:cone.position.clone()});
      }
      for (const z of [-86,0,86]) {
        for (const r of [54,113]) {
          mesh(lines,new T.TorusGeometry(r,.75,7,120),fieldInk,point(0,0,z));
          for (const angle of [1.12,Math.PI+1.12]) {
            const x=r*Math.cos(angle),y=r*Math.sin(angle);
            head(point(x,y,z),point(-y,x,0));
          }
        }
      }
    } else {
      if (mode==='bar') {
        for (const x of [-41,41]) {
          const block=mesh(rig,new T.BoxGeometry(82,34,34),red,point(x,0,0));
          const labels=[];
          for (let i=0;i<4;i++) {
            const label=mesh(block,new T.PlaneGeometry(28,28),letters[0]);
            label.rotation.x=i*Math.PI/2;
            label.position.set(0,0,17.1).applyQuaternion(label.quaternion);
            labels.push(label);
          }
          blocks.push({block,labels});
        }
        for (const side of [-1,1]) {
          curve([point(side*82,0,0),point(side*145,0,0),point(side*211,0,0)],[]);
          head(point(side*162,0,0),point(-1,0,0));
        }
      } else {
        mesh(rig,new T.TorusGeometry(radius,5.4,16,128),copper).rotation.y=Math.PI/2;
        for (const side of [-1,1]) {
          const r=radius+15;
          const arc=new T.TorusGeometry(r,1.8,8,32,.48);
          // Map the torus arc (cos t, sin t, 0) onto (0, cos t, sin t).
          arc.rotateZ(Math.PI/2);
          arc.rotateY(Math.PI/2);
          arc.rotateX(side===1 ? -.24 : Math.PI-.24);
          mesh(current,arc,currentInk);
          const cone=mesh(current,currentHead,currentInk);
          arrows.push({cone,side});
        }
        curve([point(-195,0,0),point(0,0,0),point(195,0,0)],[.16,.84]);
      }
      // Rotate meridional streamlines about x. For the loop both ends
      // meet at the outer return crossing, so keep that point only once.
      for (const seed of mode==='bar' ? [54,96,151] : [48,60]) {
        const half=trace(mode,seed);
        const closed=mode==='loop' && half.at(-1)[0]===0;
        const profile=half.slice(1).reverse().map(([x,y])=>[-x,y]).concat(half);
        if (closed) profile.pop();
        const count=6;
        for (let i=0;i<count;i++) {
          const a=i*2*Math.PI/count;
          const points=profile.map(([x,r])=>point(x,r*Math.cos(a),r*Math.sin(a)));
          curve(points,[.32,.68],closed);
        }
      }
    }
    // The needle stays at the same physical point as the 2D plotting compass.
    const needle=new T.Group();
    rig.add(needle);
    const pivot=mesh(needle,new T.SphereGeometry(4.8,18,12),new T.MeshBasicMaterial({color:0xf4f0df}));
    for (const side of [-1,1]) {
      const tip=mesh(pivot,new T.ConeGeometry(4.4,17,12),new T.MeshBasicMaterial({color:side===1?0xff615b:0x92a9b9}),point(side*9,0,0));
      tip.rotation.z=-side*Math.PI/2;
    }
    return {rig,lines,current,arrows,blocks,needle,start,zoom:1};
  }
  function paint() {
    if (!model || canvas.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (canvas.width!==Math.floor(w*renderer.getPixelRatio()) || canvas.height!==Math.floor(h*renderer.getPixelRatio())) {
      renderer.setSize(w,h,false);
    }
    const probeExtent=2*(model.needle.position.length()+20);
    const scale=Math.max(446/w,365/h,probeExtent/Math.min(w,h))/model.zoom;
    camera.left=-w*scale/2;
    camera.right=-camera.left;
    camera.top=h*scale/2;
    camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  function update(mode,state,showLines,angle,inside) {
    if (model) scene.remove(model.rig);
    if (!models.has(mode)) models.set(mode,build(mode));
    model=models.get(mode);
    scene.add(model.rig);
    fieldInk.color.set(getComputedStyle(canvas).getPropertyValue('--field').trim());
    const {sign,on,x,y}=state;
    model.lines.visible=showLines && on!==false;
    model.current.visible=on!==false;
    for (const {cone,direction,origin,side} of model.arrows) {
      if (side) {
        const end=sign*.29;
        cone.position.set(0,side*(radius+15),0).applyAxisAngle(point(1,0,0),end);
        cone.quaternion.setFromUnitVectors(up,point(0,0,side*sign).applyAxisAngle(point(1,0,0),end));
      } else {
        if (origin) cone.position.copy(origin).addScaledVector(direction,20*sign);
        cone.quaternion.setFromUnitVectors(up,direction.clone().multiplyScalar(sign));
      }
    }
    model.blocks.forEach(({block,labels},i)=>{
      const north=(i===0)===(sign===1);
      block.material=north?red:blue;
      for (const label of labels) label.material=letters[north?0:1];
    });
    model.needle.position.set(x,y,0);
    model.needle.visible=!inside && on!==false;
    model.needle.rotation.z=angle;
    paint();
  }
  function rotate(dx,dy) {
    const turn=new T.Quaternion().setFromEuler(new T.Euler(dy,dx,0));
    model.rig.quaternion.premultiply(turn).normalize();
    paint();
  }
  function zoom(factor) {
    model.zoom=T.MathUtils.clamp(model.zoom*factor,.45,3);
    paint();
  }
  function reset(aligned) {
    if (aligned) model.rig.quaternion.identity();
    else model.rig.quaternion.copy(model.start);
    model.zoom=1;
    paint();
  }
  const fingers=new Map();
  canvas.onpointerdown=e=>{
    if (e.button!==0) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
  };
  canvas.onpointermove=e=>{
    const last=fingers.get(e.pointerId);
    if (!last) return;
    const next=new T.Vector2(e.clientX,e.clientY);
    if (fingers.size===1) {
      const speed=Math.PI/Math.min(canvas.clientWidth,canvas.clientHeight);
      rotate((next.x-last.x)*speed,(next.y-last.y)*speed);
    } else if (fingers.size===2) {
      const other=[...fingers.values()].find(p=>p!==last);
      zoom(Math.max(1,next.distanceTo(other))/Math.max(1,last.distanceTo(other)));
    }
    fingers.set(e.pointerId,next);
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>fingers.delete(e.pointerId);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom(Math.exp(-Math.sign(e.deltaY)*.1));
  },{passive:false});
  canvas.onkeydown=e=>{
    const turns={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,-.15],ArrowDown:[0,.15]};
    if (turns[e.key]) rotate(...turns[e.key]);
    else if (e.key==='+' || e.key==='=') zoom(1.2);
    else if (e.key==='-') zoom(1/1.2);
    else if (e.key==='Home') reset(false);
    else return;
    e.preventDefault();
  };
  new ResizeObserver(paint).observe(canvas);
  canvas.addEventListener('webglcontextrestored',paint);
  return {update,reset,zoom};
}
