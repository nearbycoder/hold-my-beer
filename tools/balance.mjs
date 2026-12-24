// Headless controller traces for campaign balancing. Uses the production WASM.
import {readFileSync} from 'node:fs'
import {Simulation} from '../site/sim.js'
import {campaign} from '../site/campaign.js'
import {K,S,PHASE} from '../site/protocol.js'
import {pathToFileURL} from 'node:url'

export const core=new WebAssembly.Module(readFileSync(new URL('../dist/site/tap.wasm',import.meta.url)))
export function pilot(sim,technique='brace'){
  const s=sim.state,pad=sim.pad
  if(technique==='idle')return
  if(technique==='dodge'){
    const near=s[S.streak]<.8&&s[S.kind]>=0
    pad[6]+=((near?(s[S.near]>0?-.95:.95):0)-pad[6])*.3
    pad[0]=near?0:K.brace
    return
  }
  const danger=s[S.streak]<.5
  pad[0]=danger?K.guard:technique==='guard'?0:K.brace
  if(technique==='aim'){
    const g=Math.max(5,s[S.gravity]*9.81)
    pad[2]+=(Math.atan2(s[S.cueX],g)*.88-pad[2])*.4
    pad[3]+=(Math.atan2(s[S.cueY],g)*.88-pad[3])*.4
  }
  if(technique==='jobs'){
    const action=s[S.progress]<s[S.quota] && s[S.wait]<=0
    const side=s[S.switchSide]
    if(action && (s[S.job]===4||s[S.job]===11))pad[6]+=(side*.837-pad[6])*.125
    if(action && (s[S.job]===3||s[S.job]===5)){pad[11]=1;pad[8]=side*.62;pad[9]=.12}
    if(s[S.palm]<12||(action&&[2,3,5,6,8].includes(s[S.job])))sim.request(K.use)
    if(s[S.catchTime]>.1&&s[S.catchTime]<.78 || (s[S.holder]===2||s[S.holder]===4))sim.request(K.grab)
  }
}

export function run(options={},technique='brace',hz=30,seconds=60,aspect=16/9){
  const sim=new Simulation(core,options)
  sim.start(true)
  let s=sim.step(0,aspect)
  for(let i=0;i<hz*seconds&&s[S.phase]===PHASE.live;i++){
    pilot(sim,technique)
    s=sim.step(1/hz,aspect)
    if(!s.every(Number.isFinite))throw new Error('Nonfinite telemetry at '+options.level+' frame '+i)
  }
  const m={id:sim.config.level,mode:sim.config.mode,technique,seconds:+s[S.time].toFixed(2),left:+s[S.total].toFixed(2),keep:sim.config.target,block:s[S.guard],hit:s[S.hit],bonus:s[S.bonus],tasks:s[S.progress],needed:s[S.quota],won:s[S.success],end:s[S.reason],score:s[S.score],health:Math.round(s[S.health])}
  sim.dispose()
  return m
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const techniques=process.argv.slice(2)
  if(!techniques.length)techniques.push('idle','guard','brace','aim','jobs')
  for(const level of campaign){
    for(const technique of techniques)console.log(JSON.stringify(run({level:level.id},technique)))
  }
}
