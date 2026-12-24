import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {scoreServer,Board} from '../server/scores.mjs'
import {daily} from '../site/campaign.js'

test('the board accepts today only, keeps the best result and survives a restart',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'hmb-')),file=join(dir,'s.json')
  let now=new Date('2026-12-24T12:00:00Z')
  const server=scoreServer({file,clock:()=>now})
  await new Promise(done=>server.listen(0,'127.0.0.1',done))
  const url='http://127.0.0.1:'+server.address().port+'/api/scores'
  const post=body=>fetch(url,{method:'POST',body:typeof body==='string'?body:JSON.stringify(body)})
  try{
    const {key,level}=daily(now),good={player:'ANN',key,level,pct:81.5,score:9000}
    assert.equal((await post(good)).status,201)
    assert.equal((await post({...good,pct:70})).status,201)
    assert.equal((await post({...good,player:'BO',pct:90})).status,201)
    const board=await(await fetch(url)).json()
    assert.deepEqual(board.rows.map(r=>[r.player,r.pct]),[['BO',90],['ANN',81.5]])
    assert.deepEqual(Object.keys(board.rows[0]).sort(),['pct','player','score'])
    assert.equal((await post({...good,key:'2026-12-23'})).status,409)
    assert.equal((await post({...good,player:'<b>'})).status,400)
    assert.equal((await post('{')).status,400)
    assert.equal(new Board(file).rows.length,2)
    assert.equal((await post('x'.repeat(5000))).status,413)
    await post(good)
    assert.equal((await post(good)).status,429)
    now=new Date('2026-12-25T00:00:01Z')
    assert.equal((await(await fetch(url)).json()).rows.length,0)
  }finally{server.closeAllConnections();server.close();rmSync(dir,{recursive:true})}
})
