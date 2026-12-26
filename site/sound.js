import {band,Jukebox,songs} from './music.js'
import {Barkeep} from './barkeep.js'
import {barLines} from './catalog.js'
import {PHASE,S} from './protocol.js'
import {Foley} from './foley.js'

// Mirrors the event bits in game/round.blood. Prefer the specific contact over
// the old thump or clink, keeping the latter available when a clip is missing.
const effects=[
  // bit, sample, gain, minimum interval, replaces
  [131072,'cake-pass',.65,.55], [262144,'splat',.82,.22,2],
  [524288,'spare',.87,.48,8], [65536,'toast',.75,1.5,8],
  [1,'spill',.76,.27], [2,'thump',.78,.14], [4,'shatter',.8,.9],
  [8,'clink',.58,.12], [16,'fizz',.5,1.1], [32,'pour',.86,.52],
]
export const audioFiles=[...barLines.map(line=>line.clip),...effects.map(e=>e[1]),'glug',band.clip]
const jukebox=[-3.9,1.1,.92]
const fetchClip=name=>fetch(new URL('../assets/audio/'+name+'.mp3',import.meta.url))

// Several impacts can reach the ears before the compressor's attack, especially
// through HRTF. Pass quieter samples unchanged, then ease to a flat ±.82 peak.
function ceiling(ctx){
  const node=ctx.createWaveShaper(),curve=new Float32Array(1025)
  for(let i=0;i<curve.length;i++){
    const x=i/512-1,excess=Math.max(0,Math.abs(x)-.64)
    curve[i]=x-Math.sign(x)*excess*excess/.72
  }
  node.curve=curve
  return node
}

