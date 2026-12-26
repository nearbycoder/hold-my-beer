import * as abi from '../host/abi.js'
import {Experience,compile} from '../host/core.js'
import {configure,makePad,S,K,PHASE,WORDS} from './protocol.js'
import {glasses} from './catalog.js'

let modulePromise
export function loadGame() {
  return modulePromise ??= compile(fetch(new URL('./tap.wasm',import.meta.url))).catch(e=>{modulePromise=null;throw e})
}

// A spectator camera only. This never runs inside an immersive session.
export function writeView(b, aspect, x=0,y=1.55,z=0,yaw=0,pitch=-.20944,fov=1.0821) {
  const h=abi.IN_HEAD,v=abi.IN_VIEWS,m=v+16
  const sy=Math.sin(yaw/2),cy=Math.cos(yaw/2),sx=Math.sin(pitch/2),cx=Math.cos(pitch/2)
  b[abi.IN_MODE]=abi.MODE_FLAT
  b[abi.IN_VIEW_COUNT]=1
  b[abi.IN_BEAT]=abi.NO_BEAT
  b[h]=x;b[h+1]=y;b[h+2]=z
  b[h+3]=cy*sx;b[h+4]=sy*cx;b[h+5]=-sy*sx;b[h+6]=cy*cx
  const sn=Math.sin(yaw),cs=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  const ux=sn*sp,uz=cs*sp,bx=sn*cp,bz=cs*cp
  b[v]=cs;b[v+1]=ux;b[v+2]=bx;b[v+3]=0
  b[v+4]=0;b[v+5]=cp;b[v+6]=-sp;b[v+7]=0
  b[v+8]=-sn;b[v+9]=uz;b[v+10]=bz;b[v+11]=0
  b[v+12]=-(cs*x-sn*z);b[v+13]=-(ux*x+cp*y+uz*z);b[v+14]=-(bx*x-sp*y+bz*z);b[v+15]=1
  b.fill(0,m,m+16)
  const near=.026,far=115,lens=1/Math.tan(fov/2)
  b[m]=lens/aspect;b[m+5]=lens
  b[m+10]=(far+near)/(near-far);b[m+11]=-1;b[m+14]=(2*far*near)/(near-far)
}

export function lookAt(b,aspect,x,y,z,tx,ty,tz,fov){
  const dx=tx-x,dy=ty-y,dz=tz-z
  writeView(b,aspect,x,y,z,Math.atan2(-dx,-dz),Math.atan2(dy,Math.hypot(dx,dz)),fov)
}

export class Simulation {
  constructor(module,options={}) {
    this.module=module
    this.config=configure(options)
    this.x=Experience.of(module,this.config.data)
    this.pad=makePad()
    this.state=new Float32Array(WORDS.state)
    this.seconds=0
    this.refresh()
  }
  refresh() {
    const x=this.x
    if(this.buffer===x.buffer)return
    this.buffer=x.buffer
    // Reserved portion beyond the first 64 scratch words used by mesh sync.
    this.mail=new Float32Array(x.buffer,x.at.scratch+256,WORDS.pad+WORDS.state)
    this.snapshot=this.mail.subarray(WORDS.pad)
  }
  camera(aspect) {
    const b=this.x.input,s=this.state
    const phone=aspect<.92
    const fov=(phone?1.28:1.0821)/this.pad[12]
    const shot=this.pad[20]
    if(s[S.phase]===PHASE.cinema || (shot>=1&&shot<=3)){
      const cut=shot>=1&&shot<=3?shot:s[S.replay]<.38?1:s[S.replay]<.76?2:3
      const x=s[S.cupX],y=s[S.cupY]||1.37,z=s[S.tipX]||-.47
      const arc=s[S.replay]*.18
      if(cut===1) lookAt(b,aspect,-.26-arc,1.57,-.15,x,y,z,phone?1.13:.93)
      else if(cut===2) lookAt(b,aspect,.08,1.79,-.27,x,y,z,phone?1.12:.91)
      else{
        // Low and across from the drinking arm, so the sleeve never hides the glass.
        const side=this.config.hand===0?-1:1
        lookAt(b,aspect,x-side*(.37-arc*.4),y-.13,z+.21,x,y+.025,z,phone?1.2:.98)
      }
    } else if (this.config.preview) {
      const g=glasses[this.config.glass]
      const extent=Math.max(g.height+g.stem,g.rim*2.18,g.belly*2.3)
      const fov=Math.max(.235,Math.min(1.23,Math.atan(extent*.00202)*2))
      const center=(.18-.19*g.center)*g.height-.32*g.stem
      const x=s[S.cupX]||.057,y=(s[S.cupY]||1.374)+center*.001
      lookAt(b,aspect,x-.071,y+.102,-.129,x,y,s[S.tipX]||-.472,fov)
    } else if(this.config.mini) {
      writeView(b,aspect,0,1.55,phone?.13:.07,0,-.51,fov)
    } else {
      // Leave room to dodge with both hands on a narrow phone. The view
      // depends only on the viewport, never on a throw or the player's motion.
      const back=phone?Math.max(.064,.375/Math.max(.4,aspect)-.48):0
      writeView(b,aspect,0,1.55,back,0,-.20944,fov)
    }
  }
  step(dt,aspect=16/9,tracked=false) {
    const x=this.x
    this.pad[13]=aspect
    if(!tracked)this.camera(aspect)
    this.seconds+=dt
    x.input[abi.IN_TIME]=this.seconds
    x.input[abi.IN_DT]=dt
    this.refresh()
    this.mail.set(this.pad)
    x.e.beer_pad(x.h,x.at.scratch+256,WORDS.pad)
    this.pad[1]=0
    this.pad[18]=0
    x.frame()
    this.refresh()
    x.e.beer_status(x.h,x.at.scratch+256+4*WORDS.pad,WORDS.state)
    this.state.set(this.snapshot)
    return this.state
  }
  request(key){this.pad[1]|=key}
  start(immediate=false){if(immediate)this.pad[20]=9;this.request(K.play)}
  sync(renderer){
    this.x.sync(renderer)
    renderer.begin(this.x)
  }
  dispose(){this.x.free()}
}

