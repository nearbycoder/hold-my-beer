// End-to-end playtest in Chrome, on desktop, phone and an emulated Quest 3.
// Plays dist/, or a published copy with SITE_URL=https://â€¦ node tools/playtest.mjs
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {availableParallelism} from 'node:os'
import {fixture} from './browser.mjs'
import {install,embody} from './headset.mjs'
const shots='.local/playtest'
mkdirSync(shots,{recursive:true})
const only=process.argv[2]
let failed=0
// Below ten frames a second the game runs slower than the clock, as it should. So wait for frames
// and game time, never for the clock, and be patient. THROTTLE=8 imitates a very slow machine.
const throttle=Number(process.env.THROTTLE)||1
const patience=throttle>1||process.env.CI?6:1
const until=(page,test,ms,arg=null)=>page.waitForFunction(test,arg,{timeout:ms*patience})
const frames=(page,n)=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)},n)
const played=async(page,seconds)=>{
  const now=await page.evaluate(()=>window.__beer.player.sim.state[1])
  await until(page,t=>window.__beer.player.sim.state[1]>=t,seconds*4000+3000,now+seconds)
}
// Every check has a browser of its own, so several run at once. JOBS=1 runs them in a row.
const checks=[]
const check=(...args)=>{if(!only||args[0].includes(only))checks.push(args)}
async function perform(name,size,body,setup){
  const rig=await fixture(...size)
  if(process.env.SITE_URL)rig.url=process.env.SITE_URL.replace(/\/$/,'')
  rig.page.setDefaultTimeout(30000*patience)
  if(throttle>1)await (await rig.page.context().newCDPSession(rig.page)).send('Emulation.setCPUThrottlingRate',{rate:throttle})
  const began=Date.now()
  try{
    await setup?.(rig)
    await body(rig)
    assert.deepEqual(rig.errors,[],'browser errors')
    console.log('ok   '+name+' ('+Math.round((Date.now()-began)/1000)+' s)')
  }catch(e){
    failed++
    console.error('FAIL '+name+'\n     '+e.message.split('\n').slice(0,5).join('\n     '))
    if(process.env.GITHUB_ACTIONS)console.log('::error title=Playtest: '+name+'::'+e.message.split('\n').slice(0,6).join('%0A'))
    await rig.page.screenshot({path:shots+'/'+name.replace(/\W+/g,'-')+'.png'}).catch(()=>{})
  }finally{await rig.close()}
}
const saved=(page,data)=>page.addInitScript(data=>{if(!localStorage.getItem('hold-my-beer.v1'))localStorage.setItem('hold-my-beer.v1',JSON.stringify(data))},data)
const profile=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hold-my-beer.v1')))
const brief=page=>page.waitForSelector('.brief [data-cmd=start]',{timeout:45000*patience})