export class Sound {
  constructor(prefs){
    this.prefs=prefs
    this.voices=new Set()
    this.notes=new Set()
    this.samples={}
    this.last={}
    this.box=new Jukebox()
    this.calls=new Barkeep()
  }
  // On a direct ?play link, let the short welcome travel while the player
  // reads the rules. Only a player gesture unlocks Web Audio.
  prepare(){
    const p=this.prefs
    if(!this.ctx&&!p.silent&&p.volume&&p.voiceVolume)
      this.welcome??=fetchClip(barLines[0].clip).catch(()=>null)
  }
  unlock(){
    if(!window.AudioContext||this.prefs.silent)return
    if(!this.ctx){
      try{
        const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
        this.gain=ctx.createGain()
        const limit=ctx.createDynamicsCompressor()
        limit.threshold.value=-9;limit.ratio.value=8;limit.attack.value=.004;limit.release.value=.16
        this.gain.connect(limit).connect(ceiling(ctx)).connect(ctx.destination)
        for(const name of ['effects','score','speech']){
          this[name]=ctx.createGain()
          this[name].connect(this.gain)
        }
        this.radio=ctx.createGain()
        this.radio.gain.value=0
        this.tone_=ctx.createBiquadFilter()
        this.radio.connect(this.tone_).connect(this.score)
        this.set()
        this.ready=Promise.all(audioFiles.map(async name=>{
          try{
            const early=name===barLines[0].clip&&await this.welcome
            const response=early?.ok?early:await fetchClip(name)
            if(response.ok)this.samples[name]=await ctx.decodeAudioData(await response.arrayBuffer())
          }catch{/* Keep the signs, haptics and synthesized sounds. */}
          if(name===band.clip)this.bandLoaded=true
        }))
      }catch{return}
    }
    this.ctx.resume().catch(()=>{})
  }
  set(){
    if(!this.prefs.voiceVolume){
      this.welcomeDue=false
      this.bark?.stop();this.bark=null
    }
    if(!this.ctx)return
    const p=this.prefs,now=this.ctx.currentTime
    this.gain.gain.setTargetAtTime(p.silent?0:p.volume*.72,now,.006)
    this.speech.gain.setTargetAtTime(p.voiceVolume*.85,now,.006)
    this.effects.gain.setTargetAtTime(p.effectsVolume,now,.006)
    this.score.gain.setTargetAtTime(p.musicVolume,now,.006)
    if(p.silent||!p.volume)this.quiet()
  }
  slap(){this.prefs.music=(this.prefs.music+1)%(songs.length+1)}
  out(who){return this.xr&&this[who]?this[who].in:this.effects}
  // Something in the room to hear a sound from. Only a headset knows where the ears are.
  spot(ctx,level=1,out=this.effects){
    const p=ctx.createPanner(),g=ctx.createGain()
    p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=1;p.rolloffFactor=.8
    g.gain.value=level
    p.connect(g).connect(out)
    return {in:p,move(x,y,z){if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z}else p.setPosition(x,y,z)}}
  }
  listen(s,xr){
    const ctx=this.ctx
    if(this.xr!==xr){
      this.xr=xr
      if(xr)this.cup??=this.spot(ctx,1.3)
      this.foley?.hear(this.out('cup'))
    }
    if(!xr)return
    this.voice??=this.spot(ctx,1.3)
    this.cup.move(s[S.cupX],s[S.cupY],s[S.tipX])
    this.voice.move(s[S.buddyX],s[S.buddyY],s[S.buddyZ])
    const l=ctx.listener,fx=-Math.sin(s[S.look]),fz=-Math.cos(s[S.look])
    if(l.positionX){
      l.positionX.value=s[S.earX];l.positionY.value=s[S.earY];l.positionZ.value=s[S.earZ]
      l.forwardX.value=fx;l.forwardY.value=0;l.forwardZ.value=fz
    }else{l.setPosition(s[S.earX],s[S.earY],s[S.earZ]);l.setOrientation(fx,0,fz,0,1,0)}
  }
  // Keep the jukebox in the pub. In a round the band ducks under the barkeep
  // and holds its breath during Freeze, just like the other three tunes.
  music(s,room,live){
    const ctx=this.ctx,p=this.prefs
    if(!p.music||!p.musicVolume){this.box.stop();return}
    let pick=p.music-1
    const track=this.samples[band.clip]
    if(songs[pick]===band&&!track){
      if(!this.bandLoaded)return
      pick=0
    }
    const last=live&&s[S.limit]>12&&s[S.timer]<5.2&&s[S.timer]>0
    const freeze=live&&s[S.freeze]>0
    const level=songs[pick]===band ? .38 : .15
    this.radio.gain.setTargetAtTime(freeze?0:last?level*1.25:level,ctx.currentTime,freeze ? .012 : .12)
    this.tone_.frequency.setTargetAtTime(last?6500:songs[pick]===band?4900:2600,ctx.currentTime,.3)
    this.box.rate=last?1.16:1
    if(room&&this.xr&&!this.speaker){
      this.speaker=this.spot(ctx,1.05,this.score)
      this.speaker.move(...jukebox)
    }
    this.box.fed=performance.now()
    this.box.play(ctx,room&&this.xr?this.speaker.in:this.radio,pick,track)
  }
  follow(s,{room,xr,level}){
    const ctx=this.ctx,p=this.prefs,phase=s[S.phase]
    const live=phase===PHASE.live
    const before=this.calls.line,time=performance.now()/1000
    const line=this.calls.follow(s,room,time)
    const caption=p.captions?line:0
    // A direct launch can reach the first caption while the context resumes
    // or the MP3 decodes. Only this countdown can use that greeting.
    const welcome=line===1&&phase===PHASE.count&&!!ctx&&!p.silent&&p.volume>0&&p.voiceVolume>0&&
      (line!==before||this.welcomeDue)
    if(!ctx||ctx.state!=='running'||p.silent||!p.volume||phase===PHASE.paused||phase===PHASE.cinema){
      if(this.playing||this.box.pick>=0)this.quiet()
      this.welcomeDue=welcome
      return caption
    }
    // A fresh pour clears the previous drink's sounds without layering a
    // second copy of the tune over the one playing on the ready screen.
    if(this.xr!==xr)this.quiet()
    else if(this.round!==s[S.round])this.quiet(true)
    this.round=s[S.round]
    this.playing=true
    this.listen(s,xr)
    const now=ctx.currentTime
    this.welcomeDue=welcome
    if(line!==before||welcome){
      this.bark?.stop();this.bark=null
      const clip=barLines[line-1]?.clip
      if(clip&&p.voiceVolume&&this.samples[clip]){
        if(welcome&&line===before)this.calls.say(line,time)
        this.welcomeDue=false
        const source=this.bark=ctx.createBufferSource()
        source.buffer=this.samples[clip]
        source.connect(this.speech)
        source.onended=()=>{source.disconnect();if(this.bark===source)this.bark=null}
        source.start()
      }
    }
    const duck=!!this.bark
    this.score.gain.setTargetAtTime(p.musicVolume*(duck ? .32 : 1),now,!p.musicVolume ? .006 : duck ? .025 : .18)
    this.effects.gain.setTargetAtTime(p.effectsVolume*(duck ? .65 : 1),now,!p.effectsVolume ? .006 : duck ? .025 : .12)
    if(p.effectsVolume){
      this.foley??=new Foley(ctx,this.effects,this.out('cup'))
      this.foley.follow(s,S,{live,level,dt:Math.min(.1,Math.max(0,now-(this.then??now)))})
      // One short surge on the way up, without a stream of ticks at the rim.
      if(live&&!s[S.freeze]&&s[S.holder]<2&&s[S.edge]>.72&&this.edge<=.72&&!s[S.flow]&&
          !(s[S.sound]&524288)&&now-(this.last.spare??-10)>.45)
        this.sample('glug',.45,1.25)
      this.play(s[S.sound])
    }
    this.edge=s[S.edge];this.then=now
    this.music(s,room,live)
    clearTimeout(this.hush)
    // Stale motion should fade. A long draw must not cut off a line or
    // restart the band. Pause, blur, XR exit and mute silence the whole mix.
    this.hush=setTimeout(()=>this.foley?.quiet(),550)
    return caption
  }
  sample(name,level,wait){
    const ctx=this.ctx,buffer=this.samples[name]
    if(!buffer||this.voices.size>=8||ctx.currentTime-(this.last[name]??-10)<wait)return
    this.last[name]=ctx.currentTime
    const clip=ctx.createBufferSource(),gain=ctx.createGain()
    clip.buffer=buffer
    if(name!=='clink'&&name!=='toast')clip.playbackRate.value=.94+Math.random()*.12
    gain.gain.value=level*(.92+Math.random()*.12)
    clip.connect(gain).connect(this.out('cup'))
    clip.onended=()=>{this.voices.delete(clip);clip.disconnect();gain.disconnect()}
    this.voices.add(clip)
    clip.start()
  }
  play(mask){
    const ctx=this.ctx,p=this.prefs
    if(!mask||!ctx||ctx.state!=='running'||p.silent||!p.volume||!p.effectsVolume)return
    if(mask&64){
      if(this.bark||ctx.currentTime-(this.last.chat??-10)<.85)mask&=~64
      else this.last.chat=ctx.currentTime
    }
    if(mask&960)this.tones(mask)
    if(mask&0x1f800)this.foley?.play(mask)
    for(const [bit,name,level,wait,replaces] of effects){
      if(!(mask&bit)||!this.samples[name])continue
      this.sample(name,level,wait)
      if(replaces)mask&=~replaces
    }
  }
  // Buddy's voice, buttons and applause are drawn, not recorded. They cost nothing to load.
  note(at,from,to,length,level,type='triangle',who='voice'){
    const ctx=this.ctx,o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+at
    o.type=type
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+length)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+length)
    o.connect(g).connect(this.out(who))
    this.notes.add(o)
    o.onended=()=>{this.notes.delete(o);o.disconnect();g.disconnect()}
    o.start(t);o.stop(t+length+.02)
  }
  tones(mask){
    if(mask&64)for(let i=0;i<7;i++){const f=430+Math.random()*420;this.note(i*.085,f,f*(.75+Math.random()*.6),.075,.10,'square')}
    if(mask&128)[523,659,784,1047].forEach((f,i)=>this.note(i*.075,f,f*1.01,.24,.24))
    if(mask&256){this.note(0,210,120,.09,.5,'triangle','');this.note(.05,640,700,.08,.14,'triangle','')}
    if(mask&512)this.note(0,330,250,.06,.3,'triangle','')
  }
  quiet(keepMusic=false){
    clearTimeout(this.hush)
    this.welcomeDue=false
    this.playing=false
    this.bark?.stop();this.bark=null
    for(const set of [this.voices,this.notes]){
      for(const node of set)node.stop()
      set.clear()
    }
    if(!keepMusic)this.box.stop()
    this.foley?.quiet()
    this.edge=this.then=undefined
    this.last={}
  }
  stop(keepMusic=false){
    this.quiet(keepMusic)
    this.calls.reset()
    if(keepMusic)this.hush=setTimeout(()=>this.quiet(),550)
  }
}
