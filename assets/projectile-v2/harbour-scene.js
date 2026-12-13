// All distances use the flight deck's world coordinates. The shader and the
// bottom of each structural member meet at exactly the same tide level.
const HARBOUR_TIDE=-6.8;

// Bake the horizontal silhouettes once, not once per camera. Red records the
// overhangs, green the submerged bases and blue the thin line of broken water.
function makeWaterMask(T){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d',{alpha:false});
  const scale=3,left=-52,near=-114;
  const transform=new T.Vector4(scale/canvas.width,scale/canvas.height,-left*scale/canvas.width,-near*scale/canvas.height);
  ctx.setTransform(scale,0,0,scale,-left*scale,-near*scale);
  ctx.fillStyle='#ff0000';
  ctx.beginPath();ctx.moveTo(.24,-3.1);ctx.lineTo(270,-53.82);
  ctx.lineTo(270,53.82);ctx.lineTo(.24,3.1);ctx.closePath();ctx.fill();
  ctx.fillRect(-6.23,-3.11,6.46,6.22);
  function span(x,z,x2,z2,width){
    ctx.lineWidth=width;ctx.strokeStyle='#ff0000';
    ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x2,z2);ctx.stroke();
  }
  function base(x,z,w,d){
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#004400';ctx.fillRect(x-w/2-.68,z-d/2-.68,w+1.36,d+1.36);
    ctx.fillStyle='#00bb00';ctx.fillRect(x-w/2,z-d/2,w,d);
    ctx.strokeStyle='#0000ff';ctx.lineWidth=.44;ctx.strokeRect(x-w/2,z-d/2,w,d);
    ctx.globalCompositeOperation='source-over';
  }
  const texture=new T.CanvasTexture(canvas);
  texture.flipY=false;
  texture.minFilter=T.LinearMipmapNearestFilter;
  return {texture,transform,span,base};
}

