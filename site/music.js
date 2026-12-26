// Keep the three oscillator tunes in their original slots for saved profiles.
// Steps are sixteenths. A lead is scale steps above the chord, and '.' is a rest.
export const tunes=[
  {name:'Last Orders',bpm:112,swing:.16,roots:[48,53,45,50,48,53,43,48],minor:[0,0,1,1,0,0,0,0],
    bass:'0.0.4.0.0.7.4.2.',lead:['0.2.4...7.4.2...','4...7.9.7...4...','2.4.2.0...2.4...','4.2...1...4.....'],kick:'x...x...x...x.x.',snap:'....x.......x...',hat:'x.xxx.x.x.xxx.x.'},
  {name:'Barrel Roll',bpm:138,swing:0,roots:[45,45,41,43,45,45,41,40],minor:[1,1,0,0,1,1,0,0],
    bass:'0.00..0.0.00..7.',lead:['7..7..9.7..4....','4..4..7.4..2....','9..7..4.2..4..7.','4...2...4...8...'],kick:'x..x..x.x..x..x.',snap:'....x.......x..x',hat:'x.x.x.x.x.x.x.x.'},
  {name:'Slow Pour',bpm:84,swing:.22,roots:[50,43,48,45,50,43,48,48],minor:[1,0,0,1,1,0,0,0],
    bass:'0.....4.0...2...',lead:['4.....7...4.....','....2...4.....7.','9.....7.....4...','2...4...........'],kick:'x.......x.x.....',snap:'....x.......x...',hat:'x...x...x...x..x'},
]
// Sixteen 4/4 bars. Both loop points are inside the file, clear of MP3 padding.
export const band={name:'Loose Tap Swing',clip:'loose-tap-swing',start:.25,end:32.25}
export const songs=[...tunes,band]
const major=[0,2,4,5,7,9,11],natural=[0,2,3,5,7,8,10]
export const pitch=(root,minor,step)=>root+12*Math.floor(step/7)+(minor?natural:major)[step%7]
const hertz=n=>440*2**((n-69)/12)

export class Jukebox {
  constructor(){this.pick=-1;this.step=0}
  // `out` is where the music goes: a panner in the pub, a quiet filter during a round.
  play(ctx,out,pick,buffer){
    if(this.ctx===ctx&&this.pick===pick&&this.out){
      // Take the tune with you from the physical speaker to the round.
      if(this.dest!==out){
        this.out.disconnect()
        this.out.connect(out)
        this.dest=out
      }
      return
    }
    this.stop()
    this.ctx=ctx;this.dest=out;this.pick=pick
    // A short fade also silences notes already scheduled by the sequencer.
    this.out=ctx.createGain()
    this.out.connect(out)
    if(songs[pick]===band&&buffer){
      const source=this.loop=ctx.createBufferSource()
      source.buffer=buffer
      source.loop=true;source.loopStart=band.start;source.loopEnd=band.end
      source.connect(this.out)
      source.onended=()=>source.disconnect()
      source.start()
      return
    }
    if(!tunes[pick])return
    this.step=0
    this.next=ctx.currentTime+.08
    this.timer=setInterval(()=>this.fill(),90)
  }
  stop(){
    clearInterval(this.timer);this.timer=null;this.pick=-1
    if(!this.out)return
    const now=this.ctx.currentTime
    this.out.gain.setTargetAtTime(0,now,.006)
    this.loop?.stop(now+.035)
    this.loop=this.out=this.dest=null
  }
  fill(){
    const {ctx}=this,t=tunes[this.pick]
    if(ctx.state!=='running'||performance.now()-(this.fed??0)>600)return
    // After a pause, carry on from now instead of catching up all at once.
    if(this.next<ctx.currentTime-.2)this.next=ctx.currentTime+.05
    const length=60/t.bpm/4/(this.rate??1)
    while(this.next<ctx.currentTime+.32){
      const s=this.step,i=s%16,bar=Math.floor(s/16)%8
      const at=this.next+(i%2?t.swing*length:0)
      const root=t.roots[bar],minor=t.minor[bar]
      if(t.bass[i]!=='.')this.tone(at,hertz(pitch(root-12,minor,+t.bass[i])),length*1.7,.30,'triangle')
      // The tune sits out the first time round.
      const lead=t.lead[bar%4][i]
      if(lead!=='.'&&s%256>=64)this.tone(at,hertz(pitch(root+12,minor,+lead)),length*2.2,.085,'square',1700)
      if(i%8===4)for(const k of [0,2,4])this.tone(at,hertz(pitch(root,minor,k)),length*1.5,.055,'sawtooth',1300)
      if(t.kick[i]==='x')this.thud(at)
      if(t.snap[i]==='x')this.hiss(at,.11,.17,1500)
      if(t.hat[i]==='x')this.hiss(at,.035,.05,6500)
      this.step++
      this.next+=length
    }
  }
  tone(at,f,length,level,type,cut){
    const {ctx}=this,o=ctx.createOscillator(),g=ctx.createGain()
    o.type=type;o.frequency.value=f
    g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(level,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+length)
    let end=g
    if(cut){const q=ctx.createBiquadFilter();q.frequency.value=cut;g.connect(q);end=q}
    o.connect(g);end.connect(this.out)
    o.onended=()=>{o.disconnect();g.disconnect();if(end!==g)end.disconnect()}
    o.start(at);o.stop(at+length+.02)
  }
  thud(at){
    const {ctx}=this,o=ctx.createOscillator(),g=ctx.createGain()
    o.frequency.setValueAtTime(132,at);o.frequency.exponentialRampToValueAtTime(44,at+.12)
    g.gain.setValueAtTime(.5,at);g.gain.exponentialRampToValueAtTime(.0001,at+.16)
    o.connect(g).connect(this.out);o.onended=()=>{o.disconnect();g.disconnect()}
    o.start(at);o.stop(at+.18)
  }
  hiss(at,length,level,low){
    const {ctx}=this
    if(!this.noise||this.noise.sampleRate!==ctx.sampleRate){
      this.noise=ctx.createBuffer(1,ctx.sampleRate*.25,ctx.sampleRate)
      const d=this.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
    }
    const b=ctx.createBufferSource(),q=ctx.createBiquadFilter(),g=ctx.createGain()
    b.buffer=this.noise;q.type='highpass';q.frequency.value=low
    g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.0001,at+length)
    b.connect(q).connect(g).connect(this.out);b.onended=()=>{b.disconnect();q.disconnect();g.disconnect()}
    b.start(at);b.stop(at+length+.01)
  }
}
