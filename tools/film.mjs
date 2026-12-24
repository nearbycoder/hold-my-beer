// Renders the trailer, spill reel and social images from the real simulation.
// node tools/film.mjs trailer|spill|art|scenes|cards   (needs Chrome and FFmpeg on PATH)
import {spawnSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync,rmSync,writeFileSync} from 'node:fs'
import {studio} from './browser.mjs'
import {campaign} from '../site/campaign.js'

const FPS=30,W=1280,H=720
const job=process.argv[2]||'trailer'
const work='.local/film/'+job
rmSync(work,{recursive:true,force:true})
mkdirSync(work,{recursive:true})
mkdirSync('assets/media',{recursive:true})
const clips=['spill','thump','shatter','clink','fizz','pour']
const gains=[.5,.62,.9,.36,.22,.5]
const waits=[.27,.14,.9,.12,1.1,.52]
const rig=await studio(W,H)
const {page,url}=rig
function ffmpeg(...args){
  const r=spawnSync('ffmpeg',['-v','error','-y',...args],{stdio:'inherit'})
  if(r.status!==0)throw new Error('ffmpeg failed')
}

await page.evaluate(async({url})=>{
  const link=document.createElement('link')
  link.rel='stylesheet';link.href=url+'/site/style.css'
  document.head.append(link)
  const css=document.createElement('style')
  css.textContent=`
    canvas{position:fixed;inset:0;width:100%;height:100%}
    .layer{position:fixed;inset:0;z-index:4;pointer-events:none}
    .big{position:absolute;left:50%;top:50%;width:max-content;max-width:92%;text-align:center;transform:translate(-50%,-50%) skewX(-6deg);font:400 96px/1.04 Anton;text-transform:uppercase;color:#fff1d3;-webkit-text-stroke:14px #181419;paint-order:stroke fill}
    .low{top:auto;bottom:46px;transform:translate(-50%,0) skewX(-6deg)}
    .place{position:absolute;left:40px;top:36px;background:#181419;color:#ffb61a;font:400 40px/1 Anton;text-transform:uppercase;padding:13px 21px;border-radius:9px;transform:rotate(-2.4deg)}
    .pct{position:absolute;right:40px;top:36px;background:#181419e0;border:3px solid #fff2d433;border-radius:14px;padding:9px 20px 13px;font:400 48px/1.15 Anton;color:#fff1d3;width:176px;font-variant-numeric:tabular-nums}
    .pct i{display:block;height:9px;border-radius:9px;background:#ffb61a;margin-top:4px}
    .card{position:fixed;inset:0;z-index:5;background:radial-gradient(ellipse at 72% 55%,#5b2226,#19151a 62%);display:flex;border:0;border-radius:0;box-shadow:none;transform:none!important}
    .card img{border:0;aspect-ratio:auto;object-fit:contain}`
  document.head.append(css)
  const layer=document.createElement('div')
  layer.className='layer'
  document.body.append(layer)
  window.overlay=html=>{layer.innerHTML=html}
  await Promise.all(['400 40px Anton','italic 800 20px Barlow','700 20px DM'].map(f=>document.fonts.load(f)))
},{url})

let frame=0
// What the game's own live sounds need to hear, one entry for each filmed frame.
await page.evaluate(()=>{window.tape=[]})
const cues=[]
const last=clips.map(()=>-9)
function hear(mask){
  const t=frame/FPS
  clips.forEach((name,i)=>{
    if((mask&(1<<i))&&t-last[i]>waits[i]){last[i]=t;cues.push([i,t])}
  })
}
async function shoot(){
  await page.screenshot({path:work+'/'+String(frame++).padStart(5,'0')+'.jpg',type:'jpeg',quality:94})
}
async function prepare(opts,at,technique){
  await page.evaluate(async({opts,at,technique})=>{
    const {K,S}=await import('/site/protocol.js')
    setScene(opts,true)
    const sim=studioSim
    window.steer=()=>{
      const s=sim.state,p=sim.pad
      if(technique==='idle')return
      const g=Math.max(5,s[S.gravity]*9.81)
      p[0]=s[S.streak]<.5&&technique!=='tilt'?K.guard:0
      // It does as it's told: duck, lift, freeze or swap hands.
      const order=s[S.event]
      p[7]+=((order===18?.8:order===19?-.8:0)-p[7])*.13
      if(s[S.heat]>.55&&!window.swapped){window.swapped=true;sim.request(K.pass)}
      if(s[S.heat]===0)window.swapped=false
      if(s[S.freeze]>0)return
      p[2]+=(Math.atan2(s[S.cueX],g)*.62-p[2])*.3
      p[3]+=(Math.atan2(s[S.cueY],g)*.62-p[3])*.3
      p[6]+=(Math.sin(s[S.time]*1.7)*.22-p[6])*.2
      if(s[S.catchTime]>.1&&s[S.catchTime]<.78)sim.request(K.grab)
    }
    for(let t=0;t<at;t+=1/30){steer();sim.step(1/30,innerWidth/innerHeight)}
    await paint({ticks:0,settle:true})
  },{opts,at,technique})
}
const advance=view=>page.evaluate(async({dt,view,at})=>{
  const {S}=await import('/site/protocol.js')
  steer()
  const s=studioSim.step(dt,innerWidth/innerHeight)
  tape[at]={s:s.slice(),mask:s[S.sound],live:s[S.phase]===2||s[S.phase]===4,level:studioSim.config.level}
  await paint({ticks:0,view,pad:Array.from(studioSim.pad)})
  return {mask:s[S.sound],pct:s[S.total],phase:s[S.phase],replay:s[S.replay],reason:s[S.reason]}
},{dt:1/FPS,view,at:frame})
const show=html=>page.evaluate(html=>overlay(html),html)
const meter=pct=>'<div class="pct">'+Math.floor(pct)+'%<i style="width:'+pct+'%"></i></div>'

