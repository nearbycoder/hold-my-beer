import {Jukebox,tunes} from './music.js'
const clips=['spill','thump','shatter','clink','fizz','pour']
const levels=[.76,.78,.8,.58,.5,.86]
const waits=[.27,.14,.9,.12,1.1,.52]
// Where the jukebox stands in the pub. It has to match JUKE in game/toys.blood.
const jukebox=[-3.9,1.1,.92]
// Clips are project assets. Voices, buttons and music are synthesised.
export class Sound {
  constructor(prefs){
    this.prefs=prefs
    this.voices=new Set()
    this.samples=[]
    this.last=clips.map(()=>-10)
    this.box=new Jukebox()
  }
  // Something in the room to hear a sound from. Only a headset knows where the ears are.
  spot(ctx,level=1){
    const p=ctx.createPanner(),g=ctx.createGain()
    p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=1;p.rolloffFactor=.8
    g.gain.value=level
    p.connect(g).connect(this.gain)
    return {in:p,move(x,y,z){if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z}else p.setPosition(x,y,z)}}
  }
  // Called with every frame's state. The music stops on its own when the frames do.
  follow(s,S,{room,xr}){
    const ctx=this.ctx
    if(!ctx)return
    this.xr=xr
    if(xr){
      this.cup??=this.spot(ctx,1.3);this.voice??=this.spot(ctx,1.3)
      this.cup.move(s[S.cupX],s[S.cupY],s[S.tipX])
      this.voice.move(s[S.buddyX],s[S.buddyY],s[S.buddyZ])
      const l=ctx.listener,fx=-Math.sin(s[S.look]),fz=-Math.cos(s[S.look])
      if(l.positionX){
        l.positionX.value=s[S.earX];l.positionY.value=s[S.earY];l.positionZ.value=s[S.earZ]
        l.forwardX.value=fx;l.forwardY.value=0;l.forwardZ.value=fz
      }else{l.setPosition(s[S.earX],s[S.earY],s[S.earZ]);l.setOrientation(fx,0,fz,0,1,0)}
    }
    if(this.prefs.silent||!this.prefs.music){this.box.stop();return}
    if(!this.radio){
      this.radio=ctx.createGain();this.radio.gain.value=.15
      const q=ctx.createBiquadFilter();q.frequency.value=2600
      this.radio.connect(q).connect(this.gain)
    }
    if(room&&xr&&!this.speaker){this.speaker=this.spot(ctx,.85);this.speaker.move(...jukebox)}
    this.box.fed=performance.now()
    this.box.play(ctx,room&&xr?this.speaker.in:this.radio,this.prefs.music-1)
  }
  // Slapping the jukebox: the next tune, and silence after the last one.
  slap(){this.prefs.music=(this.prefs.music+1)%(tunes.length+1)}
  out(who){return this.xr&&this[who]?this[who].in:this.gain}
  set(){
    if(this.gain)this.gain.gain.value=this.prefs.silent?0:this.prefs.volume*.72
  }
  unlock(){
    if(!window.AudioContext||this.prefs.silent)return
    if(!this.ctx){
      try{
        const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
        this.gain=ctx.createGain()
        this.gain.connect(ctx.destination)
        this.set()
        this.ready=Promise.all(clips.map(async(name,i)=>{
          try{
            const response=await fetch(new URL('../assets/audio/'+name+'.mp3',import.meta.url))
            if(response.ok)this.samples[i]=await ctx.decodeAudioData(await response.arrayBuffer())
          }catch{/* The HUD and haptics still operate offline without clips. */}
        }))
      }catch{return}
    }
    this.ctx.resume().catch(()=>{})
  }
  play(mask){
    const ctx=this.ctx
    if(!mask||!ctx||this.prefs.silent)return
    if(mask>63)this.tones(mask)
    for(let i=0;i<clips.length;i++){
      if(!(mask&(1<<i))||!this.samples[i]||ctx.currentTime-this.last[i]<waits[i])continue
      if(this.voices.size>=8)break
      this.last[i]=ctx.currentTime
      const clip=ctx.createBufferSource(),gain=ctx.createGain()
      clip.buffer=this.samples[i]
      gain.gain.value=levels[i]
      clip.connect(gain).connect(this.out('cup'))
      clip.onended=()=>{this.voices.delete(clip);clip.disconnect();gain.disconnect()}
      this.voices.add(clip)
      clip.start()
    }
  }
  // Buddy's voice, buttons and applause are drawn, not recorded. They cost nothing to load.
  note(at,from,to,length,level,type='triangle',who='voice'){
    const ctx=this.ctx,o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+at
    o.type=type
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+length)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+length)
    o.connect(g).connect(this.out(who))
    o.onended=()=>{o.disconnect();g.disconnect()}
    o.start(t);o.stop(t+length+.02)
  }
  tones(mask){
    if(mask&64)for(let i=0;i<7;i++){const f=430+Math.random()*420;this.note(i*.085,f,f*(.75+Math.random()*.6),.075,.10,'square')}
    if(mask&128)[523,659,784,1047].forEach((f,i)=>this.note(i*.075,f,f*1.01,.24,.24))
    if(mask&256){this.note(0,210,120,.09,.5,'triangle','');this.note(.05,640,700,.08,.14,'triangle','')}
    if(mask&512)this.note(0,330,250,.06,.3,'triangle','')
  }
  stop(){for(const node of this.voices)node.stop();this.voices.clear();this.box.stop()}
}
