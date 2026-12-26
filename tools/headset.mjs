// A robot in an emulated Quest 3. It has two hands, two thumbs and no access to
// menus: everything it does goes through the same poses and buttons a person's would.
import {readFileSync} from 'node:fs'
const iwer=readFileSync(new URL('../node_modules/iwer/build/iwer.min.js',import.meta.url),'utf8')

export const install=(page,height=1.62)=>page.addInitScript({content:iwer+`;
  const {buttons}=IWER.metaQuest3.controllerConfig.layout.left.gamepad
  if(buttons.length===7)buttons.push({id:'menu',type:'binary'})
  window.headset=new IWER.XRDevice(IWER.metaQuest3)
  headset.installRuntime({forceInstall:true})
  headset.position.set(0,${height},0)`})

// Runs in the page. Positions are in the game's world; the headset wants them in the room.
export const embody=page=>page.evaluate(async()=>{
  const A=await import(new URL('host/abi.js',location.href)),{S}=await import(new URL('site/protocol.js',location.href))
  const player=window.__beer.player
  const frame=()=>new Promise(requestAnimationFrame)
  const state=()=>player.sim?.state
  const hands=()=>headset.primaryInputMode==='hand'?headset.hands:headset.controllers
  const turn=(x,z,a)=>[Math.cos(a)*x+Math.sin(a)*z,-Math.sin(a)*x+Math.cos(a)*z]
  const room=p=>{const s=state(),[x,z]=turn(p[0]-s[S.seatX],p[2]-s[S.seatZ],-s[S.yaw]);return [x,p[1]-s[S.seatY],z]}
  const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
  const about=(axis,a)=>{const q=[0,0,0,Math.cos(a/2)];q[axis]=Math.sin(a/2);return q}
  const goal={left:[-.24,1.2,-.25],right:[.24,1.2,-.25]},tip={left:0,right:0},roll={left:0,right:0}
  const at={left:goal.left.slice(),right:goal.right.slice()}
  const fix={left:[0,0,0],right:[0,0,0]}
  const off={left:[0,0,0,1],right:[0,0,0,1]},back=q=>[-q[0],-q[1],-q[2],q[3]]
  // Where the headset says the grip is, against where the device object was put.
  const settle=side=>{
    if(!player.sim)return
    const h=A.IN_HANDS+(side==='left'?0:A.HAND_STRIDE),b=player.sim.x.input,o=hands()[side]
    // An absent grip is zeroed in the input buffer. Keep the last real offset
    // so a reconnect doesn't move the emulated hand by the height of the room.
    if(!(b[h+A.HAND_TRACKED]&A.TRACKED_GRIP))return
    const g=h+A.HAND_GRIP
    fix[side]=[o.position.x-b[g],o.position.y-b[g+1],o.position.z-b[g+2]]
    const d=o.quaternion,k=b.subarray(g+3,g+7)
    if(Math.hypot(...k)>.9)off[side]=mul(back([d.x,d.y,d.z,d.w]),[...k])
  }
  const put=side=>{
    if(!player.sim)return
    const o=hands()[side],p=room(at[side]),f=fix[side]
    o.position.set(p[0]+f[0],p[1]+f[1],p[2]+f[2])
    // Fist upright, knuckles forward.
    if(headset.primaryInputMode==='hand')return
    const q=mul(mul(about(2,roll[side]),about(0,tip[side]+Math.PI/2)),back(off[side]))
    o.quaternion.set(...q)
  }
  let time=0,seen=performance.now()
  const tick=async()=>{
    for(const side of ['left','right'])put(side)
    await frame()
    const now=performance.now();time+=Math.min(100,now-seen);seen=now
    settle('left');settle('right')
  }
  const me=window.me={
    A,S,frame,state,at,goal,
    get step(){return state()[S.step]},
    /// What the game last heard from each controller, for finding out why a grab missed.
    grips(){return [0,1].map(i=>{const h=A.IN_HANDS+i*A.HAND_STRIDE;return [...player.sim.x.input.subarray(h,h+A.HAND_STRIDE)].map(x=>+x.toFixed(3))})},
    async rest(n=1){const end=time+n/90*1000;do await tick();while(time<end)},
    // Moves a hand there at arm speed. Lengths are in ninetieths of a second, whatever the display runs at.
    async move(side,x,y,z,frames=26){
      const from=at[side].slice(),start=time,span=frames/90*1000
      for(let u=0;u<1;){u=Math.min(1,(time-start+8)/span);const k=u*u*(3-2*u);at[side]=[x,y,z].map((v,j)=>from[j]+(v-from[j])*k);await tick()}
    },
    // Pulls something the whole world is fastened to, so the hand is moved in the room.
    async pull(side,dy,frames=26){
      const from=room(at[side])[1],start=time,span=frames/90*1000
      for(let u=0;u<1;){u=Math.min(1,(time-start+8)/span);at[side][1]=from+dy*u+state()[S.seatY];await tick()}
    },
    async tilt(side,a,frames=20){const from=roll[side],start=time;for(let u=0;u<1;){u=Math.min(1,(time-start+8)/(frames/90*1000));roll[side]=from+(a-from)*u;await tick()}},
    async grip(side,on=true){
      if(headset.primaryInputMode==='hand')headset.hands[side].updatePinchValue(on?1:0)
      else headset.controllers[side].updateButtonValue('squeeze',on?1:0)
      await me.rest(4)
    },
    async trigger(side,on=true){headset.controllers[side].updateButtonValue('trigger',on?1:0);await me.rest(4)},
    async stick(side,x,y,frames){headset.controllers[side].updateAxes('thumbstick',x,y);await me.rest(frames);headset.controllers[side].updateAxes('thumbstick',0,0);await me.rest(3)},
    // Walks with the left stick until it stands there, whichever way it is facing.
    async walkTo(x,z,close=.18,seconds=12){
      const end=time+seconds*1000,stick=(a,b)=>headset.controllers.left.updateAxes('thumbstick',a,b)
      while(time<end){
        const s=state(),dx=x-s[S.earX],dz=z-s[S.earZ],d=Math.hypot(dx,dz)
        if(d<close)break
        const [r,f]=turn(dx/d,dz/d,-s[S.look]),k=Math.min(1,.35+d)
        stick(r*k,f*k);await tick()
      }
      stick(0,0);await me.rest(10)
      const s=state();return Math.hypot(x-s[S.earX],z-s[S.earZ])<close*2
    },
    // Pushes a button on the counter flat-handed.
    async push(x,z,side=x<0?'left':'right'){
      await me.move(side,x,1.16,z+.05);await me.move(side,x,.985,z+.05,14);await me.rest(4);await me.move(side,x,1.2,z+.08,16)
    },
    async cup(){const s=state();return [s[S.cupX],s[S.cupY],s[S.tipX]]},
    async take(side){
      const d=side==='left'?-1:1
      await me.grip(side,false)
      let [x,y,z]=await me.cup()
      await me.move(side,x+.17*d,y+.03,z+.12);[x,y,z]=await me.cup();await me.move(side,x+.066*d,y,z,16);await me.grip(side,true)
    },
    // Throws whatever the hand holds at a spot, letting go on the way up.
    async toss(side,x,y=1.44,z=-1.26){
      const f=at[side].slice(),d=[x-f[0],y-f[1],z-f[2]],n=Math.hypot(...d),to=f.map((v,i)=>v+d[i]/n*.62)
      const swing=me.move(side,...to,24)
      const end=time+150;while(time<end)await frame()
      headset.controllers[side].updateButtonValue('squeeze',0);await swing
    },
    // Waits for the game, not for the clock.
    async until(test,seconds=20){
      const end=time+seconds*1000
      while(time<end){if(state()&&test(state()))return true;await tick().catch(()=>frame())}
      return false
    },
  }
  return true
})
