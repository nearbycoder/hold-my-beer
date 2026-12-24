import {Input} from './input.js'
import {Headset,supportedModes} from './xr.js'
import {HUD} from './hud.js'
import {SpillClip} from './recorder.js'
import {brief,report,cinema,clipControls} from './report.js'
import {K,S,MODE,PHASE} from './protocol.js'
import {receipt,award,newParty,campaignMax,skip,canSkip} from './progress.js'
import {campaign} from './campaign.js'
import {icon} from './icons.js'
import {$,esc,toast,button,percentage} from './ui.js'

export class Player {
  constructor(app){
    this.app=app
    this.prefs=app.profile.prefs
    this.sound=app.sound
    this.screen=app.display
    this.field=$('#playfield')
    this.curtain=$('#curtain')
    this.bar=$('#session-bar')
    this.hud=new HUD($('#hud'))
    this.input=new Input(this.screen.canvas,this.hud.node,cmd=>this.command(cmd))
    this.headset=new Headset(this)
    this.clip=new SpillClip()
    this.support={}
    this.lastLevel=campaign.length-1
    this.liveFrame=this.frame.bind(this)
    this.last=0
    this.lastHaptic=0
    this.busy=false
    this.active=false
    this.batch=0
    supportedModes().then(result=>{this.support=result;if(this.phase===PHASE.ready)this.showPhase()}).catch(()=>{})
    this.field.addEventListener('click',e=>{
      const cmd=e.target.closest('[data-cmd]')?.dataset.cmd
      if(cmd)this.command(cmd)
    })
    window.addEventListener('blur',()=>{if(!this.input.xr)this.interrupt()})
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&!this.input.xr)this.interrupt();this.last=0})
    this.screen.canvas.addEventListener('webglcontextlost',()=>this.interrupt())
    this.screen.canvas.addEventListener('webglcontextrestored',()=>{this.last=0})
    window.addEventListener('resize',()=>{this.resize=true})
    if(!document.fullscreenEnabled)$('[data-cmd="full"]').hidden=true
  }
  get renderer(){return this.screen.renderer}
  get phase(){return this.sim?.state[S.phase]}
  async open(options,continuing=false){
    const batch=++this.batch
    this.app.dismiss()
    this.sound.unlock()
    this.app.preview.stop()
    cancelAnimationFrame(this.handle)
    this.clip.release()
    this.input.reset(null)
    this.sim=null
    this.result=null
    this.options={...options}
    this.phaseShown=null
    this.lastRound=-1
    this.busy=true
    this.hud.node.hidden=true
    this.bar.hidden=!!this.input.xr
    $('[data-cmd="pause"]',this.bar).hidden=true
    this.curtain.hidden=false
    this.curtain.className='loading'
    this.curtain.innerHTML='<div class="pouring"><img src="assets/art/mark.svg" alt=""><h3>Pouring…</h3></div>'
    if(!this.active){
      this.scroll=scrollY
      this.focus=document.activeElement
      this.active=true
      $('#home').hidden=true
      this.field.hidden=false
      document.body.classList.add('playing')
    }
    const cfg={...this.prefs,...options,preview:false}
    if(!continuing)this.party=[MODE.party,MODE.versus].includes(cfg.mode)?newParty(cfg,this.app.profile.names):null
    try{
      const sim=await this.screen.mount($('#game-view'),cfg)
      if(batch!==this.batch||!sim)return
      this.sim=sim
      this.input.reset(sim)
      this.field.classList.toggle('contrast',!!cfg.highContrast)
      this.field.style.setProperty('--vignette',cfg.vignette)
      this.busy=false;this.last=0
      this.qualityTime=this.slow=0
      this.showPhase()
      if(!this.input.xr)this.handle=requestAnimationFrame(this.liveFrame)
    }catch(e){if(batch===this.batch)this.error(e)}
  }
  async home(){
    this.batch++
    this.app.dismiss()
    if(this.headset.xr)await this.headset.end()
    cancelAnimationFrame(this.handle)
    this.sound.stop()
    this.active=false;this.busy=false
    this.input.reset(null)
    this.clip.release()
    this.screen.stop()
    this.sim=this.party=this.result=null
    this.field.hidden=true
    $('#home').hidden=false
    document.body.classList.remove('playing')
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
    this.app.refresh()
    this.focus?.focus({preventScroll:true})
    scrollTo({top:this.scroll||0,behavior:'instant'})
    this.app.preview.sync()
  }
  interrupt(){
    if(!this.sim)return
    if([PHASE.live,PHASE.count].includes(this.phase))this.sim.request(K.pause)
    this.input.clear()
  }
  onFlat(){
    this.input.xr=false
    this.last=0
    this.bar.hidden=false
    this.resize=true
    if(this.active&&this.sim){
      this.showPhase()
      cancelAnimationFrame(this.handle)
      this.handle=requestAnimationFrame(this.liveFrame)
    }
  }
  async command(cmd){
    const sim=this.sim,p=this.phase
    if(cmd==='home')return this.home()
    if(this.busy||!sim)return
    if(cmd==='enter')cmd=p===PHASE.ready?'start':p===PHASE.result?(this.party&&!this.party.done||this.result?.win?'next':'restart'):'pause'
    if(cmd==='pause'&&p===PHASE.cinema)cmd='replay'
    if(cmd==='pause'&&(p===PHASE.ready||p===PHASE.result))return this.home()
    switch(cmd){
      case 'full':
        try{
          if(document.fullscreenElement)await document.exitFullscreen()
          else await document.documentElement.requestFullscreen({navigationUI:'hide'})
        }catch{toast('Full screen is unavailable in this browser.')}
        break
      case 'start':
        this.sound.unlock()
        if(sim.config.tilt)try{await this.input.enableSensor()}catch(e){toast(e.message+' Drag to play.')}
        if(this.sim===sim){this.input.clear();sim.start()}
        break
      case 'pause':
        if(p===PHASE.live||p===PHASE.count||p===PHASE.paused){
          this.input.clear();this.input.origin=null;sim.request(K.pause)
        }
        break
      case 'restart':
        if(this.party?.done)return this.open(this.options)
        if(this.party&&p===PHASE.result)return this.next()
        this.input.clear();this.clip.release();sim.pad[10]=-1;sim.pad[20]=0;sim.request(K.again);break
      case 'next':if(p===PHASE.result)return this.next();break
      case 'skip':{
        const profile=this.app.profile
        if(!this.result||!canSkip(profile,this.result))return
        skip(profile,this.result.level)
        this.app.save()
        return this.open({...this.options,level:campaignMax(profile)})
      }
      case 'replay':case 'record':
        if(p!==PHASE.result&&p!==PHASE.cinema)return
        if(cmd==='record'&&!this.clip.begin(this.screen.canvas)){toast('Recording is unavailable here. Replay still works.');return}
        sim.pad[10]=-1;sim.pad[20]=0;sim.request(K.replay);break
      case 'download':this.clip.download();break
      case 'share':try{await this.clip.share()}catch(e){if(e.name!=='AbortError')toast('Save the clip to share from your files.')}break
      case 'cut':{
        const view=sim.pad[20]=(sim.pad[20]+1)%4
        $('[data-cmd="cut"]',this.field).innerHTML=icon('movie')+['Auto','Side','Top','Low'][view]
        break
      }
      case 'freeze':{
        if(this.clip.active)return
        sim.pad[10]=sim.pad[10]<0?sim.state[S.replay]:-1
        $('[data-cmd="freeze"]',this.field).innerHTML=icon(sim.pad[10]<0?'pause':'play')
        break
      }
      case 'ar':case 'vr':{
        this.sound.unlock()
        this.input.clear()
        this.input.xr=true
        cancelAnimationFrame(this.handle)
        this.bar.hidden=true
        try{await this.headset.enter(cmd==='ar')}
        catch(e){this.onFlat();toast(e.message)}
        break
      }
      case 'submit':this.app.open('submit');break
      case 'help':case 'settings':case 'modes':case 'setup':
        this.interrupt()
        this.app.open(cmd==='help'?'controls':cmd,this.options)
        break
    }
  }
  next(){
    const c=this.sim.config
    if(this.party){
      if(this.party.done)return this.home()
      return this.open(this.options,true)
    }
    if(c.mode===MODE.campaign&&c.level===this.lastLevel)return this.home()
    if(c.mode===MODE.daily||c.mode===MODE.endless)return this.open(this.options)
    const level=c.mode===MODE.campaign?Math.min(c.level+1,campaignMax(this.app.profile)):(c.level+1)%campaign.length
    return this.open({...this.options,level})
  }
  showPhase(){
    const p=this.phase
    if(p==null)return
    const sim=this.sim
    this.phaseShown=p
    const live=p===PHASE.live||p===PHASE.count
    this.hud.node.hidden=!live
    this.curtain.hidden=live
    this.curtain.className=['ready','count','live','result','cinema','paused'][p]
    this.bar.hidden=!!this.input.xr||p===PHASE.cinema
    $('[data-cmd="pause"]',this.bar).hidden=!live
    this.field.classList.toggle('live',live)
    if(live){
      if(p===PHASE.count||!this.hud.cfg||this.hud.cfg!==sim.config)this.hud.show(sim.config)
      if(p===PHASE.count){this.result=null;this.awards=null;this.clip.release()}
      if(!this.input.xr)this.screen.canvas.focus({preventScroll:true})
    }else if(p===PHASE.ready||p===PHASE.paused){
      this.curtain.innerHTML=brief(this,p===PHASE.paused)
    }else if(p===PHASE.result){
      this.input.clear()
      this.hasReplay=sim.state[S.frameCost]>0
      if(this.lastRound!==sim.state[S.round]){
        this.lastRound=sim.state[S.round]
        const r=this.result=receipt(sim.config,sim.state,this.party?.current)
        this.party?.finish(r)
        this.awards=award(this.app.profile,r)
        this.app.save()
      }
      sim.pad[20]=0
      this.curtain.innerHTML=report(this)
      if(this.clip.active)this.clip.finish().then(ok=>{
        const buttons=$('#clip-actions')
        if(!ok||!buttons){if(this.sim===sim&&!ok)toast('Clip recording failed in this browser.');return}
        buttons.innerHTML=clipControls(this)
      })
    }else if(p===PHASE.cinema){
      this.curtain.innerHTML=cinema(this)
      const seek=this.seek=$('#seek')
      this.scrubbing=false
      seek.onpointerdown=()=>{this.scrubbing=true;this.frozen=sim.pad[10]>=0}
      seek.oninput=()=>{sim.pad[10]=+seek.value/1000}
      seek.onchange=()=>{this.scrubbing=false;if(!this.frozen)sim.pad[10]=-1}
      if(this.clip.active)$('[data-cmd="freeze"]').disabled=true
    }
  }
  afterFrame(now,xr){
    const sim=this.sim,s=sim.state,p=s[S.phase]
    this.sound.play(s[S.sound])
    if(s[S.next]===K.next&&!this.busy){this.next();return}
    if(p!==this.phaseShown)this.showPhase()
    if(xr)return
    if(p===PHASE.live||p===PHASE.count)this.hud.update(now,s,sim.pad)
    if(p===PHASE.cinema){
      if(!this.scrubbing)this.seek.value=Math.round(s[S.replay]*1000)
      $('#playback-pct').textContent=percentage(s[S.total])
    }
    if(p===PHASE.live&&this.prefs.haptic&&s[S.buzz]>.7&&now-this.lastHaptic>170){
      this.lastHaptic=now
      if(navigator.userActivation?.hasBeenActive)navigator.vibrate?.(24)
    }
  }
  frame(now){
    if(!this.active||this.input.xr||!this.sim)return
    this.handle=requestAnimationFrame(this.liveFrame)
    if(document.hidden||this.renderer.lost){this.last=0;return}
    const delta=this.last?Math.max(0,(now-this.last)/1000):0
    const p=this.phase
    if(this.last&&delta<(p===PHASE.paused?1/12:p===PHASE.result||p===PHASE.ready?1/32:1/122))return
    this.last=now
    const dt=Math.min(.1,delta)
    try{
      if(this.resize){this.screen.resize();this.resize=false}
      if(p===PHASE.live&&dt>.001){
        this.slow+=dt>.029?1:-.4
        this.slow=Math.max(0,this.slow)
        if(this.slow>28&&this.screen.resolution>.61){
          this.screen.resolution=Math.max(.6,this.screen.resolution-.12)
          this.resize=true;this.slow=0
        }
      }
      this.input.sample(dt)
      this.sim.pad[19]=this.screen.resolution<.76?.5:1
      this.sim.step(dt,this.screen.aspect)
      this.screen.draw()
      this.afterFrame(now,false)
    }catch(e){this.error(e)}
  }
  error(e){
    console.error(e)
    cancelAnimationFrame(this.handle)
    this.busy=false
    this.hud.node.hidden=true
    this.curtain.hidden=false
    this.curtain.className='ready'
    this.curtain.innerHTML='<div class="brief"><h2>Tap’s jammed</h2><p>'+esc(e.message)+'</p>'+button('home','Back home','back')+'</div>'
  }
}
