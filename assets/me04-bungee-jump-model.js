// Point mass. Downwards from the bridge is positive. All quantities in SI.
// The cord has no mass and exerts tension only in extension.
function jumpModel(mass, length, k) {
  const g=9.8, W=mass*g, omega=Math.sqrt(k/mass), equilibrium=W/k;
  const tP=Math.sqrt(2*length/g), vP=g*tP;
  // For u=t-tP the extension is e(1-cos(omega u)) + vP sin(omega u)/omega.
  // Centre the same harmonic solution at Q to locate both events exactly.
  const radius=Math.hypot(equilibrium,vP/omega);
  const tQ=tP+Math.atan2(omega*equilibrium,vP)/omega;
  const tR=tQ+Math.PI/(2*omega);
  const depth=[0,length,length+equilibrium,length+equilibrium+radius];
  const times=[0,tP,tQ,tR], peakT=k*(equilibrium+radius);
  function state(time) {
    const tau=Math.max(0,Math.min(time,2*tR));
    const up=tau>tR, t=up?2*tR-tau:tau;
    const at=times.findIndex(event=>Math.abs(t-event)<1e-9);
    const phase=omega*(t-tQ);
    const y=at>=0?depth[at]:(t<tP?0.5*g*t*t:depth[2]+radius*Math.sin(phase));
    const v=at===0||at===3?0:(up?-1:1)*(t<tP?g*t:omega*radius*Math.cos(phase));
    const x=Math.max(0,y-length), T=at===2?W:k*x;
    const net=W-T;
    return {y,v,x,T,W,net,a:net/mass,at,up};
  }
  return {mass,length,k,g,W,depth,times,tP,tQ,tR,peakT,vMax:omega*radius,state};
}
if(typeof module!=='undefined' && module.exports)module.exports=jumpModel;
