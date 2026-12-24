// Renders the trailer, spill reel and social images from the real simulation.
// node tools/film.mjs trailer|spill|art   (needs Chrome and FFmpeg on PATH)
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
      p[2]+=(Math.atan2(s[S.cueX],g)*.62-p[2])*.3
      p[3]+=(Math.atan2(s[S.cueY],g)*.62-p[3])*.3
      p[6]+=(Math.sin(s[S.time]*1.7)*.22-p[6])*.2
      if(s[S.catchTime]>.1&&s[S.catchTime]<.78)sim.request(K.grab)
    }
    for(let t=0;t<at;t+=1/30){steer();sim.step(1/30,innerWidth/innerHeight)}
    await paint({ticks:0,settle:true})
  },{opts,at,technique})
}
const advance=view=>page.evaluate(async({dt,view})=>{
  const {S}=await import('/site/protocol.js')
  steer()
  const s=studioSim.step(dt,innerWidth/innerHeight)
  await paint({ticks:0,view,pad:Array.from(studioSim.pad)})
  return {mask:s[S.sound],pct:s[S.total],phase:s[S.phase],replay:s[S.replay],reason:s[S.reason]}
},{dt:1/FPS,view})
const show=html=>page.evaluate(html=>overlay(html),html)
const meter=pct=>'<div class="pct">'+Math.floor(pct)+'%<i style="width:'+pct+'%"></i></div>'

function soundtrack(out,seconds,music){
  const args=[],filters=[],mix=[]
  if(music){args.push('-i',music);filters.push('[0:a]volume=0.86[m]');mix.push('[m]')}
  const base=music?1:0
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
    // level, start time, beats, drink, glass, technique, headline
    const shots=[
      [0,7,4,0,0,'good','The world can end'],
      [13,5.4,2,0,4,'good'],[15,8,2,6,0,'tilt'],[16,10,2,2,0,'good'],[20,6.6,2,4,0,'good'],
      [27,6.8,2,0,2,'tilt'],[29,11.6,2,10,0,'good'],[37,12.8,2,0,0,'tilt'],[42,8,2,0,2,'tilt'],
      [39,6.8,2,0,0,'good'],[44,10.8,2,11,0,'tilt'],[46,3,2,12,0,'good'],[51,6.6,2,0,0,'tilt'],
    ]
    let beat=0
    for(const [level,at,beats,drink,glass,technique,headline] of shots){
      beat+=beats
      const end=Math.round((LEAD+beat*BEAT)*FPS)
      await prepare({level,drink,glass,assist:.55},at,technique)
      const from=frame,span=end-frame
      while(frame<end){
        const k=(frame-from)/span
        const r=await advance([-.03+.05*k,1.565-.02*k,.05-.13*k,.015*k,1.38,-1.1,1.05-.05*k])
        hear(r.mask)
        await show((headline&&k>.16?'<div class="big low">'+headline+'</div>':headline?'':'<div class="place">'+campaign[level].name+'</div>')+meter(r.pct))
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
    soundtrack('assets/media/trailer.mp4',24,'tools/audio/trailer.mp3')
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
    soundtrack('assets/media/spill.mp4',frame/FPS,null)
    const still=breaks.length?breaks.at(-1)+5:frame-20
    ffmpeg('-i',work+'/'+String(still).padStart(5,'0')+'.jpg','-vf','scale=960:-1','-quality','82','assets/stills/spill.webp')
    console.log('breaks',breaks)
  }
  if(job==='art'){
    for(const size of [192,512]){
      await page.setViewportSize({width:size,height:size})
      await show('<div style="position:absolute;inset:0;background:radial-gradient(circle,#e2352b,#7c1d1f);display:grid;place-items:center"><img src="/assets/art/mark.svg" style="width:66%"></div>')
      await page.screenshot({path:'assets/art/icon'+size+'.png'})
    }
    await page.setViewportSize({width:1200,height:630})
    await show('<div class="card"><img src="/assets/art/burst.svg" style="position:absolute;right:-60px;top:-22px;width:720px"><img src="/assets/art/mascot.svg" style="position:absolute;right:18px;top:22px;width:570px"><img src="/assets/art/wordmark.svg" style="position:absolute;left:52px;top:78px;width:580px;transform:rotate(-3deg)"><div style="position:absolute;left:62px;top:470px;width:520px;font:700 31px/1.3 DM;color:#fff1d3">The world can end.<br>Just don’t spill the beer.</div></div>')
    await page.screenshot({path:'assets/art/poster.jpg',type:'jpeg',quality:90})
  }
  if(rig.errors.length)throw new Error(rig.errors.join('\n'))
  console.log(job,frame,'frames',cues.length,'sound cues')
}finally{await rig.close()}
