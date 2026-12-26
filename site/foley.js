// Every sound that has to answer to something: the beer moving in the glass, the
// wind, the floor, the room and the people in it. All of it is oscillators and
// filtered noise, so nothing is licensed and nothing is downloaded.

// What the air sounds like at each stop: c crowd, o open air, s sea, e engine, h humming machines, f fire, u under water, v vacuum.
const beds='cocccchhchsch'+'ceechoceosuoc'+'cosfohfsfoouo'+'ochooevhhccov'
const each={
  c:{murmur:.20,wind:0,hum:0}, o:{murmur:.035,wind:.085,hum:0}, s:{murmur:.02,wind:.03,hum:0,sea:.050},
  e:{murmur:.02,wind:.03,hum:.085,tone:52}, h:{murmur:.03,wind:0,hum:.06,tone:98}, f:{murmur:.02,wind:.03,hum:.05,tone:41},
  u:{murmur:0,wind:0,hum:.075,tone:62,sea:.022}, v:{murmur:0,wind:0,hum:.045,tone:74},
}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export class Foley {
  constructor(ctx,main,near){
    this.ctx=ctx
    // `main` surrounds you, `near` comes from the glass itself.
    this.main=main;this.near=near
    const rate=ctx.sampleRate,n=rate*2
    this.white=ctx.createBuffer(1,n,rate)
    const d=this.white.getChannelData(0)
    // Pinked, so a quiet bed doesn't hiss.
    let a=0,b=0,c=0
    for(let i=0;i<n;i++){const w=Math.random()*2-1;a=.997*a+.03*w;b=.963*b+.09*w;c=.57*c+.3*w;d[i]=(a+b+c+w*.12)*.9}
    for(let i=0;i<2000;i++){const k=i/2000;d[i]=d[i]*k+d[n-2000+i]*(1-k)}
    this.slosh=this.loop('bandpass',620,1.4,this.near)
    this.gurgle=this.loop('bandpass',300,3,this.near)
    this.pour=this.loop('bandpass',2100,.7,this.near)
    this.wind=this.loop('bandpass',420,.9,main)
    this.rumble=this.loop('lowpass',95,.8,main)
    this.sea=this.loop('lowpass',520,.4,main)
    this.murmur=[340,610,1180].map(f=>this.loop('bandpass',f,3.2,main))
    this.hum=this.tone('sawtooth',60,main,240)
    this.brim=this.tone('sine',700,this.near)
    this.time=0
    this.shots=new Set()
  }
  loop(type,f,q,out){
    const {ctx}=this,s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain()
    s.buffer=this.white;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0
    s.connect(b).connect(g).connect(out);s.start(0,Math.random()*1.9)
    return {f:b.frequency,g:g.gain,node:g}
  }
  tone(type,f,out,cut){
    const {ctx}=this,o=ctx.createOscillator(),g=ctx.createGain()
    o.type=type;o.frequency.value=f;g.gain.value=0
    if(cut){const b=ctx.createBiquadFilter();b.frequency.value=cut;o.connect(b).connect(g)}else o.connect(g)
    g.connect(out);o.start()
    return {f:o.frequency,g:g.gain,node:g}
  }
  hear(near){for(const x of [this.slosh,this.gurgle,this.pour,this.brim]){x.node.disconnect();x.node.connect(near)};this.near=near}
  to(p,v,quick=.05){p.setTargetAtTime(v,this.ctx.currentTime,quick)}
  // Called with every frame's state.
  follow(s,S,{live,level,dt=.016}){
    const t=this.time+=dt,k=live?1:0
    const speed=clamp(s[S.slosh]*.055),full=clamp(s[S.percent]/100)
    // A fuller glass is a shorter pipe above the beer, so it sounds higher.
    this.to(this.slosh.g,k*full*speed*speed*1.05);this.to(this.slosh.f,430+500*full+260*speed)
    this.to(this.gurgle.g,k*full*speed*(.5+.5*Math.sin(t*19+5*Math.sin(t*3.1)))*.5)
    this.to(this.gurgle.f,240+180*full+130*Math.sin(t*7.7))
    const flow=clamp(s[S.flow]/160)
    this.to(this.pour.g,k*Math.sqrt(flow)*.62,.03);this.to(this.pour.f,1500+1500*flow)
    const edge=s[S.freeze]>0?0:clamp((s[S.edge]-.42)/.58)
    this.to(this.brim.g,k*edge*edge*.050,.04);this.to(this.brim.f,560+560*edge,.04)
    const side=Math.hypot(s[S.cueX],s[S.cueY]),up=Math.abs(s[S.cueUp]),bed=each[beds[level]]??each.c
    const hush=s[S.freeze]>0?.04:1
    this.to(this.wind.g,hush*(bed.wind+k*clamp(side/7)*.34),.12);this.to(this.wind.f,260+90*side+60*Math.sin(t*1.7),.15)
    this.to(this.rumble.g,hush*k*clamp(up/6+side/16)*.62,.06)
    this.to(this.sea.g,hush*(bed.sea??0)*(1.1+Math.sin(t*.7)+.4*Math.sin(t*1.9)),.3)
    this.to(this.hum.g,hush*bed.hum,.4);this.hum.f.value=(bed.tone??60)*(1+.02*Math.sin(t*.9)+.0*k)
    // A room full of people, louder when something happens.
    const mood=clamp(s[S.joy])*.5+clamp(s[S.gasp])*.12
    this.murmur.forEach((m,i)=>this.to(m.g,hush*(bed.murmur+mood*.5)*(.55+.45*Math.sin(t*(1.3+i*.77)+i*2)*Math.sin(t*(3.1+i*.6))),.09))
  }
  quiet(){
    for(const x of [this.slosh,this.gurgle,this.pour,this.brim,this.wind,this.rumble,this.sea,this.hum,...this.murmur])this.to(x.g,0,.012)
    for(const node of this.shots)node.stop()
    this.shots.clear()
  }
  // ── Once each ──
  puff(at,length,level,from,to,q=1,out=this.main,type='bandpass'){
    const {ctx}=this,t=ctx.currentTime+at,s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain()
    s.buffer=this.white;b.type=type;b.Q.value=q
    b.frequency.setValueAtTime(from,t);b.frequency.exponentialRampToValueAtTime(to,t+length)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+length*.28);g.gain.exponentialRampToValueAtTime(.0001,t+length)
    s.connect(b).connect(g).connect(out)
    this.shots.add(s)
    s.onended=()=>{this.shots.delete(s);s.disconnect();b.disconnect();g.disconnect()}
    s.start(t,Math.random()*1.5,length+.05)
  }
  // One throat out of many: a buzz through two vowels.
  voice(at,from,to,length,level,vowel,open){
    const {ctx}=this,t=ctx.currentTime+at,o=ctx.createOscillator(),g=ctx.createGain()
    o.type='sawtooth'
    o.frequency.setValueAtTime(from,t);o.frequency.linearRampToValueAtTime(from*1.06,t+length*.2);o.frequency.exponentialRampToValueAtTime(to,t+length)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+length*.18);g.gain.exponentialRampToValueAtTime(.0001,t+length)
    const parts=vowel.map((f,i)=>{const b=ctx.createBiquadFilter();b.type='bandpass';b.Q.value=7;b.frequency.setValueAtTime(f,t);b.frequency.linearRampToValueAtTime(open[i],t+length*.6);o.connect(b).connect(g);return b})
    g.connect(this.main)
    this.shots.add(o)
    o.onended=()=>{this.shots.delete(o);o.disconnect();g.disconnect();parts.forEach(b=>b.disconnect())}
    o.start(t);o.stop(t+length+.03)
  }
  crowd(kind,size=6){
    const many=(f)=>{for(let i=0;i<size;i++)f(i,Math.random())}
    if(kind==='ooh')many((i,r)=>{const f=[104,122,139,165,208,247][i%6]*(1+.05*r);this.voice(r*.09,f*1.12,f*.74,.75+.35*r,.78/size*3,[420,860],[320,640])})
    if(kind==='yay'){many((i,r)=>{const f=[131,156,185,220,262,311][i%6]*(1+.06*r);this.voice(r*.12,f,f*1.45,.8+.5*r,.62/size*3,[420,1500],[760,1250])});this.claps(1.6,26)}
    if(kind==='oh')many((i,r)=>{const f=[139,175,220,262][i%4]*(1+.05*r);this.voice(r*.05,f,f*1.28,.34+.12*r,.62/size*3,[480,900],[640,1080])})
  }
  claps(length,n){for(let i=0;i<n;i++){const u=Math.random();this.puff(u*length,.035+.02*Math.random(),.42*(1-.6*u),1300+1500*Math.random(),900,1.6)}}
  bell(at=0){for(const [f,l] of [[1975,.20],[2960,.10],[4980,.05]])this.ping(at,f,1.5,l)}
  ping(at,f,length,level,out=this.main,type='sine'){
    const {ctx}=this,t=ctx.currentTime+at,o=ctx.createOscillator(),g=ctx.createGain()
    o.type=type;o.frequency.value=f
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+length)
    this.shots.add(o)
    o.connect(g).connect(out);o.onended=()=>{this.shots.delete(o);o.disconnect();g.disconnect()}
    o.start(t);o.stop(t+length+.02)
  }
  // The bits above 1024 in game/round.blood.
  play(mask){
    if(mask&2048){this.crowd('oh',4);[784,988,1319].forEach((f,i)=>this.ping(i*.055,f,.36,.24,this.near,'triangle'))}
    if(mask&4096){this.puff(0,.34,1.1,500,2600,1.1,this.near);this.puff(.16,.3,.7,2400,380,1.1)}
    if(mask&8192)this.crowd('ooh',6)
    if(mask&16384){this.bell(0);this.bell(.26);this.bell(.52)}
    if(mask&32768){this.puff(0,.24,1.9,3200,260,2.0);this.ping(.02,1568,1.2,.22)}
    if(mask&65536){for(const d of [0,.05]){this.puff(d,.16,1.4,2200,500,.7);this.puff(d+.05,1.1,.16,6000,3000,.8)};this.crowd('yay',7)}
  }
}
