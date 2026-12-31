// The training, the pub and the things that only a headset uses.
import test from 'node:test'
import assert from 'node:assert/strict'
import {core} from '../tools/balance.mjs'
import {Simulation} from '../site/sim.js'
import {configure,K,MODE,PHASE,S,STATUS,WORDS} from '../site/protocol.js'
import {sanitized} from '../site/progress.js'
import {tunes,pitch} from '../site/music.js'
import {campaign} from '../site/campaign.js'
import {modes} from '../site/catalog.js'

test('every telemetry word has a name',()=>{
  assert.equal(STATUS.length,WORDS.state)
  assert.equal(new Set(STATUS).size,WORDS.state)
})
test('training on a screen skips the steps about hands and can’t be lost',()=>{
  const sim=new Simulation(core,{mode:MODE.lesson});sim.start(true)
  const seen=[]
  let s=sim.step(1/60)
  for(let i=0;i<60*90&&s[S.phase]===PHASE.live&&!s[S.next];i++){
    if(seen.at(-1)!==s[S.step]){seen.push(s[S.step]);sim.pad[2]=1.4}
    // Spill the lot, then move on.
    if(i%240===239)sim.request(K.skip)
    s=sim.step(1/60)
    assert.ok(s.every(Number.isFinite))
  }
  assert.deepEqual(seen,[5,6,7,8,9,10,11,15])
  assert.equal(s[S.next],K.graduate)
  sim.dispose()
})
test('the pub knows every stop and rule by name',()=>{
  const {data}=configure({mode:MODE.pub,level:51,play:3,open:9,trophies:4})
  assert.equal(data[0],MODE.pub);assert.equal(data[1],51);assert.equal(data[28],9);assert.equal(data[141],4)
  assert.equal(data[160],campaign.length*2+modes.length)
  assert.ok(data.every(Number.isFinite))
})
test('a body that doesn’t fit is brought back into range',()=>{
  const {prefs}=sanitized({trained:'yes',trainedVR:true,prefs:{tall:9,reach:-4,travel:77,turning:1.4,comfort:NaN,music:-2}})
  assert.deepEqual([prefs.tall,prefs.reach,prefs.travel,prefs.turning,prefs.comfort,prefs.music],[.45,.65,3,1,.6,0])
  const p=sanitized({trained:'yes',trainedVR:true})
  assert.deepEqual([p.trained,p.trainedVR],[false,true])
})
test('the jukebox stays in time and in tune',()=>{
  for(const t of tunes){
    for(const line of [t.bass,...t.lead,t.kick,t.snap,t.hat])assert.equal(line.length,16,t.name)
    assert.equal(t.roots.length,8);assert.equal(t.minor.length,8)
    for(let bar=0;bar<8;bar++)for(const c of t.lead.join('').replaceAll('.','')){
      const n=pitch(t.roots[bar],t.minor[bar],+c)
      assert.ok(n>36&&n<96,t.name)
    }
  }
})

/** Rectangles of floor somebody at the bar can walk to. */
function floor(level){
  const sim=new Simulation(core,{level}),x=sim.x,at=x.at.scratch+256
  const n=x.e.beer_floor(x.h,at,1600)
  // Surveying the floor can grow Wasm memory and detach the previous buffer.
  const f=Array.from(new Float32Array(x.e.memory.buffer,at,n*4))
  sim.dispose()
  const rects=Array.from({length:n},(_,i)=>f.slice(i*4,i*4+4))
  return (px,pz)=>rects.some(([a,b,c,d])=>Math.abs(px-a)<=c&&Math.abs(pz-b)<=d)
}
test('every venue can be walked, to more than the end of the bar',()=>{
  for(const {id,name} of campaign){
    const on=floor(id)
    assert.ok(on(0,.3),name+': no floor at the bar')
    assert.ok(on(0,1.4),name+': nowhere to step back to')
    assert.ok(!on(0,-.6),name+': the bar can be walked through')
  }
})
test('water, and lava, are only for looking at',()=>{
  for(const id of [20,22,28,43]){
    const on=floor(id)
    for(const side of [-1,1])for(const z of [-3,0,1.6])assert.ok(!on(side*3.4,z),campaign[id].name+' at '+side*3.4+', '+z)
  }
})
