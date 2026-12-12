// Orthographic 3D on phones. Only changes to the camera or setup repaint this canvas.
function createPhoneScene(canvas){
  const ctx=canvas.getContext('2d');
  const purple='#efafff';
  let anchors,unproject,focus,redraw;
  function render({w,h,theta,view,flight,ready,preview,editSpeed,editable}){
    const ratio=Math.min(devicePixelRatio||1,1.5);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const yaw=(ready?-.47:-.15)+view.yaw,pitch=.48-view.pitch;
    const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    const setup=preview||{theta,y0:flight.y0,v0:editSpeed};
    const angle=setup.theta*Math.PI/180,reach=1.86+setup.v0*.16;
    const span=ready?0:flight.R,peak=ready?0:flight.H;
    const left=Math.min(-4,span*cy-2);
    const right=Math.max(7,span*cy+3,setup.v0*.16*Math.cos(angle)*cy+1);
    const bottom=Math.min(-2.8,-span*sy*sp-2);
    const top=Math.max(6,setup.y0*cp+Math.max(2,reach*Math.sin(angle)+1),peak*cp+Math.max(0,-span*sy*sp)+2);
    const unit=view.zoom*Math.min((w-30)/(right-left),(h-79)/(top-bottom));
    const ox=w/2-(left+right)*unit/2,oy=ready?(h+36)/2+(top+bottom)*unit/2:h-42+bottom*unit;
    const project=(x,y,z=0)=>({x:ox+(x*cy-z*sy)*unit,y:oy+(sp*(x*sy+z*cy)-y*cp)*unit});
    const at=(x,z,y=0)=>project(x,y,z);
    const point=(a,d)=>project(-1.86*Math.cos(angle)+Math.cos(a)*d,
      setup.y0-1.86*Math.sin(angle)+Math.sin(a)*d);
    const onArc=offset=>point(angle+offset,2.42);
    const pivot=point(angle,0),muzzle=point(angle,1.86),speedTip=point(angle,reach);
    const liftBadge={x:Math.max(16,pivot.x-Math.max(25,2*unit)),y:pivot.y-5};
    anchors={pivot,muzzle,speedTip,liftBadge,onArc};
    // Freeze the inverse transform at pointer-down, even if a high platform reframes the view.
    unproject=(x,y)=>{
      const horizontal=(x-pivot.x)/(unit*(Math.abs(cy)<.08?.08:cy));
      const height=((pivot.y-y)/unit+sp*sy*horizontal)/cp;
      return {horizontal,height,angle:Math.atan2(height,horizontal)*180/Math.PI};
    };
    function path(points,ink,width=1,fill=false){
      ctx.beginPath();
      points.forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      if(fill){ctx.fillStyle=ink;ctx.fill();}
      else{ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke();}
    }
    function disk(p,r,ink){
      ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill();
    }
    function arrow(a,b,key){
      const dir=Math.atan2(b.y-a.y,b.x-a.x);
      const wing=d=>({x:b.x-7*Math.cos(dir+d),y:b.y-7*Math.sin(dir+d)});
      const ink=focus===key?'#fff':purple;
      ctx.globalAlpha=focus && focus!==key ? .4 : 1;
      path([a,b],'#291936',5);path([a,b],ink,2.6);
      path([wing(-.55),b,wing(.55)],ink,2.6);
    }
    function paint(){
      ctx.clearRect(0,0,w,h);
      ctx.lineJoin=ctx.lineCap='round';
      const length=Math.max(32,span+10),depth=Math.max(4.6,length*.23);
      const edge=[[-5,-3],[length,-depth],[length,depth],[-5,3]];
      const rim=edge.map(([x,z])=>at(x,z));
      const low=edge.map(([x,z])=>at(x,z,-1));
      for(let x=-3;x<length;x+=Math.max(5,Math.ceil(52/unit))){
        const p=at(x,0,-.4),q={x:p.x,y:h};
        path([p,q],'#1b3340',Math.max(3,unit*.83));
        path([p,q],'#49626b',Math.max(1,unit*.3));
      }
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        path([rim[i],rim[j],low[j],low[i]],i%2?'#2f4956':'#172b35',0,true);
      }
      const steel=ctx.createLinearGradient(0,oy-depth*unit*sp,0,oy+depth*unit*sp);
      steel.addColorStop(0,'#526f7b');steel.addColorStop(1,'#213841');
      path(rim,steel,0,true);
      path([...rim,rim[0]],'#8bb5bc',1.2);
      ctx.save();ctx.clip();
      const step=Math.max(2,Math.ceil(13/unit));
      for(let x=-4;x<length;x+=step)path([at(x,-depth),at(x,depth)],'#12232c66');
      for(let z=-depth;z<depth;z+=step)path([at(-5,z),at(length,z)],'#95bbc133');
      for(const sign of [-1,1])path([at(-3,sign*2.45),at(length,sign*(depth-.6))],'#f1bc69',1.3);
      ctx.restore();
      const pad={x:pivot.x,y:pivot.y+unit*.55},base={x:pivot.x,y:Math.max(pad.y,oy)};
      ctx.save();
      ctx.globalAlpha=preview ? .68 : 1;
      const u=Math.max(3,unit),rail=(p,dx,dy)=>({x:p.x+dx*u,y:p.y+dy*u});
      for(const x of [-.8,.8]){
        path([rail(base,x,0),rail(pad,x,0)],'#172630',u*.32);
        path([rail(base,x,0),rail(pad,x,0)],'#87acb8',u*.12);
      }
      path([rail(pad,-1.23,0),rail(pad,1.23,0)],'#14242f',.42*u);
      path([rail(pad,-1.23,-.12),rail(pad,1.23,-.12)],'#ffc467',.12*u);
      path([pivot,muzzle],'#182c37',u*.54);
      path([pivot,muzzle],'#8cbbc7',u*.28);
      disk(pivot,.51*u,'#101f2b');disk(pivot,.34*u,'#f4b34d');disk(pivot,.18*u,'#213743');
      if(editable){
        const lo={x:liftBadge.x,y:liftBadge.y+14},hi={x:liftBadge.x,y:liftBadge.y-14};
        arrow(liftBadge,lo,'y0');arrow(liftBadge,hi,'y0');
        for(const sign of [-1,1]){
          const arc=Array.from({length:8},(_,i)=>onArc(sign*(.2+.065*i)));
          ctx.globalAlpha=focus && focus!=='theta' ? .4 : 1;
          path(arc,purple,2.7);arrow(arc[6],arc[7],'theta');
        }
        arrow(muzzle,speedTip,'v0');
      }
      ctx.restore();
    }
    redraw=paint;paint();
    return project;
  }
  render.controlAnchor=()=>anchors;
  render.angleGuidePoints=onArc=>[-1,1].flatMap(sign=>Array.from({length:8},(_,i)=>onArc(sign*(.2+.065*i))));
  render.cueColors={v0:purple,y0:purple,theta:purple};
  render.focusCue=(key,now)=>{focus=key;if(now)redraw?.();};
  render.pickControl=(x,y)=>{
    const {left,top}=canvas.getBoundingClientRect(),{pivot,muzzle}=anchors;
    const dx=muzzle.x-pivot.x,dy=muzzle.y-pivot.y;
    const t=Math.max(0,Math.min(1,((x-left-pivot.x)*dx+(y-top-pivot.y)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(x-left-pivot.x-dx*t,y-top-pivot.y-dy*t)<13?'theta':null;
  };
  render.dragCoordinates=()=>{
    const {left,top}=canvas.getBoundingClientRect(),inverse=unproject;
    return (x,y)=>inverse(x-left,y-top);
  };
  return render;
}