// Project the distant waterfront and sea in one pass. No second camera,
// reflection render target, depth readback or screen-space pan approximation.
function harbourBackdrop(T,scene,water,sunDirection){
  const loader=new T.TextureLoader(),sky=loader.load('assets/projectile-v2/harbour-dusk.webp',()=>{
    if(renderExhibit?.live && !state.playing)drawTrajectory();
  });
  sky.wrapS=T.MirroredRepeatWrapping;
  const bytes=new Uint8Array(128*128);
  let seed=317;
  for(let i=0;i<bytes.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;bytes[i]=seed>>>24;}
  const noiseMap=new T.DataTexture(bytes,128,128,T.RedFormat);
  noiseMap.minFilter=T.LinearMipmapNearestFilter;noiseMap.magFilter=T.LinearFilter;
  noiseMap.generateMipmaps=true;
  noiseMap.wrapS=noiseMap.wrapT=T.RepeatWrapping;noiseMap.needsUpdate=true;
  const u={waves:{value:noiseMap},photo:{value:sky},clock:{value:0},day:{value:0},
    tide:{value:HARBOUR_TIDE},sunDir:{value:sunDirection},
    quay:{value:water.texture},mapUV:{value:water.transform}};
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:true,
    vertexShader:`varying vec3 sight;
    void main(){
      // The transpose of the view rotation takes an eye ray back into the
      // scene. Projection includes pinch zoom, aspect and vertical FOV.
      sight=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
      gl_Position=vec4(position.xy,1.,1.);
    }`,
    fragmentShader:`varying vec3 sight;
    uniform sampler2D photo,waves,quay;
    uniform float clock,day,tide;
    uniform vec3 sunDir;
    uniform vec4 mapUV;
    void main(){
      vec3 ray=normalize(sight);
      float height=cameraPosition.y-tide;
      float h=max(.0001,length(ray.xz));
      vec2 ahead=ray.xz/h;
      // Distant panorama on a cylinder. Its foot is on the sea, so a moving
      // camera sees the near piers move much faster than the far shoreline.
      vec2 eye=cameraPosition.xz-vec2(78.,0.);
      float b=dot(eye,ahead);
      float shore=sqrt(max(1.,810000.-dot(eye,eye)+b*b))-b;
      vec2 wall=eye+ahead*shore;
      float az=atan(wall.x,-wall.y+.00001);
      float above=(height+shore*ray.y/h)/900.;
      float u=.602+az*.318309886;
      vec3 warm=vec3(1.,.55,.24);
      vec3 haze=mix(vec3(.51,.49,.57),vec3(.66,.78,.82),day);
      vec3 col;
      if(above>0.){
        col=texture2D(photo,vec2(u,.089+above*1.1)).rgb;
        col=mix(haze,col,.42+.58*smoothstep(0.,.034,above));
        float d=length(ray-sunDir);
        col+=warm*.36*exp(-13.*d)+vec3(1.,.85,.6)*.83*(1.-smoothstep(.011,.013,d));
        col=mix(col,vec3(.61,.79,.86),day*.32);
      }else{
        float dist=height/max(-ray.y,.0001);
        vec2 p=cameraPosition.xz+ray.xz*dist;
        float t=clock*.012;
        // Separate wave scales, all in metres. Mipmaps soften distant ripples.
        vec2 uv=vec2(p.x+.28*p.y,p.y-.28*p.x);
        float swell=texture2D(waves,uv*vec2(.005,.017)+vec2(t,.7*t)).r-.5;
        float chop=texture2D(waves,p*vec2(.024,.081)+vec2(-t,t*1.8)).r-.5;
        float waveshape=swell+.8*chop;
        float crest=smoothstep(.12,.66,waveshape);
        float grazing=1.-smoothstep(.05,.68,-ray.y);
        vec3 reflected=texture2D(photo,vec2(u+waveshape*.024,.089+clamp(-above*.73,0.,.75)+waveshape*.24)).rgb;
        col=mix(vec3(.055,.164,.205),reflected,.16+.43*grazing+.17*waveshape);
        col+=vec3(.07,.132,.16)*(crest+.35*waveshape)+day*vec3(.115,.165,.18);
        float across=dot(ahead,vec2(sunDir.z,-sunDir.x));
        float spec=exp(-abs(across+.19*waveshape)*13.)*max(0.,dot(ray.xz,sunDir.xz));
        col+=warm*spec*(.24+1.8*crest*crest)*(.12+.88*grazing);
        // The overhang casts a soft contact shadow. Project the ray back
        // up from its water hit for the broken reflection of the deck.
        vec2 m=p*mapUV.xy+mapUV.zw;
        vec3 foot=texture2D(quay,m+vec2(chop,swell)*.42*mapUV.xy).rgb;
        vec2 mirror=p+ray.xz*min(70.,4.9*dist/height);
        float reflection=texture2D(quay,(mirror+vec2(chop,waveshape)*1.4)*mapUV.xy+mapUV.zw).r;
        col*=1.-.29*foot.r-.37*foot.g;
        col=mix(col,vec3(.054,.116,.156),reflection*(.22+.48*grazing));
        col+=vec3(.4,.63,.67)*foot.b*(.38+crest);
        col=mix(col,haze,.62*smoothstep(120.,740.,dist));
      }
      gl_FragColor=vec4(col,1.);
    }`
  }));
  backdrop.frustumCulled=false;
  backdrop.renderOrder=10;
  scene.add(backdrop);
  return u;
}

