const clips=['spill','thump','shatter','clink','fizz','pour']
const levels=[.76,.78,.8,.58,.5,.86]
const waits=[.27,.14,.9,.12,1.1,.52]
// All playback uses project assets. The mixer only controls the existing clips.
export class Sound {
  constructor(prefs){
    this.prefs=prefs
    this.voices=new Set()
    this.samples=[]
    this.last=clips.map(()=>-10)
  }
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
    for(let i=0;i<clips.length;i++){
      if(!(mask&(1<<i))||!this.samples[i]||ctx.currentTime-this.last[i]<waits[i])continue
      if(this.voices.size>=8)break
      this.last[i]=ctx.currentTime
      const clip=ctx.createBufferSource(),gain=ctx.createGain()
      clip.buffer=this.samples[i]
      gain.gain.value=levels[i]
      clip.connect(gain).connect(this.gain)
      clip.onended=()=>{this.voices.delete(clip);clip.disconnect();gain.disconnect()}
      this.voices.add(clip)
      clip.start()
    }
  }
  stop(){for(const node of this.voices)node.stop();this.voices.clear()}
}
