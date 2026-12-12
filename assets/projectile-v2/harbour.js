// Harbour coordinates use the same metres and datum as the island deck.
function createHarbour(T,scene){
  const district=new T.Group();scene.add(district);
  const batches=new Map(),pose=new T.Object3D();
  const steel=0x334f59,cladding=0x70868a,warm=0xaf7746,light=0xf2b479;
  function block(color,x,y,z,w,h,d,angle=0){
    pose.position.set(x,y,z);pose.rotation.set(0,angle,0);pose.scale.set(w,h,d);pose.updateMatrix();
    if(!batches.has(color))batches.set(color,[]);
    batches.get(color).push(pose.matrix.clone());
  }
  function beam(color,a,b,width){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);
    pose.position.copy(start).lerp(end,.5);pose.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize());
    pose.scale.set(width,axis.length(),width);pose.updateMatrix();
    if(!batches.has(color))batches.set(color,[]);batches.get(color).push(pose.matrix.clone());
  }

  // Keep large silhouettes in the same instanced draw as the skyline.
  function berth(x,z,length){
    block(steel,x,-5.6,z,length,3.4,13);
    block(warm,x,-3.88,z+6.5,length,.22,.2);
    for(let i=-length/2+2;i<length/2;i+=6)block(steel,x+i,-5.3,z+6.7,.85,2.9,.58);
    for(let i=0;i<6;i++)block([0x835948,0x476d72,0x69786a][i%3],x+3+(i%3)*6.3,-2.6,z-2+Math.floor(i/3)*2.7,6,2.6,2.5);
  }
  // The reclaimed waterfront follows an inner basin; the city occupies the land behind it.
  const land=new T.MeshStandardMaterial({color:0x596460,roughness:.94,side:T.DoubleSide});
  function coastRadius(a){return 237+19*Math.sin(3*a+.4)+12*Math.cos(7*a);}
  const shore=[],faces=[];
  for(let i=0;i<=96;i++){
    const a=i*Math.PI/48,r=coastRadius(a),c=Math.cos(a),sn=Math.sin(a);
    for(const [radius,y] of [[r-2,-13],[r,-2.2],[r+5,-1.8],[1150,-1.8]])
      shore.push(82+c*radius,y,sn*radius);
    if(i)for(let k=0;k<3;k++){const n=i*4+k;faces.push(n-4,n,n-3,n,n+1,n-3);}
  }
  const bank=new T.BufferGeometry();bank.setAttribute('position',new T.Float32BufferAttribute(shore,3));bank.setIndex(faces);bank.computeVertexNormals();
  district.add(new T.Mesh(bank,land));
  // A continuous quay connects the rear of the flight deck to the western waterfront.
  block(0x565f5c,-125,-8,0,238,12,32);
  for(const z of [-16,16])block(cladding,-125,-2.25,z,238,.6,.9);

  for(const x of [-86,-130]){
    block(cladding,x,1,4,32,6,14);
    block(steel,x,4.15,4,33,.3,15);
    for(let i=-12;i<13;i+=6)block(steel,x+i,.4,-3,4.2,4.8,.2);
  }
  for(const z of [-7.2,-5.4])block(steel,-70,-1.92,z,111,.13,.13);
  berth(15,-43,55);
  berth(-101,21,53);
  block(steel,-29,-4.7,-28,46,3,5,.66);
  for(const x of [0,6])for(const z of [-45,-41])beam(warm,[x,-4,z],[3+(x-3)*.6,8,z],.55);
  block(steel,3,8.5,-43,6,1.5,5);
  block(cladding,2,10.3,-43,3,2.3,3);
  for(const z of [-43.7,-42.3]){
    for(const y of [11,12.4])beam(warm,[-2,y,z],[15,y+4,z],.35);
    for(let i=0;i<6;i++)beam(steel,[-2+i*2.8,11+i*.66,z],[.8+i*2.8,13.06+i*.66,z],.16);
  }
  beam(steel,[13,15,-43],[13,6,-43],.11);
  block(warm,13,6,-43,2,.4,.65);
  for(let i=0;i<48;i++){
    const cluster=Math.floor(i/8),slot=i%8;
    const a=cluster*1.04+.06*(slot%4)+.022*Math.sin(i*4);
    const r=coastRadius(a)+28+Math.floor(slot/4)*32;
    const x=82+Math.cos(a)*r,z=Math.sin(a)*r;
    const w=8+(i*7%11),h=(slot<4?6:18)+(i*17%(slot<4?6:34)),base=-1.8;
    block(0x48585d,x,base+1.1,z,w+4,2.2,w*.76+4);
    block(cladding,x,base+h/2+2,z,w,h,w*.76);
    block(steel,x,base+h+2.5,z,w*.72,2,w*.60);
    for(let y=base+5;y<base+h;y+=6.8)block(i%5?steel:light,x,y,z,w*1.02,.32,w*.78);
  }
  // A shared material keeps the quay, cranes and skyline in one draw.
  const count=Array.from(batches.values()).reduce((n,list)=>n+list.length,0);
  const yard=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),count);
  let index=0;
  for(const [color,matrices] of batches){
    const tint=new T.Color(color);
    for(const matrix of matrices){
      yard.setMatrixAt(index,matrix);
      yard.setColorAt(index++,tint);
    }
  }
  district.add(yard);
  // Break up reflections into bands of wind ripples, anchored to harbour metres.
  const water=new T.ShaderMaterial({
    uniforms:{time:{value:0},dusk:{value:0}},
    vertexShader:`varying vec2 metres;varying vec3 eye;
      void main(){vec4 world=modelMatrix*vec4(position,1.);metres=position.xy;eye=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`varying vec2 metres;varying vec3 eye;uniform float time,dusk;
      void main(){
        vec2 p=metres;
        float bend=sin(p.x*.091+time*.1);
        float ripple=sin(p.y*1.37-p.x*.18+bend+time*.32);
        float detail=1.-smoothstep(.07,.75,length(fwidth(p)));
        vec3 n=normalize(vec3(.035*bend,1.,.065*ripple*detail));
        vec3 v=normalize(eye),r=reflect(-v,n);
        float fres=pow(1.-max(.0,dot(v,n)),3.);
        float current=.5+.5*sin(p.x*.085+p.y*.046+.9*bend);
        vec3 deep=mix(vec3(.018,.092,.106),vec3(.036,.14,.145),current);
        vec3 horizon=mix(vec3(.34,.48,.51),vec3(.37,.40,.46),dusk);
        vec3 reflection=mix(horizon,vec3(.105,.245,.34),smoothstep(.02,.75,r.y));
        vec3 sun=normalize(vec3(-.61,.34,-.72));
        float lobe=max(.0,dot(r,sun));
        vec3 col=mix(deep,reflection,.16+.57*fres)+vec3(1.,.62,.32)*(.09*pow(lobe,24.)+.56*pow(lobe,200.));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sea=new T.Mesh(new T.CircleGeometry(1300,96),water);
  sea.rotation.x=-Math.PI/2;sea.position.y=-6.6;district.add(sea);
  const skies=['day','dusk'].map(mood=>{
    const tex=new T.TextureLoader().load('assets/projectile-v2/harbour-light-'+mood+'.webp');
    tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;return tex;
  });
  scene.fog=new T.FogExp2(0x789299,.003);
  return function place(x,y,size,night){
    water.uniforms.time.value=performance.now()*.001;water.uniforms.dusk.value=night?1:0;
    district.position.set(x,y,0);district.scale.setScalar(size);
    scene.fog.density=.00225/size;scene.fog.color.setHex(night?0x909da5:0xa8b9bd);
    scene.background=skies[night?1:0];
  };
}