// Instance the supports, safety rail and harbour structures as a single mesh.
function quayside(T,scene,water){
  const blocks=[],dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
  function beam(a,b,width,depth,color){
    const from=new T.Vector3(...a),to=new T.Vector3(...b);
    dummy.position.lerpVectors(from,to,.5);
    dummy.scale.set(width,from.distanceTo(to),depth);
    dummy.quaternion.setFromUnitVectors(up,to.sub(from).normalize());
    dummy.updateMatrix();
    blocks.push([dummy.matrix.clone(),new T.Color(color)]);
  }
  const iron=0x263f50,rust=0xc3673a,brass=0xfeb555,wet=0x142e38;
  const berths=[[-23,-36],[22,-53],[69,-59],[122,-85]];
  // A continuous service route behind the berths returns to the lower dock.
  // It stays below the flight plane and uses the existing instanced material.
  function causeway(x,z,endX,endZ){
    const dx=endX-x,dz=endZ-z,d=Math.hypot(dx,dz),n=Math.ceil(d/9);
    // Rotate about world up so switching direction never banks the roadway.
    const angle=-Math.atan2(dz,dx);
    function section(t,s,y,length,width,thickness,color){
      dummy.rotation.set(0,angle,0);
      dummy.position.set(x+dx*t-s*dz/d,y,z+dz*t+s*dx/d);
      dummy.scale.set(length,thickness,width);
      dummy.updateMatrix();
      blocks.push([dummy.matrix.clone(),new T.Color(color)]);
    }
    section(.5,0,-3.83,d,4.4,.82,0x556877);
    water.span(x,z,endX,endZ,4.4);
    for(const s of [-2.05,2.05]){
      section(.5,s,-3.36,d,.24,.19,0x354757);
      section(.5,s,-3.255,d-.25,.115,.03,0xe39a43);
    }
    for(let k=0;k<n;k++){
      const a=x+dx*k/n,b=z+dz*k/n;
      beam([a,-4,b],[a,HARBOUR_TIDE,b],1.65,1.65,wet);
      water.base(a,b,1.65,1.65);
      section((k+.5)/n,0,-3.41,2.25,.13,.03,0xb0b59e);
    }
  }
  causeway(-6.2,0,-25.2,0);
  causeway(-23,2.2,-23,-36);
  for(let i=1;i<berths.length;i++){
    const [x,z]=berths[i-1],[ex,ez]=berths[i];
    causeway(x+13,z,ex-13,ez);
  }
  for(const side of [-1,1]){
    for(let x=1;x<270;x+=7){
      const z=side*(2.78+x*.188);
      beam([x,-.7,z],[x,HARBOUR_TIDE,z],.74,.74,iron);
      beam([x,-5.61,z],[x,HARBOUR_TIDE,z],1.22,1.22,wet);
      water.base(x,z,1.22,1.22);
      if(x+7<270)beam([x,-1.17,z],[x+7,-5.5,z+side*1.316],.25,.24,iron);
      beam([x,-1.4,z+side*.33],[x,-1.19,z+side*.33],.75,.26,brass);
    }
  }
  for(const x of [-5.6,-.42])for(const z of [-2.48,2.48]){
    beam([x,-4,z],[x,HARBOUR_TIDE,z],.8,.8,iron);
    beam([x,-5.82,z],[x,HARBOUR_TIDE,z],1.15,1.15,wet);
    water.base(x,z,1.15,1.15);
  }
  for(const [x,z] of berths){
    beam([x-16,-4.8,z],[x+16,-4.8,z],2.8,9.6,iron);
    beam([x-16,-6.32,z],[x+16,-6.32,z],.96,9.64,wet);
    water.span(x-16,z,x+16,z,9.64);
    water.base(x,z,32,9.64);
    for(let i=-14;i<=14;i+=4){
      beam([x+i,-3.28,z+4.94],[x+i,-6.58,z+4.94],.55,.47,wet);
      beam([x+i,-3.62,z+5],[x+i,-3.41,z+5],.56,.44,brass);
    }
    // Fender rail, crane rails and work lights share the pier's warm trim.
    beam([x-16,-5.78,z+4.82],[x+16,-5.78,z+4.82],.32,.1,0x183443);
    for(const s of [-1,1]){
      beam([x-15.9,-3.37,z+s*1.51],[x+15.9,-3.37,z+s*1.51],.08,.16,0x172b39);
      beam([x+12*s,-3.4,z+4.2],[x+12*s,-.6,z+4.2],.14,.14,iron);
      beam([x+12*s,-.66,z+4.2],[x+12*s,-.44,z+4.2],.49,.39,0xffce76);
      beam([x+s*3,-3.4,z],[x+s*1.4,4.3,z],.45,.8,rust);
      beam([x-5,5+s*.44,z],[x+9,8+s*.44,z],.17,.52,rust);
    }
    for(let i=0;i<14;i++)beam([x-5+i,4.56+i*.214,z],[x-4+i,5.65+i*.214,z],.12,.29,iron);
    for(const side of [-1,1]){
      beam([x+side*2.6,-2,z],[x-side*1.65,3.3,z],.16,.16,iron);
      beam([x+side*1.9,2.1,z],[x+side*1.9,3.3,z],.12,.12,rust);
      beam([x+side*16,-3.42,z+4.8],[x,-3.42,z+4.8],.11,.22,brass);
    }
    beam([x,4,z],[x,10,z],.53,.56,iron);
    beam([x-5,5,z],[x,10,z],.09,.09,iron);
    beam([x,10,z],[x+9,8,z],.09,.09,iron);
    beam([x+8,8,z],[x+8,1,z],.055,.055,iron);
    beam([x+7.49,1.02,z],[x+8.51,1.02,z],.24,.47,brass);
    beam([x-.4,3.7,z],[x-.4,5,z],4,2,iron);
    beam([x+.5,5,z],[x+.5,6.2,z],1.8,1.95,brass);
    const stacks=x<0?3:x>50?5:4;
    for(let i=0;i<stacks;i++){
      const cx=x-13+i*2.57;
      const top=-1.3+(i===1 && stacks!==4?2.1:0);
      const colors=[rust,0x445965,0x458185,0xa15741,0xb6875b];
      beam([cx,-3.45,z],[cx,top,z],2.42,5,colors[(i+stacks+1)%5]);
      for(let j=-2;j<=2;j++)beam([cx+j*.48,-3.4,z+2.51],[cx+j*.48,top,z+2.51],.063,.07,iron);
    }
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),blocks.length);
  blocks.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
  scene.add(mesh);
}

