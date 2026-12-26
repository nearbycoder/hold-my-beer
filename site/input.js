import {K,MODE,PHASE,S} from './protocol.js'

const limit=(n,r=1)=>Math.max(-r,Math.min(r,n))
const moveKeys=['KeyA','KeyD','KeyW','KeyS','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyI','KeyJ','KeyK','KeyL']
const actions={Space:K.guard,KeyE:K.use,KeyQ:K.pass,KeyT:K.toss,KeyF:K.lend,ShiftLeft:K.brace,ShiftRight:K.brace,KeyG:K.grab,KeyX:K.release,
  Numpad0:K.guard,KeyU:K.guard,KeyO:K.use,KeyP:K.brace,KeyY:K.grab}
const motionKeys=new Set([...moveKeys,...Object.keys(actions)])
const clicks={KeyR:'restart',Escape:'pause',Enter:'enter',KeyH:'help',KeyV:'replay'}
export class Input {
  constructor(canvas,hud,command){
    this.canvas=canvas
    this.hud=hud
    this.command=command
    this.traces=new Map()
    this.held=new Set()
    this.axes=new Float32Array(8)
    this.sensors={x:0,y:0,active:false}
    this.gameButtons=0
    window.addEventListener('keydown',e=>this.key(e,true))
    window.addEventListener('keyup',e=>this.key(e,false))
    window.addEventListener('blur',()=>this.clear())
    for(const node of [canvas,hud]){
      node.addEventListener('contextmenu',e=>{if(this.enabled)e.preventDefault()})
      node.addEventListener('pointerdown',e=>this.down(e))
      node.addEventListener('pointermove',e=>this.move(e))
      for(const ev of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(ev,e=>this.traces.delete(e.pointerId))
    }
  }
  reset(sim){this.clear();this.sim=sim;this.origin=null;this.gameButtons=0}
  clear(){
    this.traces.clear()
    this.held.clear()
    this.axes.fill(0)
    if(this.sim){this.sim.pad[0]=0;this.sim.pad.fill(0,2,10);this.sim.pad[11]=0}
  }
  get phase(){return this.sim?.state[S.phase]}
  get enabled(){return this.sim&&!this.xr&&!document.querySelector('dialog[open]')}
  get active(){return this.enabled&&(this.phase===PHASE.count||this.phase===PHASE.live)}
  key(e,down){
    if(!down){this.held.delete(e.code);return}
    if(!this.enabled||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
    if((e.code==='Space'||e.code==='Enter')&&e.target.closest?.('button,a,input,select')&&!this.active)return
    if(clicks[e.code]){
      e.preventDefault()
      if(!e.repeat)this.command(clicks[e.code])
      return
    }
    if(!this.active||!motionKeys.has(e.code))return
    e.preventDefault()
    if(!this.held.has(e.code)&&actions[e.code])this.sim.request(actions[e.code])
    this.held.add(e.code)
  }
  down(e){
    if(!this.active)return
    const button=e.target.closest?.('[data-act]')
    if(!button&&e.currentTarget!==this.canvas)return
    e.preventDefault()
    const sim=this.sim
    let kind=button?.dataset.act??'tilt'
    if(!button){
      if(e.button===2)kind='guard'
      else if(e.button===1)kind='brace'
      else if(sim.config.mode===MODE.double && (e.clientX<innerWidth/2)===(sim.config.hand===1))kind='other'
      else if(e.pointerType==='touch'&&this.traces.size&&sim.config.mode===MODE.coop)kind='aim'
    }
    if(K[kind])sim.request(K[kind])
    if(kind==='tilt'&&e.shiftKey)kind='move'
    const trace={kind,x:e.clientX,y:e.clientY,dx:0,dy:0}
    this.traces.set(e.pointerId,trace)
    try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* the touch already ended */}
  }
  move(e){
    const p=this.traces.get(e.pointerId)
    if(!p)return
    const radius=Math.min(innerHeight,innerWidth)*.32
    // Move may have less than a thumb's width to the left or below it.
    const left=p.kind==='move'&&e.clientX<p.x?Math.min(radius,Math.max(12,p.x*.8)):radius
    p.dx=limit((e.clientX-p.x)/left,1.32)
    const down=p.kind==='move'&&e.clientY>p.y?Math.min(radius,Math.max(12,(innerHeight-p.y)*.8)):radius
    p.dy=limit((e.clientY-p.y)/down,1.32)
  }
  async enableSensor(){
    const sensor=window.DeviceOrientationEvent
    if(!sensor)throw new Error('Device tilt isn’t available in this browser.')
    if(typeof sensor.requestPermission==='function'&&await sensor.requestPermission()!=='granted')throw new Error('Device tilt permission was declined.')
    if(!this.listening){
      window.addEventListener('deviceorientation',e=>{
        if(e.gamma==null||e.beta==null||!this.sim?.config.tilt)return
        const a=(screen.orientation?.angle??0)*Math.PI/180
        if(!this.origin||this.origin.a!==a)this.origin={x:e.gamma,y:e.beta,a}
        const dx=e.gamma-this.origin.x,dy=e.beta-this.origin.y
        this.sensors.x=limit((Math.cos(a)*dx+Math.sin(a)*dy)*.01745)
        this.sensors.y=limit((-Math.sin(a)*dx+Math.cos(a)*dy)*.01745)
        this.sensors.active=true
      })
      this.listening=true
    }
    this.origin=null
  }
  sample(dt){
    if(!this.active)return
    const sim=this.sim,m=sim.config.mode
    const values=this.axes,k=this.held,pad=sim.pad
    values.fill(0)
    let hold=0,aim=false
    for(const code of k)hold|=actions[code]||0
    const keyAxis=(a,b)=>Number(k.has(a))-Number(k.has(b))
    const arrow=m===MODE.double?2:m===MODE.coop?6:0
    const range=m===MODE.coop?.96:.62
    values[arrow]=keyAxis('ArrowRight','ArrowLeft')*range
    values[arrow+1]=keyAxis('ArrowDown','ArrowUp')*range*(m===MODE.coop?-1:1)
    values[4]=keyAxis('KeyD','KeyA')*.92
    values[5]=keyAxis('KeyS','KeyW')*.84
    values[6]+=keyAxis('KeyL','KeyJ')*.72
    values[7]+=keyAxis('KeyI','KeyK')*.6
    if(values[6]||values[7])aim=true
    if(sim.config.tilt&&this.sensors.active){
      values[0]+=this.sensors.x
      values[1]+=this.sensors.y
    }
    for(const p of this.traces.values()){
      const axis=p.kind==='tilt'?0:p.kind==='other'?2:p.kind==='move'?4:p.kind==='aim'?6:-1
      if(axis<0){hold|=K[p.kind]||0;continue}
      if(axis===6)aim=true
      values[axis]+=p.dx
      values[axis+1]+=p.dy*(axis===6?-1:1)
    }
    // Standard mapping. In cooperative mode the gamepad belongs to the guard.
    const gp=navigator.getGamepads?.()?.[0]
    if(gp?.mapping==='standard'){
      const at=m===MODE.coop?6:0
      const dead=i=>Math.abs(gp.axes[i])>.12?gp.axes[i]:0
      values[at]+=dead(0)
      values[at+1]+=dead(1)*(at===6?-1:1)
      if(at===6)aim=true
      else{const j=m===MODE.double?2:4;values[j]+=dead(2);values[j+1]+=dead(3)}
      let mask=0
      for(let i=0;i<gp.buttons.length;i++)if(gp.buttons[i].pressed)mask|=gamepadMap[i]||0
      sim.request(mask&~this.gameButtons)
      this.gameButtons=mask
      hold|=mask
    }else this.gameButtons=0
    pad[0]=hold
    pad[11]=+aim
    const mix=1-Math.exp(-dt*11)
    for(let j=0;j<8;j++)pad[j+2]+=(limit(values[j],j<4?1.28:1)-pad[j+2])*mix
  }
}
const gamepadMap=[K.use,K.toss,K.pass,K.lend,K.brace,K.guard,K.grab,K.use,K.center,K.pause]
