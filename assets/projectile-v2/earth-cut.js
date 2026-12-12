// Local terrain coordinates are independent of the camera zoom.
const adjustmentPurple=0xdd79ff;
function outlineGuide(mesh,geometry){
  const outline=new THREE.Mesh(geometry||mesh.geometry,new THREE.MeshBasicMaterial({
    color:0x543468,side:THREE.BackSide,transparent:true,depthWrite:false
  }));
  if(!geometry)outline.scale.set(1.4,1.09,1.4);
  mesh.add(outline);
  return outline.material;
}
function createLaunchLift(T,preview=false){
  const lift=new T.Group();
  function material(color){
    return new T.MeshStandardMaterial({color,metalness:.5,roughness:.4,transparent:preview,opacity:preview ? .5 : 1,depthWrite:!preview});
  }
  const steel=material(0x405662),chrome=material(0xb1c8cb),paint=material(0xffb640);
  function part(shape,finish,x,y,z){
    const mesh=new T.Mesh(shape,finish);
    mesh.position.set(x,y,z);lift.add(mesh);return mesh;
  }
  function plate(w,h,d,finish,y){return part(new T.BoxGeometry(w,h,d),finish,0,y,0);}
  plate(3.5,.18,2.24,steel,-.09);
  plate(3.44,.04,2.19,paint,-.19);
  const foot=plate(3.65,.16,2.4,steel,0),posts=[];
  for(const x of [-1.28,1.28])for(const z of [-.76,.76]){
    for(let stage=0;stage<3;stage++){
      const r=.25-stage*.052;
      posts.push(part(new T.CylinderGeometry(r,r,1,16),stage===1?chrome:steel,x,0,z));
    }
  }
  const guideMaterial=new T.MeshBasicMaterial({color:adjustmentPurple,toneMapped:false,
    transparent:true,opacity:.78,depthWrite:false});
  const guide=new T.Group();
  guide.name='Lift direction';
  guide.position.set(-2.35,.76,.64);
  lift.add(guide);
  guide.add(new T.Mesh(new T.CylinderGeometry(.052,.052,1.18,16),guideMaterial));
  for(const sign of [-1,1]){
    const head=new T.Mesh(new T.ConeGeometry(.18,.43,20),guideMaterial);
    head.position.y=sign*.78;
    if(sign<0)head.rotation.z=Math.PI;
    guide.add(head);
  }
  guide.userData.edges=guide.children.map(mesh=>outlineGuide(mesh));
  lift.setRise=function(rise){
    const travel=Math.max(0,rise-.37);
    foot.position.y=-.29-travel;
    posts.forEach((post,i)=>{
      post.scale.y=travel/3+.08;
      post.position.y=-.21-travel+(i%3+.5)*travel/3;
    });
  };
  return lift;
}
function createEarthCut(T,scene){
  const root=new T.Group();
  scene.add(root);
  let seed=41829;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  // The two arms meet beside the launch point and remain open toward negative x.
  function edgeX(z){
    return 3.05-.43*(Math.sqrt(z*z+6.)-2.45)+.78*Math.sin(z*.46)+.25*Math.sin(z*1.17)+.09*Math.sin(z*2.8);
  }
  const originalHalfAngle=Math.atan(.85);
  const halfAngle=originalHalfAngle*.70;
  const sectorSlope=Math.tan(halfAngle);
  const halfWidth=185*Math.sin(halfAngle)/Math.sin(originalHalfAngle);
  const zs=[];
  for(let i=-150;i<=150;i++)zs.push(i*.22);

  // Keep the fine bank mesh near the carriage. The distant field needs fewer cross sections.
  for(let z=35;z<halfWidth;z+=2){zs.unshift(-z);zs.push(z);}
  zs.unshift(-halfWidth);zs.push(halfWidth);
  const positions=[],weights=[],offsets=[],kinds=[],indices=[];
  const rows=[[-720,0,0,1],[-3,0,0,1],[-1.2,0,0,1],[-.91,.07,.09,1],
    [-.62,.23,.14,2],[-.29,.51,.16,2],[-.12,.80,.10,2],[.035,.96,.06,3],
    [.13,1,.03,3],[.30,1,.02,0],[1,1,0,0],[510,1,0,0]];
  rows.forEach(([delta,weight,jitter,kind],row)=>{
    zs.forEach((z,i)=>{
      const offset=(random()-.5)*jitter;
      positions.push(edgeX(z)+delta+(random()-.5)*jitter,offset,z);
      weights.push(weight);offsets.push(offset);kinds.push(kind);
      if(row && i){const j=row*zs.length+i,k=j-zs.length;indices.push(k-1,k,j-1,k,j,j-1);}
    });
  });
  const geo=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(positions,3);
  geo.setAttribute('position',pos);geo.setAttribute('kind',new T.Float32BufferAttribute(kinds,1));geo.setIndex(indices);
  const darkness={value:0},shadow={value:new T.Vector3()};
  const marks={value:new T.Vector4()};
  const revealDuration=.45;
  const loader=new T.TextureLoader();
  function surface(name){
    const map=loader.load('assets/projectile-v2/'+name+'.webp');
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=2;
    return {value:map};
  }
  const meadow=surface('meadow'),bank=surface('bank');
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.74,metalness:.18,envMapIntensity:.45});
  mat.onBeforeCompile=s=>{
    s.uniforms.meadow=meadow;s.uniforms.bank=bank;s.uniforms.marks=marks;s.uniforms.darkness=darkness;s.uniforms.ballShadow=shadow;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float kind;varying float soilKind;varying vec3 soilPos;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsoilKind=kind;soilPos=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D meadow,bank;varying vec3 soilPos;varying float soilKind;uniform float darkness;uniform vec3 ballShadow;uniform vec4 marks;
      float earthHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      `).replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=soilPos;
      vec2 uv=p.xz;
      vec4 grain=texture2D(meadow,uv*.42);
      vec4 clay=texture2D(bank,vec2(p.z+.28*p.x,p.y+.16*p.x)*.83);
      float broad=grain.g,crumb=grain.r,fine=grain.a;
      float worn=1.-smoothstep(3.,10.,length(uv*vec2(.85,.7))+3.*(broad-.5));
      float soil=smoothstep(.18,.9,soilKind)*max(worn,smoothstep(1.,1.75,soilKind));
      vec2 deck=vec2(p.z,-p.x);
      vec2 plateUV=vec2(deck.x/7.2+mod(floor(deck.y/3.6),2.)*.5,deck.y/3.6);
      vec2 border=.5-abs(fract(plateUV)-.5);
      float gap=min(border.x*7.2,border.y*3.6);
      float seamAA=max(.012,fwidth(gap));
      float plate=smoothstep(.015,.015+seamAA,gap);
      float tile=earthHash(vec3(floor(plateUV),.5));
      float closeDetail=1.-smoothstep(.035,.22,length(fwidth(p.xz)));
      vec3 detail=texture2D(meadow,uv*vec2(.13,1.7)).rgb;
      float brush=detail.g*closeDetail;
      float salt=grain.b+detail.r*.22;
      float mill=texture2D(bank,uv*.035).g;
      vec3 steel=mix(vec3(.048,.095,.112),vec3(.125,.186,.19),.40*mill+.30*tile+.30*broad);
      steel*=.92+.13*brush+.08*crumb;
      steel=mix(steel,vec3(.20,.235,.216),smoothstep(.82,1.02,salt)*.20);
      float lip=1.-smoothstep(.025,.085+seamAA,gap);
      steel=mix(steel,vec3(.21,.245,.23),lip*(.18+.5*crumb)*closeDetail);
      float seamRead=1.-smoothstep(.07,.33,length(fwidth(p.xz)));
      vec3 earth=mix(steel,mix(steel*.56,steel,plate),seamRead);
      vec2 corner=border*vec2(7.2,3.6)-vec2(.19,.16);
      float rivet=length(corner);
      earth*=1.-.48*(1.-smoothstep(.038,.068+seamAA,rivet))*closeDetail;
      earth+=vec3(.12,.14,.14)*(1.-smoothstep(.012,.035+seamAA,length(corner-vec2(.009))))*closeDetail;
      earth=mix(earth,mix(vec3(.055,.074,.078),vec3(.18,.175,.14),clay.r),soil*.75);
      float lane=abs(abs(p.z)-1.85);
      float dash=1.-smoothstep(.55,.61,fract((p.x+p.z*.55)*.68));
      float paint=(1.-smoothstep(.06,.06+fwidth(lane),lane))*dash*(1.-smoothstep(2.,5.,abs(p.x)));
      earth=mix(earth,vec3(.76,.39,.035),paint*.9);
      float resolution=1.-smoothstep(.008,.05,length(fwidth(p)));
      earth*=1.+(fine-.5)*.42*resolution;
      float dist=length(p.xz-vec2(ballShadow.x,0.))/max(.01,ballShadow.z);
      earth*=1.-.33*exp(-dist*dist/(1.+ballShadow.y*.5))/(1.+ballShadow.y*.38);
      vec2 radial=p.xz-vec2(marks.x,0.);
      float radius=length(radial), band=floor(radius/10.+.5)*10.;
      float aa=max(fwidth(radius),.025);
      float major=1.-step(1.,mod(band,20.));
      float stroke=1.-smoothstep(.045+.03*major,.045+.03*major+aa,abs(radius-band));
      // Rounded launch end joins two straight sector sidelines.
      float side=radial.x < -1.8 ? length(radial+vec2(1.8,0.))-2.5 : (abs(radial.y)-2.5-${sectorSlope}*(radial.x+1.8))*${Math.cos(halfAngle)};
      float edgeAA=max(.018,fwidth(side));
      float sector=1.-smoothstep(-edgeAA,edgeAA,side);
      earth*=mix(.84,1.,sector);
      float rim=1.-smoothstep(.028,.028+edgeAA,abs(side));
      float rimBed=1.-smoothstep(.12,.12+edgeAA,abs(side));
      float pigment=.80+.17*crumb;
      earth=mix(earth,vec3(.026,.045,.055),rimBed*.80);
      earth=mix(earth,vec3(.65,.32,.095),rim*pigment*.81);
      float age=marks.y-band/max(.00001,marks.z);
      float reveal=smoothstep(0.,${revealDuration},age)*step(band,marks.w)*step(10.,band)*step(.01,radial.x);
      earth*=mix(1.,.86,darkness);
      float inkMask=sector*reveal*(1.-smoothstep(.05,.20,soilKind));
      float groove=1.-smoothstep(.11+.04*major,.11+.04*major+aa,abs(radius-band));
      earth=mix(earth,vec3(.018,.048,.059),groove*inkMask*.82);
      vec3 enamel=mix(vec3(.11,.50,.52),vec3(.20,.73,.69),major);
      earth=mix(earth,enamel,stroke*inkMask*pigment);
      diffuseColor.rgb*=earth;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.57+.23*mill+.12*salt-.17*lip*closeDetail,.38,.95);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 ex=dFdx(vViewPosition),ey=dFdy(vViewPosition);
      vec3 east=cross(ey,normal),north=cross(normal,ex);
      float det=dot(ex,east);
      float relief=(crumb*.014+fine*.003)*max(.12,resolution);
      vec3 slope=dFdx(relief)*east+dFdy(relief)*north;
      normal=normalize(normal+clamp(slope*sign(det)/max(abs(det),.00001),vec3(-.19),vec3(.19)));
      `);
  };
  const earth=new T.Mesh(geo,mat);root.add(earth);
  const pedestal=createLaunchLift(T);pedestal.name='Launch platform';root.add(pedestal);
  const labels=[];
  function makeLabel(radius){
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=128;
    const ctx=canvas.getContext('2d');
    ctx.font='600 96px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineJoin='round';ctx.lineWidth=8;ctx.strokeStyle='#15383f';
    ctx.strokeText(radius+' m',256,67);
    ctx.fillStyle=radius%20===0?'#93eadb':'#80d8d3';ctx.fillText(radius+' m',256,67);
    const map=new T.CanvasTexture(canvas);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
    // Lay the lettering on a narrow annular strip, following the paint on the turf.
    const height=1.22*Math.min(3.1,1.35+radius*.024),width=height*4;
    // Centre the inscription on the sector bisector.
    const coords=[],uv=[],indices=[];
    for(let j=0;j<=16;j++){
      const u=j/16,t=(u-.5)*width/radius;
      for(let v=0;v<=1;v++){
        const r=radius+.16+v*height;
        coords.push(r*Math.cos(t),.012,r*Math.sin(t));uv.push(u,v);
      }
      if(j){const n=2*j;indices.push(n-2,n-1,n,n,n-1,n+1);}
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
    const label=new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,
      depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false}));
    root.add(label);return label;
  }
  function leftEdge(z,origin){
    const az=Math.abs(z);
    return origin-9+(Math.hypot(az,7)-7)/sectorSlope+1.2*Math.sin(z*.44)+.55*Math.sin(z*1.37);
  }
  function rightEdge(z,origin){
    return origin+Math.sqrt(280*280-z*z)+2.8*Math.sin(z*.17);
  }
  // Both sides of the turf mesh provide the exact upper seam for the rock shell.
  const rim=[];
  for(let i=0;i<zs.length;i++)rim.push(i);
  for(let row=1;row<rows.length;row++)rim.push((row+1)*zs.length-1);
  for(let i=zs.length-2;i>=0;i--)rim.push((rows.length-1)*zs.length+i);
  for(let row=rows.length-2;row>0;row--)rim.push(row*zs.length);

  // One indexed pier skirt follows the deck. Reuse its buffers while the height changes.
  const skirt=new T.BufferGeometry(),rimSize=rim.length;
  const skirtPos=new T.BufferAttribute(new Float32Array(6*rimSize),3),sides=[];
  for(let i=0;i<rimSize;i++){
    const j=(i+1)%rimSize;
    sides.push(i,j+rimSize,j, i,i+rimSize,j+rimSize);
  }
  skirt.setAttribute('position',skirtPos);
  skirt.setIndex(sides);
  root.add(new T.Mesh(skirt,new T.MeshStandardMaterial({
    color:0x475e65,roughness:.6,metalness:.4,flatShading:true,side:T.DoubleSide
  })));
  function buildCliff(){
    rim.forEach((id,i)=>{
      skirtPos.copyAt(i,pos,id);
      skirtPos.setXYZ(i+rimSize,pos.getX(id),-12,pos.getZ(id));
    });
    skirtPos.needsUpdate=true;
    skirt.computeBoundingSphere();
  }
  let previousDepth=NaN,previousOrigin=NaN;
  return function update(size,field,contact,wheelX,ball,night,originX,time,vx,landedAge){
    const wheelLevel=(contact-field)/size;
    // The distant ball has a minimum on-screen radius. That visual aid must
    // not reshape the quay as the camera pulls back during a single flight.
    const visualRadiusOffset=ball.scale.x/size-.235;
    const depth=Math.min(-.35,wheelLevel-visualRadiusOffset);
    const rise=wheelLevel-depth;
    pedestal.setRise(rise);
    pedestal.position.set(-.65,wheelLevel,0);
    // The final range gates eligibility; only the paint animation advances after impact.
    const reached=Math.floor((time*vx+1e-9)/10);
    const revealTime=time+Math.min(revealDuration,Math.max(0,landedAge));
    marks.value.set((originX-wheelX)/size,revealTime,vx,reached*10);
    while(labels.length<reached)labels.push(makeLabel((labels.length+1)*10));
    labels.forEach((label,index)=>{
      const radius=(index+1)*10;
      label.visible=index<reached;
      if(!label.visible)return;
      const fade=Math.min(1,Math.max(0,(revealTime-radius/vx)/revealDuration));
      label.material.opacity=fade*fade*(3-2*fade);
      label.position.x=marks.value.x;
    });
    root.position.set(wheelX,field,0);root.scale.setScalar(size);
    const origin=marks.value.x;
    const moved=!Number.isFinite(previousOrigin)||Math.abs(origin-previousOrigin)>.0001;

    if(moved||Math.abs(depth-previousDepth)>.001){
      for(let i=0;i<zs.length;i++){
        const boundary=leftEdge(zs[i],origin);
        let rimHeight=depth;
        for(let row=0;row<rows.length;row++){
          const j=row*zs.length+i,x=positions[j*3],y=depth*(1-weights[j])+offsets[j];
          if(row && positions[(j-zs.length)*3]<boundary && x>=boundary){
            const k=j-zs.length,px=positions[k*3],py=depth*(1-weights[k])+offsets[k];
            rimHeight=py+(y-py)*(boundary-px)/(x-px);
            for(let n=i;n<j;n+=zs.length)pos.setY(n,rimHeight);
          }
          pos.setX(j,Math.min(rightEdge(zs[i],origin),Math.max(boundary,x)));pos.setY(j,y);
        }
      }
      pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
      buildCliff();previousOrigin=origin;previousDepth=depth;
    }
    darkness.value=night;
    shadow.value.set((ball.position.x-wheelX)/size,Math.max(0,(ball.position.y-field)/ball.scale.x-1),ball.scale.x/size);
  };
}