function createDeck(T,scene,sunDirection){
  const u={time:{value:0},vx:{value:0},origin:{value:new T.Vector2()},sunDir:{value:sunDirection},day:{value:0}};
  const geo=new T.BufferGeometry();
  const pts=[];
  for(const [x,w] of [[-6,3.1],[.24,3.1],[270,53.82]]){
    const y=x<0?-3.24:-.22;
    pts.push(x,y,-w,x,y,w,x,y-1.1,-w,x,y-1.1,w);
  }

  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  const idx=[4,5,8,8,5,9,4,8,6,6,8,10,5,7,9,9,7,11,4,6,5,5,6,7,8,9,10,10,9,11];
  geo.setIndex(idx);
  const deck=new T.Mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:u,
    vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;
    uniform float time,vx,day;
    uniform vec3 sunDir;
    uniform vec2 origin;
    float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yxz+33.33);return fract((q.x+q.y)*q.z);}
    void main(){
      vec2 q=p.xz;
      vec2 grid=vec2(q.x/2.8+step(.5,fract(q.y*.5))*.5,q.y);
      vec2 edge=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
      float seam=1.-smoothstep(.08,.95,min(edge.x,edge.y));
      float tile=hash(floor(grid));
      float grain=hash(floor(q*vec2(14.,70.)));
      float rim=3.05+q.x*.188-abs(q.y);
      float a=max(.012,fwidth(rim)),r=length(q);
      float ra=max(.014,fwidth(r));
      vec3 col=mix(vec3(.126,.227,.276),vec3(.252,.35,.404),tile*.62+grain*.08);
      col+=day*.09+vec3(.083,.14,.18)*smoothstep(-1.,4.,-q.y);
      vec3 shine=reflect(normalize(p-cameraPosition),vec3(0.,1.,0.));
      float glint=pow(max(0.,dot(shine,sunDir)),24.);
      col+=vec3(.37,.215,.1)*glint*(.32+.48*grain);
      col*=1.-.38*seam;
      if(p.y<-.221)col=vec3(.12,.19,.235)*(.83+.17*tile);
      else{
        float stripe=1.-smoothstep(.035,.06+a,abs(rim-.52));
        float dash=step(.46,fract(q.x*1.8+q.y*1.5));
        if(rim<.29)col=mix(vec3(.08,.14,.18),vec3(.89,.58,.18),dash*.8);
        col=mix(col,vec3(1.,.73,.32),stripe);
        float band=10.*floor(r/10.+.5);
        float seen=band>0. && vx>.001?smoothstep(0.,.23,time-band/vx):0.;
        float mark=1.-smoothstep(.034,.04+ra,abs(r-band));
        col=mix(col,vec3(.54,.99,.94),mark*seen);
        col*=1.-.58*exp(-dot(q-origin,q-origin)*3.);
      }
      gl_FragColor=vec4(col,1.);
    }`
  }));
  scene.add(deck);
  return u;
}

function createHarbourScene(canvas){
  const T=window.THREE;
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  const mobile=matchMedia('(pointer: coarse)').matches;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.1,1400);
  scene.fog=new T.FogExp2(0x766d81,.006);
  const water=makeWaterMask(T);
  const sunDirection=new T.Vector3(.538,.083,-.839).normalize();
  const sky=harbourBackdrop(T,scene,water,sunDirection),deck=createDeck(T,scene,sunDirection);
  quayside(T,scene,water);
  const sun=new T.DirectionalLight(0xffd4a0,2.8);
  sun.position.copy(sunDirection);scene.add(sun);
  const rim=new T.DirectionalLight(0x9fcfff,1.7);
  rim.position.set(-4,1,3);
  scene.add(rim,new T.HemisphereLight(0xfff2dd,0x8499bc,1.68));
  const rig=new T.Group(),barrel=new T.Group();
  rig.add(barrel);scene.add(rig);
  const metal=color=>new T.MeshPhongMaterial({color});
  const armour=metal(0x566b78,.78,.33), alloy=metal(0xb9c9ce,.87,.26);
  const graphite=metal(0x23303a,.62,.44), enamel=metal(0xffb320,.35,.34);
  const teal=metal(0x178a91,.48,.31);
  function part(parent,geometry,material,x=0,y=0,z=0){
    const obj=new T.Mesh(geometry,material);
    obj.position.set(x,y,z); parent.add(obj);
    return obj;
  }
  function cylinder(parent,r1,r2,len,material,x,y,z){
    const obj=part(parent,new T.CylinderGeometry(r1,r2,len,24),material,x,y,z);
    obj.rotation.x=Math.PI/2; return obj;
  }
  function ring(parent,outer,thickness,depth,material,x,y,z){
    const shape=new T.Shape(); shape.absarc(0,0,outer,0,2*Math.PI,false);
    const hole=new T.Path(); hole.absarc(0,0,outer-thickness,0,2*Math.PI,true); shape.holes.push(hole);
    return part(parent,new T.ExtrudeGeometry(shape,{depth,curveSegments:16,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:1}),material,x,y,z-depth/2);
  }
  function panel(parent,outline,depth,material,x,y,z){
    const shape=new T.Shape();
    outline.forEach(([px,py],i)=>i?shape.lineTo(px,py):shape.moveTo(px,py));shape.closePath();
    return part(parent,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:1,bevelSize:.025,bevelThickness:.025}),material,x,y,z-depth/2);
  }
  const sleeve=[[0,-1.77],[.31,-1.77],[.41,-1.6],[.41,-.78],[.34,-.68],[.30,1.14],[.40,1.26],[.40,1.48],[.25,1.48],[.25,1.11],[0,1.10]];
  const tube=part(barrel,new T.LatheGeometry(sleeve.map(([r,y])=>new T.Vector2(r,y)),12),armour,.38);
  tube.rotation.z=-Math.PI/2;
  for(const side of [-1,1]){
    panel(barrel,[[-1.30,.15],[-1.05,.34],[.89,.34],[1.24,.11],[.74,-.09],[-1.08,-.10]],.10,enamel,0,0,side*.32);
    for(let i=0;i<4;i++)panel(barrel,[[0,0],[.09,0],[.21,.16],[.12,.16]],.018,graphite,-.89+.22*i,.025,side*.384);
    panel(rig,[[-2.18,-.84],[-2.02,-1.06],[-.42,-.65],[.34,-.39],[.29,-.04],[-.34,.03]],.21,armour,0,0,side*.41);
    panel(rig,[[-1.95,-.83],[-1.72,-.85],[-.52,-.43],[-.45,-.30]],.035,teal,0,0,side*.55);
    const z=side*.73,y=-.32;
    cylinder(rig,.79,.79,.20,graphite,0,y,z);
    cylinder(rig,.65,.67,.24,armour,0,y,z);
    ring(rig,.57,.064,.035,alloy,0,y,z+side*.13);
    cylinder(rig,.27,.30,.31,enamel,0,y,z);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const lug=part(rig,new T.BoxGeometry(.21,.105,.03),graphite,.435*Math.cos(a),y+.435*Math.sin(a),z+side*.14);
      lug.rotation.z=a;
    }
    cylinder(rig,.12,.12,.36,graphite,0,y,z);
  }
  // Bake the site's existing two moving assemblies separately. Preserve hard normals.
  const finish=new T.MeshPhongMaterial({vertexColors:true,shininess:35,specular:0x677f88});
  function batch(group){
    const points=[],colors=[],normals=[],v=new T.Vector3(),matrix=new T.Matrix3();
    for(const child of [...group.children]){
      if(!child.isMesh)continue;
      child.updateMatrix();matrix.getNormalMatrix(child.matrix);
      const g=child.geometry,attr=g.attributes;
      for(let i=0;i<(g.index?.count||attr.position.count);i++){
        const j=g.index?g.index.getX(i):i;
        v.fromBufferAttribute(attr.position,j).applyMatrix4(child.matrix);
        points.push(v.x,v.y,v.z);
        v.fromBufferAttribute(attr.normal,j).applyNormalMatrix(matrix);
        normals.push(v.x,v.y,v.z);
        const color=child.material.color;colors.push(color.r,color.g,color.b);
      }
      group.remove(child);g.dispose();
    }
    const g=new T.BufferGeometry();
    for(const [name,data] of [['position',points],['normal',normals],['color',colors]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
    group.add(new T.Mesh(g,finish));
  }
  batch(rig);batch(barrel);
  const dock=new T.Group(),lift=new T.Group();
  scene.add(dock,lift);
  part(dock,new T.BoxGeometry(6.46,1.1,6.22),armour,-3,-3.72,0);
  for(const z of [-2.97,2.97])part(dock,new T.BoxGeometry(6.4,.09,.13),enamel,-3,-3.13,z);
  for(let i=0;i<15;i++){
    const x=-5.8+i*.405;
    part(dock,new T.BoxGeometry(.386,.045,5.7),i%3?armour:graphite,x,-3.15,0);
    if(i%2===0)part(dock,new T.BoxGeometry(.33,.45,.12),graphite,x,-3.53,3.14);
  }
  for(const z of [-2.79,2.79]){
    part(dock,new T.BoxGeometry(4.85,.078,.085),alloy,-3.5,-2.56,z);
    for(let j=0;j<6;j++)part(dock,new T.BoxGeometry(.078,.63,.08),armour,-5.89+j*.96,-2.85,z);
  }
  batch(dock);
  for(const x of [-1.75,.26])for(const z of [-.72,.72])part(lift,new T.BoxGeometry(.25,1,.25),armour,x,-.5,z);
  part(lift,new T.BoxGeometry(2.54,.98,1.23),armour,-.73,-.5,0);
  for(const z of [-.66,.66])for(const x of [-1.62,.16])part(lift,new T.BoxGeometry(.105,.95,.085),enamel,x,-.5,z);
  batch(lift);
  const stage=part(scene,new T.BoxGeometry(3.55,.21,2.37),graphite);
  const lip=part(scene,new T.BoxGeometry(3.55,.064,2.41),enamel);
  const blue='#eea2ff';
  let focus,anchors,lastArgs,quality=1,slow=0,fast=0,points=[],last=null;
  const temp=new T.Vector3(),vector=new T.Vector3(),target=new T.Vector3();
  const plane=new T.Plane(new T.Vector3(0,0,1),0);
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function render(args){
    lastArgs=args;
    const {w,h,ready,view,theta,editSpeed,preview,editable,flight:f}=args;
    const t=f.time;
    const pixelBudget=mobile?455000:1150000;
    const ratio=Math.min(mobile?1.6:2,devicePixelRatio||1,Math.sqrt(pixelBudget/(w*h)))*quality;
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width || canvas.height!==height)renderer.setSize(width,height,false);
    const setup=preview||{theta,y0:f.y0,v0:editSpeed};
    const angle=setup.theta*Math.PI/180;
    const c=Math.cos(angle),s=Math.sin(angle),length=setup.v0*.16;
    const px=-1.86*c,py=setup.y0-1.86*s;
    rig.position.set(px,py,0);barrel.rotation.z=angle;
    const bottom=py-1.21;
    stage.position.set(px-.68,bottom,0);
    lip.position.copy(stage.position);lift.position.set(px,bottom,0);lift.scale.y=Math.max(.1,bottom+3.19);
    const phase=ready?0:t/Math.max(f.T,.001),settle=ease((phase-.37)/.63);
    const yaw=-.42*(1-settle)+view.yaw,pitch=.19+.246*settle-view.pitch;
    camera.rotation.set(-pitch,yaw,0,'YXZ');
    camera.aspect=w/h;
    const inv=camera.quaternion.clone().invert();
    const bounds=new T.Box3();
    let count=0;
    function include(x,y,z){
      const q=points[count] ||= new T.Vector3();
      q.set(x,y,z).applyQuaternion(inv);bounds.expandByPoint(q);count++;
    }
    for(const z of [-1.15,1.15]){
      include(px-2.6,bottom-.22,z);include(px+.9,py+.9,z);
    }
    // Only the observed portion of the shot affects the moving frame.
    const bx=f.vx*t,by=Math.max(0,f.y0+f.vy0*t-f.g*t*t/2);
    for(let i=0;i<=14;i++){
      const a=t*i/14;
      include(f.vx*a,f.y0+f.vy0*a-.5*f.g*a*a,0);
    }
    include(0,0,0);
    const allowance=preview?1:1-ease(phase/.38);
    include(c*length*allowance,setup.y0+s*length*allowance,0);
    const halfTan=Math.tan(camera.fov*Math.PI/360);
    const minimum=Math.max(8.7,13/camera.aspect);
    bounds.getCenter(target);
    const lead=1-ease(phase/.60);
    target.x+=minimum*camera.aspect*.108*lead;
    target.y+=minimum*.084*lead+(bounds.max.y-bounds.min.y)*.055;
    let d=minimum/(2*halfTan);
    for(let i=0;i<count;i++){
      const q=points[i];
      d=Math.max(d,q.z+Math.max((Math.abs(q.x-target.x)+.39)/camera.aspect/.84,(Math.abs(q.y-target.y)+.45)/.72)/halfTan);
    }
    target.z=d;
    camera.position.copy(target).applyQuaternion(camera.quaternion);
    camera.zoom=view.zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const day=document.documentElement.dataset.theme==='tech'?0:1;
    sky.day.value=deck.day.value=day;
    sky.clock.value=t;
    deck.time.value=t+(t>=f.T ? .25 : 0);
    deck.vx.value=f.vx;deck.origin.value.set(bx,0);
    renderer.render(scene,camera);
    function project(x,y,z=0){
      vector.set(x,y,z).project(camera);
      return {x:(vector.x+1)*w/2,y:(1-vector.y)*h/2};
    }
    const pivot=project(px,py),muzzle=project(0,setup.y0),speedTip=project(c*length,setup.y0+s*length);
    const arcRadius=2.48;
    const onArc=offset=>project(px+arcRadius*Math.cos(angle+offset),py+arcRadius*Math.sin(angle+offset),.34);
    const liftBadge=project(px-2.85,py-.38,.64);
    anchors={pivot,muzzle,speedTip,liftBadge,onArc};
    render.distant=!ready && Math.hypot(muzzle.x-pivot.x,muzzle.y-pivot.y)<=20;
    last={project,px,py,editable,ready,bx,by,t,f,w,h};
    return project;
  }
  render.live=true;
  render.controlAnchor=()=>anchors;
  render.cueColors={v0:blue,theta:blue,y0:blue};
  render.angleGuidePoints=onArc=>[-1,1].flatMap(sign=>Array.from({length:11},(_,i)=>onArc(sign*(.19+i*.051))));
  render.focusCue=(key,draw)=>{
    if(focus===key)return;
    focus=key;
    if(draw && lastArgs)drawTrajectory();
  };
  render.pickControl=(x,y)=>{
    const r=canvas.getBoundingClientRect(),{pivot,muzzle}=anchors;
    const dx=muzzle.x-pivot.x,dy=muzzle.y-pivot.y;
    const u=Math.max(0,Math.min(1,((x-r.left-pivot.x)*dx+(y-r.top-pivot.y)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(x-r.left-pivot.x-u*dx,y-r.top-pivot.y-u*dy)<14?'theta':null;
  };
  render.dragCoordinates=()=>{
    const bounds=canvas.getBoundingClientRect(),cam=camera.clone(),ray=new T.Raycaster();
    const {px,py}=last;
    return (x,y)=>{
      ray.setFromCamera({x:2*(x-bounds.left)/bounds.width-1,y:1-2*(y-bounds.top)/bounds.height},cam);
      if(!ray.ray.intersectPlane(plane,temp))return null;
      const horizontal=temp.x-px,height=temp.y-py;
      return {horizontal,height,angle:Math.atan2(height,horizontal)*180/Math.PI};
    };
  };
  render.overlay=ctx=>{
    const {project,editable,bx,by,t,f,ready,w,h}=last;
    ctx.save();
    ctx.textAlign='center';ctx.font='bold 11px system-ui';
    ctx.strokeStyle='#102531';ctx.lineWidth=3;ctx.fillStyle='#ccfffa';
    let previous=null;
    for(let r=10;r<=bx+1e-7;r+=10){
      const p=project(r+.78,-.22,Math.min(1+r*.085,6));
      if(previous && Math.hypot(p.x-previous.x,p.y-previous.y)<39)continue;
      ctx.globalAlpha=t>=f.T?1:ease((t-r/f.vx)/.23);
      ctx.strokeText(r+' m',p.x,p.y);ctx.fillText(r+' m',p.x,p.y);previous=p;
    }
    ctx.globalAlpha=1;
    // Keep the same luminous marker from rest through flight to avoid a first-frame paint stall.
    {
      const p=ready?anchors.muzzle:project(bx,by);
      const light=ctx.createRadialGradient(p.x,p.y,1,p.x,p.y,16);
      light.addColorStop(0,'rgba(255,188,82,.65)');light.addColorStop(1,'rgba(255,159,48,0)');
      ctx.fillStyle=light;ctx.fillRect(p.x-16,p.y-16,32,32);
      ctx.fillStyle='#ffcc66';ctx.beginPath();ctx.arc(p.x,p.y,4,0,2*Math.PI);ctx.fill();
    }
    if(editable && !render.distant){
      const {muzzle,speedTip,onArc,liftBadge:b}=anchors;
      ctx.lineJoin=ctx.lineCap='round';
      function arrow(path,key){
        const a=path.at(-2),end=path.at(-1);
        const angle=Math.atan2(end.y-a.y,end.x-a.x);
        ctx.globalAlpha=focus && focus!==key ? .38 : 1;
        ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);
        for(const p of path.slice(1))ctx.lineTo(p.x,p.y);
        for(const s of [-.59,.59]){
          ctx.moveTo(end.x,end.y);ctx.lineTo(end.x-8*Math.cos(angle+s),end.y-8*Math.sin(angle+s));
        }
        ctx.strokeStyle='#351842';ctx.lineWidth=5.6;ctx.stroke();
        ctx.strokeStyle=focus===key?'#fff':blue;ctx.lineWidth=3;ctx.stroke();
      }
      for(const s of [-1,1]){
        arrow(Array.from({length:9},(_,i)=>onArc(s*(.19+.064*i))),'theta');
        arrow([b,{x:b.x,y:b.y+s*14}],'y0');
      }
      arrow([muzzle,speedTip],'v0');
    }
    ctx.restore();
  };
  render.observeFrame=ms=>{
    if(ms>250||document.hidden)return;
    slow=ms>29?slow+ms:Math.max(0,slow-ms);
    fast=ms<19?fast+ms:0;
    if(slow>350 || fast>2500){
      quality=slow>350?Math.max(.58,quality-.14):Math.min(1,quality+.07);
      slow=fast=0;
    }
  };
  return render;
}
