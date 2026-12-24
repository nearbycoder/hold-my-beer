import {openSession,supportedModes} from '../host/xr/session.js'
import {createXRInput} from '../host/xr/input.js'
import {createQuality} from '../host/xr/adapt.js'
import * as A from '../host/abi.js'
import {K,MODE,PHASE,S} from './protocol.js'

export {supportedModes}

// This module never stores images, room geometry, hand poses or device identifiers.
// The reference-space transform is only retained for the duration of the session.
const inside=(head,x,y,z)=>{
  const d=Math.hypot(head.x-x,head.z-z)
  return d>.23&&d<.81&&head.y-y>.24&&head.y-y<.93
}
export function tabletop(frame,pose,space,source,sim) {
  const input=sim.x.input,p=sim.pad
  const eye=pose.transform.position,m=pose.transform.matrix
  p[17]=1;p[21]=0
  // Permit upward-facing surfaces at seated reach. Ignore walls and remote floors.
  if(source){
    for(const hit of frame.getHitTestResults(source)){
      const t=hit.getPose(space)?.transform
      if(!t||t.matrix[5]<.91)continue
      const {x,y,z}=t.position
      if(!inside(eye,x,y,z))continue
      p[14]=x;p[15]=y;p[16]=z;return
    }
  }
  for(let i=0;i<input[A.IN_PLANE_COUNT];i++){
    const b=A.IN_PLANES+i*A.PLANE_STRIDE
    const x=input[b],y=input[b+1],z=input[b+2]
    if(input[b+9]!==4||!inside(eye,x,y,z)||Math.min(input[b+7],input[b+8])<.15)continue
    const ahead=(eye.x-x)*m[8]+(eye.z-z)*m[10]
    if(ahead<.17)continue
    p[14]=x;p[15]=y;p[16]=z;return
  }
  // No surface permission or no usable hit. The amber ring is a virtual plane.
  const d=.51/Math.max(.015,Math.hypot(m[8],m[10]))
  p[14]=eye.x-m[8]*d
  p[15]=eye.y-.603
  p[16]=eye.z-m[10]*d
  p[21]=1
}

export class Headset {
  constructor(owner){this.owner=owner;this.lastPulse=[0,0];this.nextFrame=this.frame.bind(this)}
  async enter(ar){
    const game=this.owner
    const session=await openSession({
      mode:ar?'immersive-ar':'immersive-vr',wants:game.sim.x.wants,renderer:game.renderer,
      targetHz:90,features:ar?['hit-test']:[],
      onEnd:()=>this.leave(),
      onVisibility:visible=>{if(!visible)game.interrupt();this.last=0}
    })
    this.xr=session
    this.ar=ar
    this.input=createXRInput(session.session,session.space,session)
    this.quality=createQuality(session,game.renderer)
    if(game.sim.config.cheap)this.quality.use(1,90)
    this.last=0
    this.place=false
    this.held=false
    this.source=null
    this.center=false
    session.space.addEventListener?.('reset',()=>{game.interrupt();this.center=true})
    if(ar){
      session.session.addEventListener('selectstart',()=>{this.place=true})
      if(session.session.requestHitTestSource&&session.features.has('hit-test')){
        this.acquireSurface(session).catch(()=>{})
      }
    }
    session.session.requestAnimationFrame(this.nextFrame)
  }
  async acquireSurface(xr){
    const viewer=await xr.session.requestReferenceSpace('viewer')
    const source=await xr.session.requestHitTestSource({space:viewer})
    if(xr.ended)source.cancel()
    else this.source=source
  }
  frame(now,frame){
    const xr=this.xr,game=this.owner,sim=game.sim
    if(!xr||xr.ended)return
    if(!sim||!xr.visible){this.last=0;xr.session.requestAnimationFrame(this.nextFrame);return}
    try{
      const pose=frame.getViewerPose(xr.space)
      if(pose){
        const dt=this.last?Math.min(.1,Math.max(0,(now-this.last)*.001)):0
        this.last=now
        this.quality.update(now,pose)
        const b=sim.x.input
        this.input.write(frame,pose,b)
        if(this.center){sim.request(K.center);this.center=false}
        if(this.ar&&!sim.state[S.ar]){
          tabletop(frame,pose,xr.space,this.source,sim)
          const pressed=!!((b[A.IN_HANDS+A.HAND_BUTTONS]|b[A.IN_HANDS+A.HAND_STRIDE+A.HAND_BUTTONS])&(A.BTN_TRIGGER|A.BTN_SQUEEZE))
          if(this.place||(pressed&&!this.held))sim.pad[18]=1
          this.held=pressed
        }
        this.place=false
        sim.pad[19]=this.quality.scale<.84?.5:1
        const s=sim.step(dt,1,true)
        // Only the hand it happened to feels it.
        if(game.prefs.haptic)for(const h of [0,1]){
          const buzz=s[S.buzzLeft+h]
          if(buzz<=0||now-this.lastPulse[h]<=45)continue
          this.input.pulse(h,Math.min(1,buzz),buzz>.62?70:32)
          this.lastPulse[h]=now
        }
        if(sim.config.mode===MODE.pub&&s[S.pick]!==this.shown){this.shown=s[S.pick];game.screen.poster(this.shown)}
        sim.sync(game.renderer)
        game.renderer.drawXR(sim.x,frame,pose)
        game.afterFrame(now,true)
      }else{
        if(this.last&&now-this.last>300){game.interrupt();this.last=0}
      }
    }catch(error){this.end();game.error(error);return}
    if(!xr.ended)xr.session.requestAnimationFrame(this.nextFrame)
  }
  end(){return this.xr?.end()}
  leave(){
    const game=this.owner,sim=game.sim
    if(sim){
      this.input?.clear(sim.x.input)
      sim.x.input[A.IN_BLEND]=0
      sim.pad[17]=0;sim.pad[21]=0
      if([PHASE.live,PHASE.count].includes(sim.state[S.phase]))game.interrupt()
    }
    this.source=null
    this.xr=null
    game.onFlat()
  }
}