// The slosh, the wind, the bell and the crowd, played by the game's own code from what was filmed.
async function live(seconds){
  const wav=await page.evaluate(async({seconds,FPS})=>{
    const {Foley}=await import('/site/foley.js')
    const {S}=await import('/site/protocol.js')
    const ctx=new OfflineAudioContext(1,48000*seconds,48000),foley=new Foley(ctx,ctx.destination,ctx.destination)
    for(let i=0;i<seconds*FPS-1;i++)ctx.suspend(i/FPS).then(()=>{
      const f=tape[i]
      if(f){foley.follow(f.s,S,{live:f.live,level:f.level,dt:1/FPS});if(f.mask>1024)foley.play(f.mask)}else foley.quiet()
      ctx.resume()
    })
    const d=(await ctx.startRendering()).getChannelData(0),out=new DataView(new ArrayBuffer(44+d.length*2))
    const word=(at,t)=>[...t].forEach((c,i)=>out.setUint8(at+i,c.charCodeAt(0)))
    word(0,'RIFF');out.setUint32(4,36+d.length*2,true);word(8,'WAVEfmt ');out.setUint32(16,16,true);out.setUint16(20,1,true);out.setUint16(22,1,true)
    out.setUint32(24,48000,true);out.setUint32(28,96000,true);out.setUint16(32,2,true);out.setUint16(34,16,true);word(36,'data');out.setUint32(40,d.length*2,true)
    for(let i=0;i<d.length;i++)out.setInt16(44+i*2,Math.max(-1,Math.min(1,d[i]))*32767,true)
    const bytes=new Uint8Array(out.buffer);let text=''
    for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768))
    return btoa(text)
  },{seconds:Math.ceil(seconds),FPS})
  writeFileSync(work+'/live.wav',Buffer.from(wav,'base64'))
}
async function soundtrack(out,seconds,music){
  await live(seconds)
  const args=[],filters=[],mix=[]
  if(music){args.push('-i',music);filters.push('[0:a]volume=0.86[m]');mix.push('[m]')}
  args.push('-i',work+'/live.wav');filters.push('['+(music?1:0)+':a]volume='+(music?1.15:1.5)+'[l]');mix.push('[l]')
  const base=music?2:1
  cues.forEach(([i,t],k)=>{
    args.push('-i','assets/audio/'+clips[i]+'.mp3')
    filters.push('['+(k+base)+':a]volume='+gains[i]*(music?.62:1)+',adelay='+Math.round(t*1000)+':all=1[s'+k+']')
    mix.push('[s'+k+']')
  })
  filters.push(mix.join('')+'amix=inputs='+mix.length+':normalize=0,apad,alimiter=limit=0.89[a]')
  ffmpeg('-framerate',String(FPS),'-i',work+'/%05d.jpg',...args.map((a,i)=>a),
    '-filter_complex',filters.join(';').replace(/\[(\d+):a\]/g,(m,n)=>'['+(+n+1)+':a]'),
    '-map','0:v','-map','[a]','-t',String(seconds),'-c:v','libx264','-preset','slow','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart','-c:a','aac','-b:a','144k','-ar','48000',out)
}

