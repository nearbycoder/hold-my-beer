import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {Simulation} from '../site/sim.js'
import {core} from '../tools/balance.mjs'
import {K,MODE,S,PHASE,WORDS,configure,defaults} from '../site/protocol.js'
import {sanitized} from '../site/progress.js'
import {barLines} from '../site/catalog.js'
import {Barkeep} from '../site/barkeep.js'
import {band,songs} from '../site/music.js'
import {audioFiles,Sound} from '../site/sound.js'

test('every sound ships in the offline game and the headset has the same captions',()=>{
  const cache=readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8')
  assert.equal(new Set(audioFiles).size,audioFiles.length)
  for(const name of audioFiles){
    const path='assets/audio/'+name+'.mp3'
    assert.ok(statSync(new URL('../dist/'+path,import.meta.url)).size>1000,path)
    assert.ok(cache.includes('"'+path+'"'),path)
  }
  const b=configure().data
  let at=161
  for(let i=0;i<b[160];i++){
    const n=b[at++],text=String.fromCharCode(...b.subarray(at,at+n))
    if(i>=4)assert.ok(text.includes(barLines[i-4].words),text)
    at+=n
  }
  assert.equal(b[160],4+barLines.length)
  assert.equal(band.end-band.start,32)
})

test('a saved tune keeps its slot, including Off, with independent volume settings',()=>{
  for(const [i,name] of ['Off','Last Orders','Barrel Roll','Slow Pour'].entries()){
    const {prefs}=sanitized({prefs:{music:i,silent:true}})
    assert.equal(songs[prefs.music-1]?.name??'Off',name)
    assert.ok(prefs.silent&&prefs.captions)
  }
  const {prefs}=sanitized({prefs:{voiceVolume:0,effectsVolume:3,musicVolume:.35,captions:false}})
  assert.deepEqual([prefs.voiceVolume,prefs.effectsVolume,prefs.musicVolume,prefs.captions],[0,1,.35,false])
  assert.equal(songs[prefs.music-1],band)
  const sound=new Sound(prefs)
  sound.slap()
  assert.equal(prefs.music,0)
  sound.slap()
  assert.equal(prefs.music,1)
})

test('the barkeep greets once, praises an actual rim save once, and signs off only a win',()=>{
  const sim=new Simulation(core,{level:0}),s=sim.state,calls=new Barkeep(),heard=[]
  sim.start()
  for(let i=0;i<27*90;i++){
    sim.pad[2]=s[S.time]>=.6&&s[S.time]<1.16?.05:0
    sim.step(1/90)
    const before=calls.line,line=calls.follow(s,false,i/90)
    if(line&&line!==before)heard.push(barLines[line-1].clip)
    if(s[S.phase]===PHASE.result)break
  }
  assert.ok(s[S.saves]>1&&s[S.success]&&s[S.lost]>0)
  assert.deepEqual(heard,['bar-welcome','bar-what-a-save','bar-survived'])
  sim.dispose()
  const state=new Float32Array(WORDS.state)
  function tick(phase,time,room=false){state[S.phase]=phase;return calls.follow(state,room,time)}
  assert.equal(tick(PHASE.cinema,28),0)
  assert.equal(tick(PHASE.result,30),0)
  assert.equal(tick(PHASE.count,31),0)
  assert.equal(tick(PHASE.count,32),0)
  tick(PHASE.live,33)
  state[S.streak]=10;state[S.timer]=20;state[S.saves]=1
  assert.equal(tick(PHASE.live,34),0,'warning 0 is an approaching bump')
  state[S.warning]=99
  assert.equal(tick(PHASE.live,35),0,'never queue an old save')
  state[S.saves]++
  assert.equal(tick(PHASE.live,37),3)
  assert.equal(tick(PHASE.paused,38),0)
  tick(PHASE.live,40)
  assert.equal(tick(PHASE.result,42),0,'no toast on a loss')
  state[S.success]=1
  tick(PHASE.live,50)
  assert.equal(tick(PHASE.result,53),5,'dry run')
  calls.reset()
  assert.equal(tick(PHASE.count,60,true),0)
  assert.equal(tick(PHASE.live,61,true),0)
})