const enter=async(page,url)=>{
  await saved(page,{trained:true})
  await page.goto(url)
  await page.click('#play-now')
  await brief(page)
  await page.keyboard.press('Enter')
  await page.waitForSelector('#hud:not([hidden])')
}
// Tap the actual post-compressor output. Record levels and clip names only.
const listen=page=>page.addInitScript(()=>{
  const meter=window.meter={plays:[],max:0,outputs:0}
  // 'ended' waits for the main thread, even if the old loop stopped long
  // before the next draw. Count overlaps on the audio clock.
  const loops=new Map()
  Object.defineProperty(meter,'loops',{get(){
    let playing=0
    for(const [node,until] of loops)if(node.context.currentTime<until)playing++
    return playing
  }})
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(out,...args){
    if(out===this.context.destination){
      meter.outputs++
      meter.ceiling=this.curve
      meter.tap=this.context.createAnalyser()
      connect.call(this,meter.tap)
    }
    return connect.call(this,out,...args)
  }
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
    const bank=window.__beer?.sound.samples??{}
    const name=Object.keys(bank).find(k=>bank[k]===this.buffer)
    if(name)meter.plays.push(name)
    if(name&&this.loop){
      loops.set(this,Infinity)
      const stop=this.stop
      this.stop=(at=0)=>{stop.call(this,at);loops.set(this,at)}
      this.addEventListener('ended',()=>loops.delete(this))
      meter.max=Math.max(meter.max,meter.loops)
    }
    return start.call(this,...args)
  }
  meter.peak=async()=>{
    const data=new Float32Array(meter.tap.fftSize)
    let peak=0
    for(let i=0;i<15;i++){
      await new Promise(r=>setTimeout(r,16))
      meter.tap.getFloatTimeDomainData(data)
      for(const v of data)peak=Math.max(peak,Math.abs(v))
    }
    return peak
  }
})
// The entire spoken line can fit between two draws on a software renderer.
// Keep its peak on the audio thread, without recording any samples.
const watchLine=page=>page.evaluate(async()=>{
  const ctx=meter.tap.context
  const code=`registerProcessor('line-peak',class extends AudioWorkletProcessor{
    process([input]){
      for(const channel of input)for(const sample of channel){
        const x=Math.abs(sample)
        if(x>(this.peak||0))this.peak=x
      }
      if(this.peak>(this.sent||0))this.port.postMessage(this.sent=this.peak)
      return true
    }
  })`
  const src=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  try{await ctx.audioWorklet.addModule(src)}finally{URL.revokeObjectURL(src)}
  const capture=new AudioWorkletNode(ctx,'line-peak',{numberOfOutputs:0})
  capture.port.onmessage=e=>meter.linePeak=e.data
  meter.tap.connect(capture)
})
const audible=async(page,on)=>{
  if(!on)await page.waitForTimeout(300)
  const level=await page.evaluate(()=>meter.peak())
  assert.ok(on?level>.0005&&level<1:level<.0001,'peak '+level+' while '+(on?'playing':'silent'))
}
check('sound: a gesture starts one mix, the sliders isolate it and breaks silence it',[1100,690],async({page,url})=>{
  await listen(page)
  await page.goto(url+'/?play')
  await brief(page)
  assert.equal(await page.evaluate(()=>!!window.__beer.sound.ctx),false)
  await page.click('.brief [data-cmd=start]')
  await until(page,()=>window.__beer.sound.box.loop,10000)
  await page.evaluate(()=>window.__beer.sound.ready)
  const decoded=await page.evaluate(()=>Object.values(window.__beer.sound.samples).map(b=>{
    const data=b.getChannelData(0)
    let peak=0
    for(const v of data)peak=Math.max(peak,Math.abs(v))
    return [b.duration,peak]
  }))
  assert.equal(decoded.length,17)
  assert.ok(decoded.every(([length,peak])=>length>.15&&peak>.01&&peak<=1),JSON.stringify(decoded))
  // The master should pass ordinary sounds unaltered and leave peak headroom
  // even if spatial impacts arrive together before the compressor reacts.
  assert.ok(await page.evaluate(()=>meter.ceiling.every((level,i,curve)=>{
    const input=i*2/(curve.length-1)-1
    return Math.abs(input)<.63?Math.abs(input-level)<.0001:Math.abs(level)<.9&&input*level>0
  })))
  await until(page,()=>window.__beer.player.phase===2,12000)
  await audible(page,true)
  const mix=(musicVolume,effectsVolume,voiceVolume)=>page.evaluate(prefs=>{
    const sound=window.__beer.sound
    Object.assign(sound.prefs,prefs);sound.set()
  },{musicVolume,effectsVolume,voiceVolume})
  await mix(0,0,0);await audible(page,false)
  await mix(1,0,0);await until(page,()=>window.__beer.sound.box.loop,5000);await audible(page,true)
  await page.keyboard.press('KeyR')
  await until(page,()=>window.__beer.player.phase===1,5000)
  await audible(page,true)
  assert.equal(await page.evaluate(()=>meter.max),1)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#curtain.paused')
  await audible(page,false)
  await mix(0,1,0)
  await page.keyboard.press('Escape')
  await until(page,()=>window.__beer.player.phase===2,6000)
  await audible(page,true)
  await page.click('#session-bar [data-sound]')
  await audible(page,false)
  await page.click('#session-bar [data-sound]')
  await audible(page,true)
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await page.waitForSelector('#curtain.paused')
  await audible(page,false)
  assert.equal(await page.evaluate(()=>meter.outputs),1)
})
check('sound: the barkeep can play alone, with captions on a narrow screen',[390,780],async({page,url})=>{
  await listen(page)
  await saved(page,{trained:true,prefs:{effectsVolume:0,musicVolume:0}})
  await page.goto(url)
  await page.click('#play-now');await brief(page)
  await page.evaluate(()=>window.__beer.sound.ready)
  await watchLine(page)
  await page.click('.brief [data-cmd=start]')
  await until(page,()=>document.querySelector('.barkeep')?.textContent.includes('Loose Tap'),8000)
  await until(page,()=>meter.linePeak>.0005,5000)
  assert.ok(await page.evaluate(()=>meter.linePeak<1))
  assert.deepEqual(await page.evaluate(()=>meter.plays),['bar-welcome'])
  await page.keyboard.press('Escape')
  await page.waitForSelector('#curtain.paused')
  await audible(page,false)
  await page.keyboard.press('KeyR')
  await until(page,()=>window.__beer.player.phase===1,5000)
  await page.waitForTimeout(650)
  assert.deepEqual(await page.evaluate(()=>meter.plays),['bar-welcome'])
  await audible(page,false)
})
check('sound: a direct link prepares the welcome and both glasses fit by the timer',[320,640],async({page,url})=>{
  await listen(page)
  await page.goto(url+'/?play')
  await brief(page)
  assert.ok(await page.evaluate(async()=>!window.__beer.sound.ctx&&(await window.__beer.sound.welcome)?.ok))
  // Hold decoded samples until the caption has already appeared, as on a
  // cold start. The clip must still play once, with the caption visible.
  await page.evaluate(()=>{
    const decode=AudioContext.prototype.decodeAudioData
    const gate=new Promise(resolve=>{
      const poll=setInterval(()=>{
        if(window.__beer.sound.calls.line===1){clearInterval(poll);resolve()}
      },16)
    })
    AudioContext.prototype.decodeAudioData=async function(...args){
      const clip=await decode.apply(this,args)
      await gate
      return clip
    }
  })
  await page.click('.brief [data-cmd=start]')
  await until(page,()=>meter.plays.includes('bar-welcome'),8000)
  const clear=()=>page.evaluate(()=>{
    const boxes=Array.from(document.querySelectorAll('.liquid-readout,.health,.timer,#session-bar'),el=>el.getBoundingClientRect())
    return boxes.every((a,i)=>boxes.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top))
  })
  assert.ok(await clear())
  await page.evaluate(()=>window.__beer.player.open({mode:3}))
  await brief(page)
  await page.click('.brief [data-cmd=start]')
  await page.waitForSelector('#hud:not([hidden]) [data-cup="1"]')
  for(const [width,height] of [[320,640],[390,780],[741,390],[844,390]]){
    await page.setViewportSize({width,height});await frames(page,2)
    assert.ok(await clear(),'overlap at '+width+'px')
  }
  assert.equal(await page.evaluate(()=>meter.plays.filter(n=>n==='bar-welcome').length),1)
})
check('sound: missing samples leave captions and an oscillator tune, missing Web Audio still plays',[1000,630],async({page,url})=>{
  await page.addInitScript(()=>{if(window.AudioContext)AudioContext.prototype.decodeAudioData=async()=>{throw Error('no codec')}})
  await page.goto(url+'/?play');await brief(page)
  await page.click('.brief [data-cmd=start]')
  await until(page,()=>document.querySelector('.barkeep')?.textContent.includes('Loose Tap'),8000)
  await until(page,()=>window.__beer.sound.box.pick===0,8000)
  assert.equal(await page.evaluate(()=>Object.keys(window.__beer.sound.samples).length),0)
  await page.addInitScript(()=>{window.AudioContext=undefined})
  await page.goto(url+'/?play&stage=1');await brief(page)
  await page.click('.brief [data-cmd=start]')
  await until(page,()=>document.querySelector('.barkeep')?.textContent.includes('Loose Tap'),8000)
  await until(page,()=>window.__beer.player.phase===2,9000)
})
check('pause stops the clock, restart and home work',[1280,720],async({page,url})=>{
  await enter(page,url)
  await page.waitForFunction(()=>document.querySelector('.countdown')?.textContent==='',null,{timeout:9000*patience})
  await page.keyboard.press('Escape')
  await page.waitForSelector('#curtain.paused')
  const clock=await page.textContent('.timer b')
  await page.waitForTimeout(1300)
  assert.equal(await page.textContent('.timer b'),clock)
  await page.keyboard.press('Escape')
  await until(page,t=>document.querySelector('.timer b').textContent!==t,5000,clock)
  await page.keyboard.press('KeyR')
  await page.waitForFunction(()=>window.__beer.player.phase===1,null,{timeout:9000*patience})
  await page.click('#session-bar [data-cmd=home]')
  await page.waitForSelector('#home:not([hidden])')
  assert.equal(await page.evaluate(()=>document.body.classList.contains('playing')),false)
})
check('desktop round, report, replay and progress',[1280,720],async({page,url})=>{
  await listen(page)
  await enter(page,url)
  await page.waitForSelector('.paper-slip',{timeout:45000*patience})
  const p=await profile(page)
  assert.equal(p.runs,1);assert.equal(p.records.length,1)
  assert.ok((await page.textContent('.incident')).includes('Glass survived!'))
  await page.click('[data-cmd=replay]')
  await page.waitForSelector('#curtain.cinema')
  await audible(page,false)
  await page.click('[data-cmd=cut]')
  // Seek near the end and let it run out.
  await page.locator('#seek').evaluate(e=>{e.dispatchEvent(new Event('pointerdown'));e.value=900;e.dispatchEvent(new Event('input'))})
  await frames(page,8)
  await page.locator('#seek').evaluate(e=>e.dispatchEvent(new Event('change')))
  await page.waitForSelector('.paper-slip',{timeout:25000*patience})
  assert.deepEqual(await page.evaluate(()=>meter.plays.filter(n=>['bar-survived','toast'].includes(n))),['bar-survived','toast'])
  await page.keyboard.press('KeyR')
  await page.waitForSelector('#hud:not([hidden])')
  await page.click('#session-bar [data-cmd=home]')
  await page.waitForSelector('#home:not([hidden])')
  assert.equal(await page.evaluate(()=>document.body.classList.contains('playing')),false)
})
check('every mode opens from setup and starts',[1100,760],async({page,url})=>{
  await saved(page,{stamps:40,prefs:{noAlcohol:true}})
  await page.goto(url)
  for(let mode=0;mode<13;mode++){
    await page.click('nav [data-open=modes]')
    await page.click('[data-mode="'+mode+'"]')
    await page.click('#setup [data-cmd=launch]')
    await brief(page)
    await page.click('[data-cmd=start]')
    await page.waitForSelector('#hud:not([hidden])')
    await page.waitForTimeout(350)
    await page.click('#session-bar [data-cmd=home]')
    await page.waitForSelector('#home:not([hidden])')
  }
})
check('sandbox course, modifiers and party turns',[1100,760],async({page,url})=>{
  await saved(page,{stamps:40,prefs:{players:2}})
  await page.goto(url)
  await page.click('nav [data-open=modes]');await page.click('[data-mode="10"]')
  await page.locator('#sheet summary').click()
  await page.locator('#pattern').click({position:{x:60,y:40}})
  await page.locator('#pattern').focus()
  await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter')
  assert.equal(await page.locator('#pattern b').count(),2)
  await page.locator('input[name=modifier]').nth(1).check()
  await page.click('#setup [data-cmd=launch]')
  await brief(page)
  await page.click('#session-bar [data-cmd=home]')
  await page.click('nav [data-open=modes]');await page.click('[data-mode="7"]')
  await page.fill('[name=name0]','Ann');await page.fill('[name=name1]','<b>Bo')
  await page.click('#setup [data-cmd=launch]')
  await brief(page)
  assert.match(await page.textContent('.player-label'),/Ann.*Turn 1 of 2/)
  await page.click('[data-cmd=start]')
  await page.waitForSelector('.paper-slip',{timeout:45000*patience})
  await page.click('.paper-slip [data-cmd=next]')
  await brief(page)
  assert.match(await page.textContent('.player-label'),/bBo.*Turn 2 of 2/)
})
check('phone layout has no overflow and plays by touch',[390,780],async({page,url})=>{
  await saved(page,{trained:true})
  await page.goto(url)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.click('#play-now');await brief(page)
  await page.click('[data-cmd=start]')
  await page.waitForSelector('.hotbar')
  const box=await page.evaluate(()=>[...document.querySelectorAll('.hotkey,.readouts,.timer,.reticle')].filter(e=>!e.hidden).map(e=>e.getBoundingClientRect()).every(r=>r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight))
  assert.ok(box,'a control is off screen')
  const cue=await until(page,()=>{
    const label=document.querySelector('.callout')
    if(!label?.textContent.includes('Tomato'))return false
    const r=label.getBoundingClientRect(),keys=document.querySelector('.hotbar').getBoundingClientRect()
    return [r.top/innerHeight,r.bottom<=keys.top,r.left>=0&&r.right<=innerWidth]
  },14000)
  const [top,above,inside]=await cue.jsonValue()
  assert.ok(top>.65&&above&&inside,'keep the incoming tomato, the cue and the controls separate')
  await page.dispatchEvent('[data-act=guard]','pointerdown',{pointerId:5,pointerType:'touch',bubbles:true}).catch(()=>{})
  await page.screenshot({path:shots+'/phone.png'})
})
check('portrait touch: catch a spare and dodge left from the edge of the screen',[390,780],async({page,url})=>{
  await listen(page)
  await page.clock.install()
  await page.goto(url+'/?play&stage=5')
  await brief(page);await page.click('[data-cmd=start]')
  // On a busy software renderer the round trips for a tap and a drag can
  // take a whole second. Advance the browser one slow display frame at a
  // time so the delay is measured from the visible cue, even on a fast GPU.
  await page.clock.pauseAt(new Date(Date.now()+10000))
  await page.evaluate(()=>window.__beer.sound.ready)
  const cdp=await page.context().newCDPSession(page)
  const press=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]})
  const move=await page.locator('[data-act=move]').boundingBox()
  const toss=await page.locator('[data-act=toss]').boundingBox()
  const frame=()=>page.clock.fastForward(100)
  const read=()=>page.evaluate(()=>{
    const s=window.__beer.player.sim.state
    const shown=selector=>{
      const node=document.querySelector(selector)
      if(!node?.checkVisibility())return ''
      const r=node.getBoundingClientRect()
      return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight?node.textContent:''
    }
    return {cue:shown('.callout'),next:shown('.action-note'),catching:!!shown('[data-act=toss].wanted'),
      time:s[1],lead:s[74],hits:s[15],dodges:s[16],caught:s[17],spare:s[59],x:s[25],
      first:s[3],second:s[4],both:s[50],style:s[21],combo:s[51]}
  })
  const advance=async(test,limit)=>{
    let state
    for(let i=0;i<limit;i++){
      await frame()
      state=await read()
      if(test(state))return state
    }
    assert.fail('missed the cue '+JSON.stringify(state))
  }
  const ready=await advance(s=>s.catching&&s.cue==='Catch now!',200)
  await frame()
  const tap=await read()
  await press('touchStart',toss.x+toss.width/2,toss.y+toss.height/2)
  await press('touchEnd')
  const cue=await advance(s=>s.cue.includes('Dodge left'),5)
  const lead=tap.next.includes('dodge left')?tap.lead:cue.lead
  assert.ok(lead>.8&&lead<=1.12,'dodge lead '+lead)
  assert.ok(cue.caught===1&&cue.spare>0&&cue.style>ready.style,JSON.stringify(cue))
  // React for half a second, then slide to the screen edge over 100 ms.
  for(let i=0;i<5;i++)await frame()
  await press('touchStart',move.x+move.width/2,move.y+move.height/2)
  await frame()
  await press('touchMove',6,move.y+move.height/2)
  const drag=await read()
  assert.ok(Math.abs(drag.time-cue.time-.6)<.01,JSON.stringify({cue,drag}))
  const after=await advance(s=>s.time>10,15)
  await press('touchEnd')
  assert.ok(after.hits===cue.hits&&after.dodges===cue.dodges+1&&after.x<-.12,JSON.stringify({cue,drag,after}))
  assert.ok(after.caught===1&&after.spare>0&&after.both&&after.first>0&&after.second>50,JSON.stringify(after))
  assert.ok(after.style>cue.style&&after.combo>cue.combo,JSON.stringify(after))
  assert.deepEqual(await page.evaluate(()=>meter.plays.filter(n=>['spare','cake-pass','splat'].includes(n))),['spare','cake-pass'])
})
check('landscape touch: a drag down from Move clears the pole',[852,393],async({page,url})=>{
  await page.goto(url+'/?play&stage=40')
  await brief(page);await page.click('[data-cmd=start]')
  await until(page,()=>document.querySelector('.callout')?.textContent==='Lower the glass!',14000)
  const b=await page.locator('[data-act=move]').boundingBox()
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:b.x+b.width/2,y}]:[]})
  await touch('touchStart',b.y+b.height/2)
  await touch('touchMove',page.viewportSize().height-6)
  await until(page,()=>document.querySelector('.callout')?.textContent==='Hold it there!',7000)
  await until(page,()=>window.__beer.player.sim.state[116]===1,7000)
  await touch('touchEnd')
  await until(page,()=>!document.querySelector('.callout.clear'),3000)
})
check('videos load and dialogs close with Escape',[1280,720],async({page,url})=>{
  await page.goto(url)
  for(const name of ['trailer','spill']){
    await page.evaluate(n=>document.querySelector('[data-video='+n+']').click(),name)
    await page.waitForFunction(()=>document.querySelector('dialog video')?.readyState>=2,null,{timeout:15000*patience})
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('dialog[open]').count(),0)
  }
})
check('installed copy plays offline',[1100,720],async({page,url})=>{
  await page.goto(url)
  await page.evaluate(()=>navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready))
  await page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:20000*patience})
  await page.context().setOffline(true)
  await page.goto(url+'/?play&stage=39')
  await brief(page)
  await page.click('[data-cmd=start]')
  await page.waitForSelector('#hud:not([hidden])')
  await page.evaluate(()=>window.__beer.sound.ready)
  assert.equal(await page.evaluate(()=>Object.keys(window.__beer.sound.samples).length),17)
  await page.context().setOffline(false)
})
check('first shift on a screen, by keyboard',[1280,720],async({page,url})=>{
  await page.goto(url)
  await page.click('#play-now')
  await page.click('#curtain [data-cmd=start]')
  await page.waitForSelector('#hud:not([hidden])')
  const step=()=>page.evaluate(()=>window.__beer.player.sim.state[85])
  const past=n=>until(page,n=>window.__beer.player.sim?.state[85]>n||window.__beer.player.sim?.config.mode===0,30000,n)
  assert.equal(await step(),5,'starts with carrying the glass')
  const toward=()=>page.evaluate(()=>window.__beer.player.sim.state[60]>0?'KeyD':'KeyA')
  const served=()=>page.evaluate(()=>window.__beer.player.sim.state[87])
  for(let i=0;i<4&&await step()===5;i++){
    const key=await toward(),n=await served()
    await page.keyboard.down(key)
    await until(page,n=>{const s=window.__beer.player.sim.state;return s[87]>n||s[85]>5},8000,n)
    await page.keyboard.up(key);await frames(page,30)
  }
  await past(5)
  await page.mouse.move(640,360);await page.mouse.down();await page.mouse.move(980,360,{steps:8})
  await past(6);await page.mouse.up()
  while(await step()===7){
    await until(page,()=>{const s=window.__beer.player.sim.state;return s[85]>7||s[74]<.4},20000)
    await page.keyboard.down('Space');await frames(page,40);await page.keyboard.up('Space')
  }
  await past(7)
  await page.keyboard.down('ShiftLeft');await past(8);await page.keyboard.up('ShiftLeft')
  for(let i=0;i<12&&await step()===9;i++){
    const key=await page.evaluate(()=>window.__beer.player.sim.state[73]>0?'KeyD':'KeyA')
    await page.keyboard.down(key);await frames(page,40)
    await page.keyboard.press('KeyE');await frames(page,50);await page.keyboard.up(key)
  }
  await past(9);await page.keyboard.press('KeyQ')
  await past(10);await page.keyboard.press('KeyF')
  await past(11)
  await until(page,()=>window.__beer.player.sim?.config.mode===0,20000)
  assert.equal((await profile(page)).trained,true)
})
// Everything below happens in an emulated Quest 3, and only by hand.
async function wear({page,url},where,seated={trained:true,trainedVR:true}){
  if(seated)await saved(page,seated)
  await page.goto(url)
  await page.waitForFunction(()=>document.querySelector('#play-now').textContent.includes('VR'))
  await page.click('#play-now')
  await until(page,()=>window.__beer.player.headset.xr&&window.__beer.player.sim,20000)
  await embody(page)
  if(where)await page.evaluate(async where=>{const p=window.__beer.player;await p.open(where)},where)
  await page.evaluate(()=>me.rest(75))
}
const as=page=>(f,a)=>page.evaluate(f,a)
const mode=(page,m)=>until(page,m=>!window.__beer.player.busy&&window.__beer.player.sim?.config.mode===m,20000,m)
const lesson=async(page,from)=>{for(let i=0;i<30&&await page.evaluate(()=>me.step)<from;i++)await page.evaluate(async()=>{window.__beer.player.sim.request(2097152);await me.rest(8)})}
const passed=async(page,k)=>{
  const ok=await page.evaluate(k=>me.until(s=>s[me.S.step]>k,16),k)
  assert.ok(ok,'stuck at step '+k+': '+(ok?'':await where(page)))
  await page.evaluate(()=>me.rest(50))
}
const where=page=>page.evaluate(()=>{const s=me.state(),S=me.S;return JSON.stringify({phase:s[S.phase],time:s[S.time],holder:s[S.holder],cup:[s[S.cupX],s[S.cupY],s[S.tipX]],hands:me.at,ear:[s[S.earX],s[S.earY],s[S.earZ]]})})
const vr=[1280,720]
check('VR training: greet, fit the bar, reach, slap, grab, carry, spill',vr,async rig=>{
  const {page}=rig,go=as(page)
  await wear(rig,null,null)
  assert.equal(await go(()=>window.__beer.player.sim.config.mode),13,'the first visit is the lesson')
  assert.equal(await go(()=>[...document.querySelectorAll('#curtain,#hud')].some(e=>e.getClientRects().length)),false,'no flat menus in VR')
  await go(async()=>{for(let i=0;i<5;i++){await me.move('right',.34,1.42,-.4,9);await me.move('right',.12,1.42,-.4,9)}});await passed(page,0)
  await go(async()=>{await me.move('right',.28,1.12,-.24);await me.move('right',.245,1.13,-.355,14);await me.grip('right');await me.pull('right',-.05)})
  assert.ok(Math.abs(await go(()=>me.state()[me.S.tall])-.05)<.02,'pulling the handle down raises the player')
  await go(async()=>{await me.grip('right',false);await me.move('right',.25,1.25,-.2);await me.push(-.10,-.36,'left')});await passed(page,1)
  await go(async()=>{me.move('left',-.17,1.38,-.63);await me.move('right',.17,1.38,-.63);await me.rest(90)});await passed(page,2)
  await go(async()=>{await me.move('left',-.3,1.2,-.25);await me.push(0,-.40,'right')});await passed(page,3)
  await go(()=>me.take('right'));await passed(page,4)
  await go(async()=>{for(let i=0;i<3&&me.step===5;i++){const s=me.state(),k=s[me.S.done];await me.move('right',s[me.S.targetX]+.066,1.30,-.52,30);await me.until(s=>s[me.S.done]>k||s[me.S.step]>5,6)}});await passed(page,5)
  await go(async()=>{await me.move('right',.12,1.35,-.45);await me.tilt('right',-1.15,40);await me.rest(20);await me.tilt('right',0)});await passed(page,6)
  const p=await until(page,()=>window.__beer.profile.prefs.tall!==0,5000).then(()=>go(()=>window.__beer.profile.prefs.tall))
  assert.ok(p>.02,'the height is remembered')
},({page})=>install(page))
check('VR training: swat, brace, throw, swap, trust Buddy, set down',vr,async rig=>{
  const {page}=rig,go=as(page)
  await wear(rig,{mode:13});await lesson(page,7)
  await go(async()=>{if(me.state()[me.S.holder]===4)await me.take('right');await me.move('right',.12,1.33,-.45)})
  await go(async()=>{for(let i=0;i<60&&me.step===7;i++){const c=await me.cup();await me.move('left',c[0]-.10,c[1]+.02,-.62,10);await me.move('left',c[0]+.03,c[1]+.04,-.64,10)}});await passed(page,7)
  await go(async()=>{await me.move('left',-.27,1.2,-.4);await me.move('left',-.27,1.06,-.59,20);await me.grip('left')});await passed(page,8)
  await go(()=>me.grip('left',false))
  await go(async()=>{for(let i=0;i<5&&me.step===9;i++){
    await me.move('left',-.44,1.2,-.3);await me.move('left',-.44,1.02,-.35,18);await me.grip('left')
    await me.move('left',-.35,1.3,-.2,20);await me.toss('left',me.state()[me.S.targetX]);await me.rest(70)}});await passed(page,9)
  await go(async()=>{await me.take('left');await me.grip('right',false)});await passed(page,10)
  await go(async()=>{await me.move('right',.3,1.15,-.25);await me.move('left',.25-.066,1.235,-.565,34);await me.until(s=>s[me.S.holder]===3,6);await me.grip('left',false);await me.rest(80);await me.take('left')});await passed(page,11)
  await go(async()=>{await me.move('left',-.12,1.06,-.42);await me.move('left',-.12,1.0,-.42,16);await me.rest(10);await me.grip('left',false)});await passed(page,12)
},({page})=>install(page))
check('VR training: walk, turn, come back, get hired and play a round',vr,async rig=>{
  const {page}=rig,go=as(page)
  await wear(rig,{mode:13},{trained:true,trainedVR:true});await lesson(page,13)
  await go(async()=>{await me.stick('right',-1,0,8);await me.rest(20)})
  assert.ok(Math.abs(await go(()=>me.state()[me.S.yaw]))>.4,'a flick turns')
  assert.ok(await go(()=>me.walkTo(-1.9,-1.4)),'walked to the footprints');await passed(page,13)
  await go(async()=>{await me.stick('right',1,0,8)});await go(()=>me.walkTo(0,0));await passed(page,14)
  await go(()=>me.push(0,-.36,'right'));await mode(page,0)
  await go(async()=>{await me.rest(75);await me.take('right');await me.move('right',.07,1.33,-.47)})
  assert.ok(await go(()=>me.until(s=>s[me.S.phase]===2,8)),'taking the glass starts the round')
  // Tipping the wrist spills. Then a controller dies, and the round waits.
  const before=await go(()=>me.state()[me.S.total])
  await go(async()=>{await me.tilt('right',-1,14);await me.rest(20);await me.tilt('right',0,14)})
  assert.ok(await go(()=>me.state()[me.S.total])<before-4,'a tipped glass spills')
  await go(()=>{headset.controllers.right.connected=false})
  await until(page,()=>window.__beer.player.sim.state[0]===5,8000)
  await go(async()=>{headset.controllers.right.connected=true;await me.grip('right',false);await me.rest(40);await me.take('right')})
  assert.ok(await go(()=>me.until(s=>s[me.S.phase]===2,8)),'picking it up again carries on')
},({page})=>install(page))
check('VR pub: posters, drink, glass, rules, fitting, and a glass that takes you there',vr,async rig=>{
  const {page}=rig,go=as(page)
  await wear(rig);await mode(page,14)
  const at=k=>go(k=>me.state()[me.S[k]],k),prefs=()=>go(()=>({...window.__beer.profile.prefs}))
  await go(()=>me.push(.22,-.50,'right'));assert.equal(await at('pick'),1,'MORE turns the page')
  await go(()=>me.push(-.22,-.50,'left'));assert.equal(await at('pick'),0,'BACK turns it back')
  await go(()=>me.push(-.56,-.27,'left'));assert.equal(await at('play'),1,'RULES changes the mode')
  const old=await prefs()
  await go(()=>me.push(-.41,-.42,'left'));await until(page,d=>!window.__beer.player.busy&&window.__beer.profile.prefs.drink!==d,12000,old.drink)
  await go(()=>me.rest(75));assert.equal(await at('play'),1,'and the rules stay')
  await go(()=>me.push(-.36,-.22,'left'));await go(()=>me.rest(50))
  await go(async()=>{await me.push(-.16,-.40,'left');await me.push(.50,-.27,'right')})
  assert.ok(Math.abs((await prefs()).reach-old.reach-.05)<.001,'REACH + is remembered')
  await go(async()=>{await me.rest(50);await me.take('right')});await mode(page,1)
},({page})=>install(page))
check('VR pub: a seated player can lift at the warning and hold until the pole passes',vr,async rig=>{
  const {page}=rig,go=as(page)
  await wear(rig,null,{trained:true,trainedVR:true,cleared:Array.from({length:33},(_,i)=>i)})
  await mode(page,14)
  await go(()=>me.take('right'));await mode(page,0)
  await go(async()=>{
    await me.grip('right',false);await me.rest(78);await me.take('right')
    await me.move('right',.13,1.18,-.455)
    await me.move('left',-.03,1.23,-.64)
  })
  assert.ok(await go(()=>me.until(s=>s[me.S.warning]===19,9)),'lift warning')
  await go(()=>me.move('right',.13,1.28,-.455,50))
  assert.ok(await go(()=>me.until(s=>s[me.S.clear]===1,4)),'10 cm clears the stripe')
  assert.ok(await go(()=>me.until(s=>s[me.S.orders]===1,4)),'the pole passed cleanly')
},({page})=>install(page,1.18))
check('VR pub: throw balls, slap the jukebox, high five Buddy',vr,async rig=>{
  const {page}=rig,go=as(page)
  await wear(rig);await mode(page,14)
  assert.ok(await go(()=>me.walkTo(1.3,1.0,.12)),'walked to the balls')
  await go(async()=>{for(let i=0;i<7&&!me.state()[me.S.throws];i++){
    const x=.82+(i%5-2)*.085
    await me.move('right',x,1.2,1.32,24);await me.move('right',x,1.0,1.32,14);await me.grip('right')
    await me.move('right',.95,1.35,1.15,18);await me.toss('right',0,1.96,3.17);await me.rest(80)}})
  assert.ok(await go(()=>me.state()[me.S.throws])>0,'a throw scores')
  await go(()=>me.walkTo(-3.2,.92,.14))
  const tune=await go(()=>window.__beer.profile.prefs.music)
  await go(async()=>{await me.move('left',-3.77,1.25,.92);await me.move('left',-3.77,1.02,.92,12);await me.rest(4);await me.move('left',-3.6,1.3,.92,12)})
  assert.notEqual(await go(()=>window.__beer.profile.prefs.music),tune,'the jukebox changes its tune')
  // He keeps to arm's length, so walk up to him.
  await go(async()=>{await me.rest(150)
    const s=()=>me.state(),S=me.S,b=()=>[s()[S.buddyX],s()[S.buddyY],s()[S.buddyZ]]
    window.five=false
    for(let i=0;i<8&&!window.five;i++){const p=b(),d=[p[0]-s()[S.earX],p[2]-s()[S.earZ]],n=Math.hypot(...d)
      await me.move('right',s()[S.earX]+d[0]/n*.35,p[1],s()[S.earZ]+d[1]/n*.35,12)
      const q=b(),watch=(async()=>{for(let k=0;k<40;k++){if(s()[S.sound]&64)window.five=true;await me.frame()}})()
      await me.move('right',...q,14);await watch}})
  assert.ok(await go(()=>window.five),'Buddy gives a high five')
},({page})=>install(page))
for(const [name,m] of [['pub',14],['training',13]])check('VR '+name+' stays inside the frame budget from every side',vr,async rig=>{
  const {page}=rig
  await wear(rig,m===14?null:{mode:m});await mode(page,m)
  const worst=await page.evaluate(async()=>{
    const {renderer:r,sim}=window.__beer.player,out={draws:0,triangles:0}
    // Without multiview each eye is drawn, and counted, by itself.
    const eyes=r.capabilities.multiview?1:2
    for(const [x,z] of [[0,0],[-2,1.5],[2.5,.5]])for(let k=0;k<6;k++){
      const a=k*Math.PI/3
      headset.position.set(x,1.62,z);headset.quaternion.set(0,Math.sin(a/2),0,Math.cos(a/2))
      await me.rest(10)
      out.draws=Math.max(out.draws,r.stats.draws/eyes);out.triangles=Math.max(out.triangles,r.stats.triangles/eyes)
    }
    return out
  })
  console.log('     '+name+': '+worst.draws+' draws, '+Math.round(worst.triangles)+' triangles an eye')
  assert.ok(worst.draws<=80&&worst.triangles<=110000,JSON.stringify(worst))
},({page})=>install(page))
check('VR connected controller with no poses cannot walk or take the pint',vr,async rig=>{
  await wear(rig)
  const result=await rig.page.evaluate(async()=>{
    const game=window.__beer.player,{S,A,state}=me,left=headset.controllers.left
    const {gripSpace,targetRaySpace}=left.inputSource,get=XRFrame.prototype.getPose
    // Keep the input source and gamepad in the session. Lose just its two spaces.
    let missing=0
    XRFrame.prototype.getPose=function(space,ref){
      if((space===gripSpace&&(missing&1))||(space===targetRaySpace&&(missing&2)))return null
      return get.call(this,space,ref)
    }
    const raw=field=>game.sim.x.input[A.IN_HANDS+field],z=()=>state()[S.seatZ]
    const hand=()=>[S.phase,S.holder,S.pass,S.lost,S.saves].map(i=>state()[i])
    try{
      headset.position.z=2
      await me.move('left',-.28,1.4,1.68)
      left.updateAxes('thumbstick',0,-1)
      await me.rest(19)
      missing=3
      await me.rest(24) // allow the usual deceleration
      const start=z(),listed=[raw(A.HAND_KIND),raw(A.HAND_TRACKED),raw(A.HAND_STICK_Y)]
      await me.rest(50)
      const stopped=z()
      missing=1;await me.rest(20)
      const aim=z()
      missing=2;await me.rest(20)
      const grip=z()
      missing=0
      left.updateAxes('thumbstick',0,0)
      headset.position.z=0
      await me.rest(24);await game.open({mode:11,level:0,gripLock:false});await me.rest(75)
      await me.take('right');await me.move('right',.12,1.32,-.47)
      await me.until(s=>s[S.time]>.35,5)
      const [x,y,depth]=await me.cup()
      await me.move('left',x-.064,y,depth)
      missing=3;await me.rest(4)
      await me.grip('left');await me.rest(6)
      const stale=[raw(A.HAND_TRACKED),raw(A.HAND_SQUEEZE),...hand()]
      await me.grip('left',false);missing=0;await me.rest(12)
      await me.grip('left');await me.grip('right',false);await me.rest(14)
      const held=hand()
      missing=3;await me.rest(4)
      const time=state()[S.time]
      me.at.left[0]-=.12;await me.rest(8)
      const frozen=time===state()[S.time]
      missing=0;await me.rest(28)
      return {listed,drift:start-stopped,aim:stopped-aim,grip:aim-grip,stale,held,frozen,back:hand(),moving:state()[S.time]>time}
    }finally{XRFrame.prototype.getPose=get}
  })
  const why=JSON.stringify(result)
  assert.deepEqual(result.listed,[1,0,-1],why)
  assert.ok(Math.abs(result.drift)<.001&&result.aim>.1&&result.grip>.1,why)
  assert.deepEqual(result.stale,[0,1,2,1,0,0,0],why)
  assert.deepEqual(result.held,[2,0,1,0,0],why)
  assert.ok(result.frozen&&result.moving,why)
  assert.deepEqual(result.back,result.held,why)
},({page})=>install(page))
check('VR tracking gap, handoff, automatic break and desk resume',vr,async rig=>{
  await listen(rig.page)
  const {page}=rig,go=as(page)
  await wear(rig,{mode:0,level:0})
  const result=await go(async()=>{
    const S=me.S,read=()=>[S.phase,S.holder,S.lost,S.saves,S.pass].map(i=>me.state()[i])
    await me.take('right');await me.move('right',.12,1.32,-.47)
    await me.until(s=>s[S.time]>.35)
    const right=headset.controllers.right
    right.connected=false
    await me.rest(4)
    const time=me.state()[S.time]
    await me.rest(5)
    const stopped=time===me.state()[S.time]
    me.at.right[0]+=.12
    right.position.x+=.12
    right.connected=true
    await me.rest(36)
    const back=read()
    await me.take('left');await me.grip('right',false);await me.rest(15)
    const held=read()
    headset.controllers.left.connected=false
    const paused=await me.until(s=>s[S.phase]===5,2)
    headset.controllers.left.connected=true
    await me.rest(18);await me.push(.27,-.47,'right')
    await me.until(s=>s[S.phase]===2,4)
    await me.rest(20)
    return {stopped,back,held,paused,resumed:read()}
  })
  assert.deepEqual(result,{stopped:true,back:[2,1,0,0,0],held:[2,0,0,0,1],paused:true,resumed:[2,0,0,0,1]},JSON.stringify(result))
  await audible(page,true)
  assert.equal(await go(()=>meter.plays.filter(n=>n==='bar-welcome').length),1)
  await go(async()=>{await me.push(.60,-.15,'right');await me.until(s=>s[me.S.phase]===5,3);await window.__beer.player.headset.end()})
  await page.waitForSelector('#curtain.paused')
  await audible(page,false)
  await page.keyboard.press('Escape')
  await until(page,()=>me.state()[me.S.phase]===2,5000)
  await played(page,.35)
  await audible(page,true)
  const mix=await go(()=>[meter.outputs,meter.max,meter.loops,window.__beer.sound.xr])
  assert.deepEqual(mix,[1,1,1,false],JSON.stringify(mix))
  assert.equal(await go(()=>me.state()[me.S.holder]),0,'the same hand resumes on desktop')
},({page})=>install(page))
check('VR round: win by holding on, then next stop, break and back to the pub',vr,async rig=>{
  const {page}=rig,go=as(page)
  await wear(rig,{mode:0,level:0})
  await go(async()=>{await me.take('right');await me.move('right',.07,1.33,-.47)})
  assert.ok(await go(()=>me.until(s=>s[me.S.phase]===2,8)))
  await go(async()=>{while(me.state()[me.S.phase]===2){const c=await me.cup();await me.move('left',c[0]-.10,c[1]+.02,-.62,10);await me.move('left',c[0]+.03,c[1]+.04,-.64,10)}
    await me.until(s=>s[me.S.phase]===3,6);await me.move('left',-.3,1.2,-.2);await me.grip('right',false);await me.move('right',.3,1.2,-.2);await me.rest(110)})
  assert.equal(await go(()=>me.state()[me.S.success]),1,'swatting saves the first stop')
  await go(()=>me.push(0,-.42,'right'))
  await until(page,()=>!window.__beer.player.busy&&window.__beer.player.sim?.config.level===1,15000)
  await go(async()=>{await me.rest(75);await me.take('right');await me.move('right',.07,1.33,-.47)})
  assert.ok(await go(()=>me.until(s=>s[me.S.phase]===2,8)),'the second round starts '+await where(page))
  await go(async()=>{await me.rest(60);await me.push(.60,-.15,'left')})
  assert.ok(await go(()=>me.until(s=>s[me.S.phase]===5,4)),'BREAK pauses '+await where(page))
  await go(async()=>{await me.grip('right',false);await me.move('right',.3,1.2,-.1);await me.rest(50);await me.push(-.47,-.33,'left')});await mode(page,14)
  await go(()=>window.__beer.player.headset.end())
  await page.waitForSelector('#home:not([hidden])')
},({page})=>install(page))
check('VR with bare hands: wave, slap, grab and walk off',vr,async rig=>{
  const {page}=rig,go=as(page)
  await go(()=>{headset.primaryInputMode='hand'}).catch(()=>{})
  await wear(rig,{mode:13})
  await go(async()=>{headset.primaryInputMode='hand';await me.rest(30);for(let i=0;i<6&&!me.step;i++){await me.move('right',.34,1.42,-.4,9);await me.move('right',.12,1.42,-.4,9)}});await passed(page,0)
  await lesson(page,3)
  await go(()=>me.push(0,-.40,'right'));await passed(page,3)
  await go(()=>me.take('right'));await passed(page,4)
},({page})=>install(page))
check('VR running needs two free hands, even away from the bar',vr,async rig=>{
  const {page}=rig
  await wear(rig)
  const result=await page.evaluate(async()=>{
    const game=window.__beer.player,S=me.S
    headset.primaryInputMode='hand'
    headset.position.z=1.6
    await me.rest(45)
    // Swing in room coordinates, at the same pace as the simulated headset.
    // A slow renderer advances at most 100 ms per frame.
    async function swing(both){
      const start=game.sim.seconds,z=me.state()[S.seatZ]
      for(let dt=0;dt<1.4;dt=game.sim.seconds-start){
        const d=.163*Math.sin(2*Math.PI*1.35*dt)
        headset.hands.left.position.set(-.233,1.36,1.365-d)
        headset.hands.right.position.set(.233,1.36,1.365+(both?d:0))
        await me.frame()
      }
      return z-me.state()[S.seatZ]
    }
    const one=await swing(false),free=await swing(true)
    headset.position.z=0
    await me.rest(20);await game.open({level:0,mode:11});await me.rest(80)
    await me.take('right');await me.move('right',.18,1.32,-.43)
    await me.until(s=>s[S.phase]===2,6)
    headset.position.z=1.6
    await me.rest(35)
    const held=await swing(true)
    return {one,free,held,holder:me.state()[S.holder]}
  })
  assert.ok(result.one===0&&result.free>.35&&result.held===0&&result.holder===1,JSON.stringify(result))
},({page})=>install(page))
check('tabletop MR with hand tracking',vr,async({page,url})=>{
  await page.goto(url+'/?play&stage=0')
  await brief(page)
  await page.evaluate(()=>{headset.primaryInputMode='hand'
    const {left,right}=headset.hands
    right.position.set(.06,1.42,-.45);left.position.set(-.24,1.25,-.38)})
  await page.click('[data-cmd=ar]')
  await until(page,()=>window.__beer.player.headset.xr,15000)
  await until(page,()=>window.__beer.player.sim.pad[17]===1,5000)
  const pinch=v=>page.evaluate(v=>headset.hands.right.updatePinchValue(v),v)
  await pinch(1);await frames(page,8);await pinch(0)
  await until(page,()=>window.__beer.player.sim.state[46]===1,6000)
  await embody(page)
  await page.evaluate(async()=>{await me.rest(60);await me.take('right')})
  await until(page,()=>[1,2].includes(window.__beer.player.sim.state[0]),6000)
  await page.evaluate(()=>window.__beer.player.headset.end())
  await page.waitForSelector('#curtain:not([hidden])')
},({page})=>install(page))
// The long ones first, so they don't end up waiting for each other.
checks.sort((a,b)=>/VR|shift|desktop|course/.test(b[0])-/VR|shift|desktop|course/.test(a[0]))
const lanes=Number(process.env.JOBS)||(process.env.CI?2:Math.max(1,Math.min(6,Math.floor(availableParallelism()/4))))
await Promise.all(Array.from({length:lanes},async()=>{for(let c;c=checks.shift();)await perform(...c)}))
if(failed)process.exitCode=1
