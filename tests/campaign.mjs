// Every stop, played by the same imperfect players. Split over four files so they run side by side.
import test from 'node:test'
import assert from 'node:assert/strict'
import {run} from '../tools/balance.mjs'
import {human} from '../tools/players.mjs'
import {campaign} from '../site/campaign.js'
export function quarter(part){
  const stops=campaign.filter(({id})=>id%4===part)
  test('stops '+(part+1)+', '+(part+5)+', '+(part+9)+'… can be won, and doing nothing loses',{timeout:240000},()=>{
    let regular=0
    for(const {id,name} of stops){
      const idle=run({level:id},'idle')
      // The first three forgive a beginner. They still never hand out the bonus.
      if(id<3)assert.equal(idle.bonus,0,name+' gives its bonus away')
      else assert.equal(idle.won,0,name+' wins itself')
      const runs=[1,2,3,4,5,6].map(seed=>human({level:id},'veteran',seed))
      assert.ok(runs.some(r=>r.win),name+' has no winning run')
      regular+=[1,2,3].filter(seed=>human({level:id},'regular',seed).win).length
    }
    const n=stops.length*3
    assert.ok(regular/n>.6,'an ordinary player should win most rounds: '+regular+'/'+n)
  })
}