test('restarting during the greeting clears its caption without another welcome',()=>{
  const sim=new Simulation(core),s=sim.state,calls=new Barkeep()
  sim.start()
  for(let i=0;i<30;i++){sim.step(1/90);calls.follow(s,false,i/90)}
  assert.equal(calls.line,1)
  sim.request(K.again)
  for(let i=30;i<140;i++){
    sim.step(1/90)
    assert.equal(s[S.phase],PHASE.count)
    assert.equal(calls.follow(s,false,i/90),0)
  }
  sim.dispose()
})

test('only a current, uninterrupted welcome can wait for decode or audio unlock',()=>{
  for(const action of ['decode','resume','mute','voice','pause','restart','expire','exit']){
    const sound=new Sound({...defaults,music:0,effectsVolume:0})
    const s=new Float32Array(WORDS.state),played=[]
    const gain={gain:{setTargetAtTime(){}}}
    sound.ctx={state:action==='resume'?'suspended':'running',currentTime:0,
      createBufferSource:()=>({connect(){},stop(){},start(){played.push(this.buffer)}})}
    sound.score=sound.effects=sound.speech=sound.gain=gain
    const tick=()=>sound.follow(s,{room:false,xr:false,level:0})
    const name=barLines[0].clip
    try{
      s[S.phase]=PHASE.count
      tick()
      sound.calls.greetAt=0
      if(action==='resume')sound.samples[name]=name
      assert.equal(tick(),1)
      assert.deepEqual(played,[])
      if(action==='mute'||action==='voice'){
        const k=action==='mute'?'silent':'voiceVolume'
        sound.prefs[k]=action==='mute'?true:0;sound.set()
        sound.prefs[k]=defaults[k];sound.set()
      }
      if(action==='pause'){s[S.phase]=PHASE.paused;tick();s[S.phase]=PHASE.count}
      if(action==='restart')s[S.round]++
      if(action==='expire')sound.calls.until=0
      if(action==='exit')sound.stop()
      sound.samples[name]=name
      sound.ctx.state='running'
      tick();tick()
      assert.deepEqual(played,action==='decode'||action==='resume'?[name]:[],action)
    }finally{sound.stop()}
  }
})

test('the first cake flies past a dodge but splats on a hit, and the spare only sounds on capture',()=>{
  for(const hz of [30,90,144])for(const catchIt of [false,true]){
    const sim=new Simulation(core,{mode:MODE.sandbox,level:5}),s=sim.state
    sim.start(true);sim.step(0)
    let fly=0,splat=0,spare=0
    for(let i=0;i<10*hz;i++){
      if(catchIt){
        sim.pad[0]=s[S.spare]?0:s[S.streak]<.4?K.guard:K.brace
        if(s[S.catchReady])sim.request(K.grab)
        if(s[S.spare])sim.pad[6]=-.96
      }
      sim.step(1/hz)
      const mask=s[S.sound]
      if(mask&131072)fly++
      if(mask&262144){assert.ok(mask&2);splat++}
      if(mask&524288){assert.ok(mask&8);spare++}
    }
    assert.deepEqual([fly,splat,spare],[1,+!catchIt,+catchIt],hz+' Hz')
    sim.dispose()
  }
})

test('a specific sample replaces the generic contact, with a fallback for a missing file',()=>{
  const sound=new Sound({...defaults}),played=[]
  sound.ctx={state:'running',currentTime:0}
  sound.sample=name=>played.push(name)
  for(const k of ['splat','spare','clink','thump'])sound.samples[k]={}
  sound.play(262144|2);sound.play(524288|8)
  delete sound.samples.splat;delete sound.samples.spare
  sound.play(262144|2);sound.play(524288|8)
  assert.deepEqual(played,['splat','spare','thump','clink'])
})
