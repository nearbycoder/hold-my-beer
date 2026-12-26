// Actual first-person play in the production build. Run node tools/gallery.mjs
// after npm run build with Chrome and ffmpeg available.
import {spawnSync} from 'node:child_process'
import {studio} from './browser.mjs'

const shots=[
  {name:'pub-swat',level:0,frames:383,view:[-.01,1.55,.02,.025,1.35,-1,1.09]},
  {name:'seaside-lift',level:33,frames:455,hand:0,view:[.02,1.54,.04,.02,1.415,-1,1.12]},
  {name:'minecart-spill',level:24,frames:143,hand:0,spill:1.22,view:[-.035,1.57,-.055,-.085,1.36,-.93,1.01]},
  {name:'last-call-forever',level:51,frames:2608,view:[0,1.555,.05,.025,1.355,-1,1.105]},
]

async function playMoment({name,level,frames,view,spill,hand=1}){
  const {S,K,PHASE}=await import('/site/protocol.js')
  setScene({level,drink:1,glass:0,hand},true)
  const sim=studioSim,s=sim.step(0),p=sim.pad
  let dodge=0,hold=0
  for(let frame=0;frame<frames;frame++){
    const order=s[S.pole]||s[S.warning],spare=s[S.spare]>0
    // Swat with a free hand. With two full glasses, move them both aside.
    if(spare&&s[S.streak]<.8){dodge=s[S.near]>0?-.92:.92;hold=18}
    else if(--hold<=0)dodge=0
    p[0]=spare?0:s[S.streak]<.41?K.guard:K.brace
    if(!s[S.freeze]){
      const g=Math.max(5,9.81*s[S.gravity])
      p[6]+=((order===19?-.14:dodge)-p[6])*.12
      p[7]+=((order===18?.85:order===19?-1:0)-p[7])*.16
      p[2]+=(.69*Math.atan2(s[S.cueX],g)-p[2])*.18
      p[3]+=(.69*Math.atan2(s[S.cueY],g)-p[3])*.18
      if(frame/90>spill)p[2]=-1.14
    }
    if(order===21&&!s[S.pass])sim.request(K.pass)
    if(s[S.holder]===2||s[S.holder]===4)sim.request(K.grab)
    if(s[S.catchReady]&&s[S.catchTime]<.68)sim.request(K.grab)
    sim.step(1/90)
  }
  const result=await paint({ticks:0,view,settle:true})
  const moment={'pub-swat':s[S.kind]===2,'seaside-lift':s[S.pole]===19&&s[S.clear],
    'minecart-spill':s[S.flow]>100,'last-call-forever':s[S.spare]>0&&s[S.kind]===17}
  if(result.error||result.phase!==PHASE.live||!moment[name])throw Error(name+' missed its cue')
  return result.time
}

const rig=await studio(2880,1620)
try{
  for(const shot of shots){
    const time=await rig.page.evaluate(playMoment,shot)
    const path='assets/stills/'+shot.name+'.webp'
    const image=spawnSync('ffmpeg',['-loglevel','error','-y','-i','pipe:0','-vf','scale=1600:-2:flags=lanczos',
      '-c:v','libwebp','-quality','88','-compression_level','6',path],{input:await rig.page.screenshot()})
    if(image.error||image.status!==0)throw image.error??new Error(String(image.stderr))
    console.log(path,time.toFixed(2)+' s')
  }
  if(rig.errors.length)throw new Error(rig.errors.join('\n'))
}finally{await rig.close()}
