// Frame budget of every campaign stop. Counts (draws, triangles) are the same on
// any machine. Times are for the machine that ran it, so never quote them as a
// headset's. `--check` fails when a set grows past the budget in docs/PERFORMANCE.md.
import {studio} from './browser.mjs'
import {campaign} from '../site/campaign.js'
const BUDGET={draws:80,triangles:110_000,step:.5}
const args=process.argv.slice(2),check=args.includes('--check')
const wanted=args.filter(a=>/^\d+$/.test(a)).map(Number)
// Counts don't depend on the size of the picture, so a machine without a GPU draws a small one.
const countsOnly=!!process.env.PROFILE_COUNTS_ONLY
const rig=await studio(...(countsOnly?[160,90]:[1280,720]))
const rows=[]
try{
  for(const level of wanted.length?wanted:campaign.map(({id})=>id)){
    rows.push(await rig.page.evaluate(async level=>{
      setScene({level},true)
      await paint({ticks:30,settle:true})
      const sim=studioSim
      let draws=0,triangles=0
      let spent=0,worst=0
      for(let f=0;f<540;f++){
        const t=performance.now()
        sim.step(1/90,innerWidth/innerHeight)
        const took=performance.now()-t
        spent+=took;worst=Math.max(worst,took)
        if(f%45)continue
        const {stats}=await paint({ticks:0})
        draws=Math.max(draws,stats.draws);triangles=Math.max(triangles,stats.triangles)
      }
      return {level,draws,triangles,mean:spent/540,worst}
    },level))
  }
}finally{await rig.close()}
console.log('stop  draws  triangles  step ms (mean / worst)  name')
let over=0
for(const r of rows){
  const bad=r.draws>BUDGET.draws||r.triangles>BUDGET.triangles||!countsOnly&&r.mean>BUDGET.step
  if(bad)over++
  console.log(`${String(r.level+1).padStart(4)}  ${String(r.draws).padStart(5)}  ${String(Math.round(r.triangles)).padStart(9)}  ${r.mean.toFixed(3).padStart(8)} / ${r.worst.toFixed(1).padEnd(11)}  ${campaign[r.level].name}${bad?'  OVER':''}`)
}
const max=k=>Math.max(...rows.map(r=>r[k]))
console.log(`worst: ${max('draws')} draws, ${Math.round(max('triangles'))} triangles, ${max('mean').toFixed(3)} ms mean step`)
if(check&&over)process.exitCode=1
