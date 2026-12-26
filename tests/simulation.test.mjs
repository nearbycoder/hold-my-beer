// Runs the production WebAssembly without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import {core,run} from '../tools/balance.mjs'
import {human} from '../tools/players.mjs'
import {Simulation} from '../site/sim.js'
import {IN_HEAD} from '../host/abi.js'
import {K,MODE,PHASE,S} from '../site/protocol.js'
import {drinks,glasses,modes,modifiers} from '../site/catalog.js'
import {campaign} from '../site/campaign.js'
import {fresh,receipt,award,save,readProfile} from '../site/progress.js'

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
test('Buddy follows a handoff by elapsed time and fits beside the pint in portrait',()=>{
  let expected
  for(const hz of [30,60,90,120]){
    const sim=play({level:11},()=>{},1,hz)
    const from=sim.state[S.buddyX]
    sim.request(K.pass)
    for(let i=0;i<hz/5;i++)sim.step(1/hz)
    const x=sim.state[S.buddyX]
    assert.ok(from<0&&x>0&&x<.4)
    expected??=x
    assert.ok(Math.abs(x-expected)<.001,hz+' Hz')
    for(let i=0;i<10;i++)sim.step(0)
    assert.equal(sim.state[S.buddyX],x)
    sim.dispose()
  }
  const sim=new Simulation(core,{level:0})
  sim.start(true)
  const s=sim.step(0,.5)
  const edge=(sim.x.input[IN_HEAD+2]-s[S.buddyZ])*.5*Math.tan(1.28/2)
  assert.ok(Math.abs(s[S.buddyX])+.12<edge)
  sim.dispose()
})
test('the Daily Spill awards and stores the same receipt at both motion settings',t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,11,26,12)})
  const profile=fresh(),storage={setItem(k,v){this[k]=v},getItem(k){return this[k]}}
  for(const motion of [1,0]){
    const sim=play({mode:MODE.daily,motion},(sim,s)=>{
      sim.pad[0]=s[S.streak]<.42?K.guard:K.brace
      if(!s[S.freeze]){
        const order=s[S.pole]||s[S.warning],g=Math.max(5,s[S.gravity]*9.81)
        sim.pad[7]=order===18?.84:order===19?-.84:0
        sim.pad[2]=.63*Math.atan2(s[S.cueX],g)
        sim.pad[3]=.63*Math.atan2(s[S.cueY],g)
      }
      if(s[S.heat]>0)sim.request(K.pass)
    },60,90)
    assert.equal(sim.state[S.phase],PHASE.result)
    const result=receipt(sim.config,sim.state,'A')
    assert.equal(result.key,'2026-12-26')
    assert.ok(result.win&&result.blocked>0&&result.orders>0)
    award(profile,result)
    assert.ok(save(profile,storage))
    sim.dispose()
  }
  const {records}=readProfile(storage)
  assert.equal(records.length,2)
  assert.deepEqual(records[0],records[1])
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
test('the spare warning cannot toss the main drink and Catch lights on the first legal tap',()=>{
  for(const options of [{},{mode:MODE.double},{mode:MODE.sandbox,mask:512}]){
    let early=false,ready=false
    const sim=play({level:5,...options},(sim,s)=>{
      sim.pad[0]=s[S.streak]<.4?K.guard:K.brace
      if(s[S.warning]===10&&!early){sim.request(K.toss);early=true}
      if(s[S.catchReady]&&!ready){sim.request(K.toss);ready=true}
      assert.equal(s[S.holder],1)
    },9,90)
    assert.equal(early,!options.mode)
    assert.equal(ready,early)
    assert.equal(sim.state[S.catch],Number(ready))
    sim.dispose()
  }
})
test('a delayed portrait dodge clears both glasses, a move after impact earns nothing',()=>{
  const displays=[[.1],[1/30],[1/90],[1/60,.1,1/24,1/45]]
  for(const hand of [0,1])for(const steps of displays)for(const delay of [.6,1]){
    const sim=new Simulation(core,{level:5,mode:MODE.sandbox,hand})
    sim.start(true)
    const s=sim.step(0,.5)
    let ready,cue,dir,hits,dodges,style
    for(let i=0;i<1200&&s[S.time]<=10;i++){
      const dt=steps[i%steps.length],t=s[S.time]
      if(s[S.catchReady]){
        ready??=t
        if(t-ready>=.099)sim.request(K.toss)
      }
      if(!cue&&s[S.spare]&&s[S.streak]<1.12){
        cue=t;dir=s[S.near]>0?-1:1
        hits=s[S.hit];dodges=s[S.dodge];style=s[S.style]
      }
      // Same eased Move axis as the touch control, mirrored for a left-handed player.
      if(cue&&t-cue>=delay-.0001)sim.pad[6]+=(dir-sim.pad[6])*(1-Math.exp(-dt*11))
      sim.step(dt,.5)
    }
    const late=delay===1
    assert.equal(dir,hand?-1:1)
    assert.ok(s[S.catch]===1&&s[S.spare]>0&&s[S.extra]&&s[S.percent]>0&&s[S.second]>50)
    assert.equal(s[S.hit]-hits,late?1:0)
    assert.equal(s[S.dodge]-dodges,late?0:1)
    if(late)assert.deepEqual([s[S.style],s[S.combo]],[style,0])
    else assert.ok(s[S.cupX]*dir>.12&&s[S.style]>style&&s[S.combo]>=2)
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
test('matched tilt, pressure and the final tick agree across refresh rates and a restart',()=>{
  let expected
  for(const hz of [24,30,45,60,72,90,120,144]){
    const sim=new Simulation(core,{level:0,seed:13})
    sim.start(true)
    for(let run=0;run<2;run++){
      if(run)sim.request(K.again)
      const s=sim.step(0)
      assert.deepEqual([s[S.time],s[S.lost],s[S.combo],s[S.score]],[0,0,0,0])
      for(let i=0;i<22*hz;i++){
        sim.pad[2]=i>=hz&&i<2*hz?.6:0
        sim.step(1/hz)
      }
      assert.equal(s[S.phase],PHASE.result,hz+' Hz')
      assert.equal(s[S.time],22)
      assert.ok(s[S.lost]>0)
      const result=[s[S.lost],s[S.pours],s[S.hit],s[S.pressure],s[S.score],s[S.maxCombo]]
      expected??=result
      assert.deepEqual(result,expected,hz+' Hz')
    }
    sim.dispose()
  }
})
test('rotating a phone gives neither glass a shove or a free save',()=>{
  function pair(glass,rotate){
    const sim=new Simulation(core,{mode:MODE.double,glass})
    sim.start(true)
    for(let i=0;i<144;i++)sim.step(1/60,rotate&&i>=70?1.77:.48)
    const s=sim.state,out=[s[S.lost],s[S.pours],s[S.saves],s[S.combo]]
    sim.dispose()
    return out
  }
  assert.deepEqual(pair(0,true),[0,0,0,0])
  assert.deepEqual(pair(13,true),pair(13,false))
})
test('a clean recovery pays the correct hand, a rebound after spilling does not',()=>{
  for(const [axis,hand] of [[2,S.buzzRight],[4,S.buzzLeft]])for(const tilt of [.05,.6]){
    let buzz=0
    const sim=play({mode:MODE.double},(sim,s)=>{
      sim.pad[axis]=s[S.time]>=.6&&s[S.time]<1.16?tilt:0
      if(s[S.saves])buzz=Math.max(buzz,s[hand])
    },2.5,120)
    const s=sim.state
    if(tilt===.05){
      assert.equal(s[S.lost],0)
      assert.equal(s[S.saves],1)
      assert.ok(buzz>.4)
    }else{
      assert.ok(s[S.lost]>60)
      assert.equal(s[S.saves],0)
      assert.equal(s[S.combo],0)
    }
    sim.dispose()
  }
})
test('regrabbing or passing on every frame cannot farm a streak or rescue a spare',()=>{
  const toss=play({level:29},(sim,s)=>sim.request(s[S.holder]<2?K.toss:K.grab),2.65)
  const s=toss.state
  assert.ok(s[S.catch]>=3)
  assert.deepEqual([s[S.job],s[S.progress],s[S.combo],s[S.style]],[7,0,0,0])
  toss.dispose()
  const pass=play({level:0},sim=>sim.request(K.pass),2.65)
  assert.ok(pass.state[S.pass]>=3)
  assert.equal(pass.state[S.combo],1)
  pass.dispose()
})
test('the same orbit spills and catches score identically on both graphics settings',()=>{
  function orbit(cheap){
    let t=0
    const sim=play({mode:MODE.orbit,cheap},(sim,s)=>{
      sim.pad[6]=.9*Math.sin(t*9)
      sim.pad[2]=.75*Math.cos(t*4)
      sim.pad[0]=s[S.streak]<.4?K.guard:K.brace
      t+=1/90
    },24,90)
    const s=sim.state
    assert.ok(s[S.drops]>0)
    assert.equal(s[S.phase],PHASE.result)
    const out=[s[S.lost],s[S.drops],s[S.score],s[S.time],s[S.style]]
    sim.dispose()
    return out
  }
  assert.deepEqual(orbit(true),orbit(false))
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
