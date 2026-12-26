// Runs the production WebAssembly without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import {core,run} from '../tools/balance.mjs'
import {human} from '../tools/players.mjs'
import {Simulation} from '../site/sim.js'
import {K,MODE,PHASE,S} from '../site/protocol.js'
import {drinks,glasses,modes,modifiers} from '../site/catalog.js'
import {campaign} from '../site/campaign.js'

function play(options,steer=()=>{},limit=60,hz=60){
  const sim=new Simulation(core,options);sim.start(true)
  let s=sim.step(0)
  for(let i=0;i<limit*hz&&s[S.phase]===PHASE.live;i++){steer(sim,s);s=sim.step(1/hz);assert.ok(s.every(Number.isFinite))}
  return sim
}
test('the same inputs always give the same round',()=>{
  const a=run({level:13},'aim'),b=run({level:13},'aim')
  assert.deepEqual(a,b)
})
test('the first heat warning accepts a handoff, never Buddy or a mode without a free hand',()=>{
  for(const [mode,mask,key,orders] of [[0,0,K.pass,1],[0,0,K.lend,0],[MODE.double,0,0,0],[MODE.sandbox,512,0,0]]){
    let warned=false
    const sim=play({level:29,mode,mask},(sim,s)=>{
      if(s[S.warning]===21&&!warned){
        warned=true
        sim.request(key)
      }
    },3.5)
    assert.equal(warned,!!key)
    assert.equal(sim.state[S.orders],orders)
    if(key!==K.lend)assert.equal(sim.state[S.heat],0)
    sim.dispose()
  }
})
test('Move ducks and lifts both glasses together until the pole has passed',()=>{
  for(const [level,order,dy] of [[33,19,-.84],[40,18,.84]]){
    let clear=false
    const sim=play({mode:MODE.double,level},(sim,s)=>{
      if(s[S.warning]===order)sim.pad[7]=dy
      if(s[S.pole]===order&&s[S.clear])clear=true
    },6.5)
    assert.ok(clear)
    assert.equal(sim.state[S.pole],0)
    assert.equal(sim.state[S.orders],1)
    sim.dispose()
  }
})
test('all 13 modes run to a sensible finish',()=>{
  for(const m of modes){
    const sim=play({mode:m.id,level:0},(sim,s)=>{sim.pad[0]=s[S.streak]<.5?K.guard:K.brace},40,30)
    const s=sim.state
    if(m.id===MODE.chill||m.id===MODE.endless)assert.ok(s[S.time]>25||s[S.phase]===PHASE.result,m.name)
    else assert.equal(s[S.phase],PHASE.result,m.name)
    if(m.id===MODE.chill)assert.equal(s[S.hit],0)
    sim.dispose()
  }
})
test('every drink pours into every vessel and volume never grows',()=>{
  for(const drink of drinks)for(const glass of glasses){
    const sim=new Simulation(core,{mode:MODE.chill,level:0,drink:drink.id,glass:glass.id});sim.start(true)
    let last=100.001
    for(let i=0;i<45;i++){
      sim.pad[2]=Math.sin(i*.4)*1.1
      const s=sim.step(1/30)
      assert.ok(s[S.total]<=last+1e-3&&s[S.total]>=0,drink.name+' in '+glass.name)
      last=s[S.total]
    }
    sim.dispose()
  }
})
test('each modifier runs, alone and all together',()=>{
  for(const mask of [...modifiers.map(m=>m.bit),8191]){
    const sim=play({mode:MODE.sandbox,level:20,mask},()=>{},8,30)
    assert.ok(sim.state[S.time]>.5);sim.dispose()
  }
})
test('a broken glass plays an aftermath, then a replay that includes it',()=>{
  const sim=play({level:13},()=>{},60)
  assert.equal(sim.state[S.reason],3);assert.equal(sim.state[S.total],0)
  const score=sim.state[S.score]
  sim.request(K.replay);sim.step(0)
  assert.equal(sim.state[S.phase],PHASE.cinema)
  let full=0,empty=0
  for(let i=0;i<900&&sim.state[S.phase]===PHASE.cinema;i++){sim.step(1/30);if(sim.state[S.phase]===PHASE.cinema)sim.state[S.total]>5?full++:empty++}
  assert.ok(full>60&&empty>30,'the replay must show before and after')
  assert.equal(sim.state[S.score],score)
  sim.pad[20]=0;sim.request(K.again);sim.step(0)
  assert.equal(sim.state[S.phase],PHASE.count);assert.ok(sim.state[S.total]>99.9)
  sim.dispose()
})
test('pausing freezes the drink',()=>{
  const sim=new Simulation(core,{level:27});sim.start(true)
  for(let i=0;i<60;i++)sim.step(1/60)
  sim.request(K.pause);sim.step(1/60)
  const before=[sim.state[S.time],sim.state[S.total]]
  for(let i=0;i<120;i++)sim.step(1/60)
  assert.deepEqual([sim.state[S.time],sim.state[S.total]],before)
  sim.request(K.pause);sim.step(1/60);assert.equal(sim.state[S.phase],PHASE.live);sim.dispose()
})
test('every bonus objective can be completed',()=>{
  const missed=campaign.slice(0,-1).filter(({id})=>!['jobs','aim','brace','dodge'].some(t=>run({level:id},t).bonus)).map(s=>s.name)
  assert.deepEqual(missed,[])
  // The last 87% is meant to need a better vessel than the pub pint.
  assert.ok([1,2,3].some(seed=>human({level:51,glass:14},'veteran',seed).left>=87))
})
test('a long session keeps its memory steady',()=>{
  const sim=new Simulation(core,{mode:MODE.endless,level:0});sim.start(true)
  const step=()=>{for(let i=0;i<1800;i++){if(sim.state[S.phase]===PHASE.result)sim.request(K.again);sim.pad[0]=sim.state[S.streak]<.5?K.guard:K.brace;sim.step(1/30)}}
  step();const size=sim.x.buffer.byteLength
  step();step()
  assert.equal(sim.x.buffer.byteLength,size);sim.dispose()
})