const BEAT=60/84,LEAD=.11
try{
  if(job==='trailer'){
    // level, start time, beats, drink, glass, technique, words, and where they go
    const shots=[
      [0,7,4,0,0,'good','The world can end'],
      [13,5.4,2,0,4,'good'],[28,8,2,6,0,'good'],[40,13.45,2,0,0,'good','Duck!'],[16,10,2,2,0,'good'],
      [33,13.45,2,0,0,'good','Lift!'],[27,6.8,2,0,2,'good'],[29,17.3,2,0,0,'good','Swap hands!'],[37,14.8,2,0,0,'good'],
      [39,12.2,2,0,0,'good','Freeze!'],[44,10.8,2,11,0,'good'],[5,campaign[5].duration-.5,2,0,0,'good'],[51,6.6,2,0,0,'good'],
    ]
    let beat=0
    for(const [level,at,beats,drink,glass,technique,headline] of shots){
      beat+=beats
      const end=Math.round((LEAD+beat*BEAT)*FPS)
      await prepare({level,drink,glass,assist:.55},at,technique)
      const from=frame,span=end-frame
      while(frame<end){
        const k=(frame-from)/span
        const r=await advance([-.03+.05*k,1.565-.02*k,.05-.13*k,.015*k+.03,1.38,-1.1,1.12-.04*k])
        hear(r.mask)
        const order=level>0&&headline
        await show((order?'<div class="big low" style="color:#ffb61a">'+headline+'</div>':headline&&k>.16?'<div class="big low">'+headline+'</div>':'')+(headline&&!order?'':'<div class="place">'+campaign[level].name+'</div>')+meter(r.pct))
        await shoot()
      }
      console.log(campaign[level].name,frame)
    }
    const hit=Math.round(21.14*FPS),end=24*FPS
    await page.evaluate(()=>{document.querySelector('canvas').style.visibility='hidden';document.body.style.background='#181419'})
    await show('<div class="big" style="font-size:104px;color:#ffb61a">Just don’t spill<br>the beer</div>')
    while(frame<hit)await shoot()
    await show('<div class="card"><img src="/assets/art/wordmark.svg" style="position:absolute;left:66px;top:112px;width:600px;transform:rotate(-3deg)"><div style="position:absolute;left:78px;top:510px;font:700 30px DM;color:#fff1d3">Free in your browser. Headset optional.</div><div style="position:absolute;left:78px;top:561px;font:650 23px DM;color:#d3c4c0">WebXR · Desktop · Mobile · Open source</div><img src="/assets/art/burst.svg" style="position:absolute;right:-34px;top:50px;width:660px"><img src="/assets/art/mascot.svg" style="position:absolute;right:46px;top:92px;width:500px"></div>')
    while(frame<end)await shoot()
    await soundtrack('assets/media/trailer.mp4',24,'tools/audio/trailer.mp3')
  }
  if(job==='spill'){
    const K={replay:1024},breaks=[]
    for(const [level,drink,glass] of [[13,0,4],[33,6,0],[39,0,2]]){
      await prepare({level,drink,glass},0,'idle')
      await page.evaluate(async replay=>{
        const {S,PHASE}=await import('/site/protocol.js')
        const sim=studioSim
        for(let i=0;i<2400&&sim.state[S.phase]===PHASE.live;i++)sim.step(1/60,innerWidth/innerHeight)
        sim.step(0,innerWidth/innerHeight)
        sim.request(replay)
        sim.step(0,innerWidth/innerHeight)
        await paint({ticks:0,settle:true,pad:Array.from(sim.pad)})
      },K.replay)
      const length=await page.evaluate(async replay=>{
        const sim=studioSim
        let n=0
        while(sim.state[0]===4){sim.step(1/30,innerWidth/innerHeight);n++}
        sim.request(replay)
        sim.step(0,innerWidth/innerHeight)
        return n
      },K.replay)
      let count=0,level0=100
      for(let i=0;i<length+2;i++){
        const r=await advance(null)
        if(r.phase!==4)break
        // Skip the calm opening of a take. The glass goes in its final second.
        if(i<length-FPS*5.4){level0=r.pct;continue}
        count++
        const drop=level0-r.pct
        if(drop>.55){hear(drop>20?5:3);if(drop>20)breaks.push(frame);level0=r.pct}
        await show('<div class="place" style="font-size:30px">'+campaign[level].name+'</div>'+meter(r.pct))
        await shoot()
      }
      console.log(campaign[level].name,count)
    }
    await soundtrack('assets/media/spill.mp4',frame/FPS,null)
    const still=breaks.length?breaks.at(-1)+5:frame-20
    ffmpeg('-i',work+'/'+String(still).padStart(5,'0')+'.jpg','-vf','scale=960:-1','-quality','82','assets/stills/spill.webp')
    console.log('breaks',breaks)
  }
  // The pictures on the challenge cards.
  if(job==='cards')for(const s of campaign){
    await page.evaluate(async level=>{setScene({level,glass:0,drink:0},true);await paint({ticks:56,settle:true})},s.id)
    await page.screenshot({path:work+'/card.png'})
    ffmpeg('-i',work+'/card.png','-vf','scale=960:-1','-quality','80','assets/stills/'+s.id+'.webp')
  }
  // Moments out of real rounds, for the home page and the cover.
  if(job==='scenes'){
    const at=[-.02,1.57,.05,.02,1.33,-1.1,1.02]
    const moments=[
      ['feel',{level:13,assist:.1},7.4,'none',[.0,1.60,.06,.02,1.36,-.6,.74],2.6],
      ['rules',{level:40,assist:.55},13.9,'good',at],
      ['crowd',{level:5,assist:.55},campaign[5].duration+.75,'good',at],
      ['bang',{level:28,assist:.55},6,'good',at],
    ]
    for(const [name,opts,time,technique,view,tilt] of moments){
      await prepare(opts,time,technique==='none'?'idle':technique)
      // Pictures wait for something to happen: a swat, or the beer at its highest.
      await page.evaluate(async({name,view,tilt})=>{
        const {S}=await import('/site/protocol.js'),sim=studioSim,aspect=innerWidth/innerHeight
        if(tilt)for(let i=0;i<26;i++){sim.pad[2]=Math.sin(i*.42)*1.05;sim.step(1/60,aspect);if(sim.state[S.flow]>30&&i>12)break}
        if(name==='bang')for(let i=0,was=sim.state[S.guard];i<900&&sim.state[S.guard]===was;i++){steer();sim.step(1/90,aspect);if(sim.state[S.guard]!==was)for(let k=0;k<5;k++)sim.step(1/60,aspect)}
        await paint({ticks:0,view,pad:Array.from(sim.pad),settle:true})
      },{name,view,tilt})
      await page.screenshot({path:work+'/'+name+'.png'})
      ffmpeg('-i',work+'/'+name+'.png','-vf','scale=1120:-1','-quality','84','assets/stills/'+name+'.webp')
      console.log(name)
    }
  }
  if(job==='art'){
    for(const size of [192,512]){
      await page.setViewportSize({width:size,height:size})
      await show('<div style="position:absolute;inset:0;background:radial-gradient(circle,#e2352b,#7c1d1f);display:grid;place-items:center"><img src="/assets/art/mark.svg" style="width:66%"></div>')
      await page.screenshot({path:'assets/art/icon'+size+'.png'})
    }
    await page.setViewportSize({width:1200,height:630})
    // The cover is a real round with the name on it.
    await show('')
    await prepare({level:28,assist:.55},6,'good')
    await page.evaluate(async()=>{
      const {S}=await import('/site/protocol.js'),sim=studioSim
      for(let i=0,was=sim.state[S.guard];i<900&&sim.state[S.guard]===was;i++){steer();sim.step(1/90,1200/630);if(sim.state[S.guard]!==was)for(let k=0;k<5;k++)sim.step(1/60,1200/630)}
      await paint({ticks:0,view:[-.16,1.56,.12,-.20,1.36,-1.1,.95],pad:Array.from(sim.pad),settle:true})
    })
    await show('<div style="position:absolute;inset:0;background:linear-gradient(90deg,#181419f2 0,#181419c4 34%,#18141900 62%)"></div><img src="/assets/art/wordmark.svg" style="position:absolute;left:44px;top:92px;width:500px;transform:rotate(-3deg)"><div style="position:absolute;left:54px;top:436px;width:420px;font:700 30px/1.3 DM;color:#fff1d3">The world can end.<br>Just don’t spill the beer.</div>')
    await page.screenshot({path:'assets/art/cover.jpg',type:'jpeg',quality:90})
    await show('<div class="card"><img src="/assets/art/burst.svg" style="position:absolute;right:-60px;top:-22px;width:720px"><img src="/assets/art/mascot.svg" style="position:absolute;right:18px;top:22px;width:570px"><img src="/assets/art/wordmark.svg" style="position:absolute;left:52px;top:78px;width:580px;transform:rotate(-3deg)"><div style="position:absolute;left:62px;top:470px;width:520px;font:700 31px/1.3 DM;color:#fff1d3">The world can end.<br>Just don’t spill the beer.</div></div>')
    await page.screenshot({path:'assets/art/poster.jpg',type:'jpeg',quality:90})
  }
  if(rig.errors.length)throw new Error(rig.errors.join('\n'))
  console.log(job,frame,'frames',cues.length,'sound cues')
}finally{await rig.close()}
