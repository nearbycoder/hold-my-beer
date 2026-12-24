// Imperfect players: reaction delay, missed blocks, sloppy balance.
import {core} from './balance.mjs'
import {Simulation} from '../site/sim.js'
import {campaign} from '../site/campaign.js'
import {K,S,PHASE} from '../site/protocol.js'
import {pathToFileURL} from 'node:url'
export const skills={
  novice:{miss:.35,delay:9,gain:.35,rate:.12,noise:.09,brace:.35},
  regular:{miss:.18,delay:6,gain:.6,rate:.22,noise:.05,brace:.7},
  veteran:{miss:.06,delay:3,gain:.75,rate:.4,noise:.02,brace:1},
}
export function human(options,skill,seed=1){
  const k=skills[skill]
  let n=(seed*2654435761+options.level*97)>>>0
  const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
  const sim=new Simulation(core,options);sim.start(true)
  let s=sim.step(0),danger=false,skip=false,order=99,deaf=false,since=0,loose=0
  const lag=[]
  let wobX=0,wobY=0
  while(s[S.phase]===PHASE.live&&s[S.time]<60){
    const now=s[S.streak]<.6
    if(now&&!danger)skip=rnd()<k.miss
    danger=now
    lag.push([now&&!skip,s[S.cueX],s[S.cueY],Math.max(5,s[S.gravity]*9.81)])
    const [guard,x,y,g]=lag.length>k.delay?lag.shift():[false,0,0,9.8]
    const p=sim.pad
    p[0]=guard?K.guard:rnd()<k.brace?K.brace:0
    // Orders: duck, lift, freeze or swap hands. Some are missed, all of them are obeyed late.
    const told=s[S.freeze]>0?20:s[S.heat]>0?21:s[S.event]===18||s[S.event]===19?s[S.event]:99
    if(told!==order){order=told;since=0;deaf=rnd()<k.miss}
    since++
    const heard=!deaf&&since>k.delay
    p[7]+=((heard&&order===18?1:heard&&order===19?-1:0)-p[7])*k.rate
    if(heard&&order===21&&since===k.delay+4)sim.request(K.pass)
    // Anyone grabs for a glass in the air.
    if(s[S.holder]===2||s[S.holder]===4){if(++loose>k.delay)sim.request(K.grab)}else loose=0
    if(heard&&order===20){s=sim.step(1/30);continue}
    wobX+=(rnd()-.5)*k.noise-wobX*.08;wobY+=(rnd()-.5)*k.noise-wobY*.08
    p[2]+=(Math.atan2(x,g)*k.gain+wobX-p[2])*k.rate
    p[3]+=(Math.atan2(y,g)*k.gain+wobY-p[3])*k.rate
    s=sim.step(1/30)
  }
  const r={win:!!s[S.success],left:s[S.total],hits:s[S.hit],reason:s[S.reason]}
  sim.dispose()
  return r
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  // A chapter number plays only that chapter, so four can run side by side.
  const only=process.argv[2],stops=campaign.filter(s=>only===undefined||s.chapter===+only)
  const total={}
  for(const {id,name,keep} of stops){
    const cells=Object.keys(skills).map(k=>{
      const runs=[1,2,3,4,5,6,7,8].map(seed=>human({level:id},k,seed))
      const wins=runs.filter(r=>r.win).length
      total[k]=(total[k]||0)+wins
      return k+' '+wins+'/8 left '+(runs.reduce((a,r)=>a+r.left,0)/8).toFixed(0).padStart(3)+' hits '+(runs.reduce((a,r)=>a+r.hits,0)/8).toFixed(1)+' broke '+runs.filter(r=>r.reason===3).length
    })
    console.log(String(id+1).padStart(2),name.padEnd(24),'keep',keep,'|',cells.join(' | '))
  }
  console.log(Object.entries(total).map(([k,n])=>k+' '+(n/stops.length/8*100).toFixed(0)+'%').join(' / '))
}
