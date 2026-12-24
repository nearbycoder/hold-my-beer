import {studio} from './browser.mjs'
import {mkdirSync} from 'node:fs'
const dir=process.env.SHOTS||'.local/shots'
mkdirSync(dir,{recursive:true})
const rig=await studio(Number(process.env.WIDTH)||1280,Number(process.env.HEIGHT)||720)
const ids=process.argv.length>2?process.argv.slice(2).map(Number):[0,13,28,39,45,51]
try {
  for(const level of ids){
    const result=await rig.page.evaluate(async level=>{
      setScene({level,glass:0,drink:0},true)
      return paint({ticks:56,settle:true})
    },level)
    console.log(level,result)
    await rig.page.screenshot({path:dir+'/'+level+'.png'})
  }
  if(rig.errors.length)throw new Error(rig.errors.join('\n'))
} finally {await rig.close()}

