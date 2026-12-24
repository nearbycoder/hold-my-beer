// End-to-end playtest in Chrome, on desktop, phone and an emulated Quest 3.
// Plays dist/, or a published copy with SITE_URL=https://… node tools/playtest.mjs
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {fixture} from './browser.mjs'
const shots='.local/playtest'
mkdirSync(shots,{recursive:true})
const only=process.argv[2]
const iwer=readFileSync(new URL('../node_modules/iwer/build/iwer.min.js',import.meta.url),'utf8')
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
async function check(name,size,body,setup){
  if(only&&!name.includes(only))return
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

await check('desktop round, report, replay and progress',[1280,720],async({page,url})=>{
  await page.goto(url)
  await page.click('#play-now')
  await brief(page)
  await page.keyboard.press('Enter')
  await page.waitForSelector('#hud:not([hidden])')
  // Pause must stop the clock.
  await page.waitForFunction(()=>document.querySelector('.countdown')?.textContent==='',null,{timeout:9000*patience})
  await page.keyboard.press('Escape')
  await page.waitForSelector('#curtain.paused')
  const clock=await page.textContent('.timer b')
  await page.waitForTimeout(1300)
  assert.equal(await page.textContent('.timer b'),clock)
  await page.keyboard.press('Escape')
  await page.waitForSelector('.paper-slip',{timeout:45000*patience})
  const p=await profile(page)
  assert.equal(p.runs,1);assert.equal(p.records.length,1)
  await page.click('[data-cmd=replay]')
  await page.waitForSelector('#curtain.cinema')
  await page.click('[data-cmd=cut]')
  await page.waitForSelector('.paper-slip',{timeout:25000*patience})
  await page.keyboard.press('KeyR')
  await page.waitForSelector('#hud:not([hidden])')
  await page.click('[data-cmd=home]')
  await page.waitForSelector('#home:not([hidden])')
  assert.equal(await page.evaluate(()=>document.body.classList.contains('playing')),false)
})
await check('every mode opens from setup and starts',[1100,760],async({page,url})=>{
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
await check('sandbox course, modifiers and party turns',[1100,760],async({page,url})=>{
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
await check('phone layout has no overflow and plays by touch',[390,780],async({page,url})=>{
  await page.goto(url)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.click('#play-now');await brief(page)
  await page.click('[data-cmd=start]')
  await page.waitForSelector('.hotbar')
  const box=await page.evaluate(()=>[...document.querySelectorAll('.hotkey,.readouts,.timer,.reticle')].filter(e=>!e.hidden).map(e=>e.getBoundingClientRect()).every(r=>r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight))
  assert.ok(box,'a control is off screen')
  await page.dispatchEvent('[data-act=guard]','pointerdown',{pointerId:5,pointerType:'touch',bubbles:true}).catch(()=>{})
  await page.screenshot({path:shots+'/phone.png'})
})
await check('videos load and dialogs close with Escape',[1280,720],async({page,url})=>{
  await page.goto(url)
  for(const name of ['trailer','spill']){
    await page.evaluate(n=>document.querySelector('[data-video='+n+']').click(),name)
    await page.waitForFunction(()=>document.querySelector('dialog video')?.readyState>=2,null,{timeout:15000*patience})
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('dialog[open]').count(),0)
  }
})
await check('installed copy plays offline',[1100,720],async({page,url})=>{
  await page.goto(url)
  await page.evaluate(()=>navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready))
  await page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:20000*patience})
  await page.context().setOffline(true)
  await page.goto(url+'/?play&stage=39')
  await brief(page)
  await page.click('[data-cmd=start]')
  await page.waitForSelector('#hud:not([hidden])')
  await page.context().setOffline(false)
})
const headset=({page})=>page.addInitScript({content:iwer+`;
  const {buttons}=IWER.metaQuest3.controllerConfig.layout.left.gamepad
  if(buttons.length===7)buttons.push({id:'menu',type:'binary'})
  window.headset=new IWER.XRDevice(IWER.metaQuest3)
  headset.installRuntime({forceInstall:true})
  headset.position.set(0,1.6,0)`})
const pose=page=>page.evaluate(()=>{
  const {left,right}=headset.controllers
  right.position.set(.06,1.42,-.45);right.quaternion.set(0,0,0,1)
  left.position.set(-.24,1.25,-.38);left.quaternion.set(0,0,0,1)
})
await check('Quest 3 emulation in VR: grip, play, dropout and exit',[1280,720],async({page,url})=>{
  await page.goto(url+'/?play&stage=13')
  await brief(page)
  await pose(page)
  await page.click('[data-cmd=vr]')
  const state=()=>page.evaluate(()=>window.__beer.player.sim.state[0])
  await page.waitForFunction(()=>window.__beer.player.headset.xr,null,{timeout:15000*patience})
  await frames(page,8)
  await page.evaluate(()=>headset.controllers.right.updateButtonValue('squeeze',1))
  await page.waitForFunction(()=>window.__beer.player.sim.state[0]===2,null,{timeout:9000*patience})
  await played(page,.6)
  const held=await page.evaluate(()=>{const s=window.__beer.player.sim.state;return [s[25],s[26],s[31]]})
  assert.equal(held[2],1,'the right hand holds the glass')
  // Tilting the wrist must spill the drink.
  const before=await page.evaluate(()=>window.__beer.player.sim.state[36])
  await page.evaluate(()=>headset.controllers.right.quaternion.set(0,0,.643,.766))
  await played(page,.8)
  const after=await page.evaluate(()=>window.__beer.player.sim.state[36])
  assert.ok(after<before-4,'tilt spilled '+(before-after))
  await pose(page)
  // A lost controller pauses instead of dropping the glass.
  if(await state()===2){
    await page.evaluate(()=>{headset.controllers.right.connected=false})
    await page.waitForFunction(()=>window.__beer.player.sim.state[0]===5,null,{timeout:5000*patience})
  }
  await page.screenshot({path:shots+'/vr.png'})
  await page.evaluate(()=>window.__beer.player.headset.end())
  await page.waitForSelector('#curtain:not([hidden])')
},headset)
await check('Quest 3 emulation in tabletop MR with hand tracking',[1280,720],async({page,url})=>{
  await page.goto(url+'/?play&stage=0')
  await brief(page)
  await page.evaluate(()=>{headset.primaryInputMode='hand'
    const {left,right}=headset.hands
    right.position.set(.06,1.42,-.45);left.position.set(-.24,1.25,-.38)})
  await page.click('[data-cmd=ar]')
  await page.waitForFunction(()=>window.__beer.player.headset.xr,null,{timeout:15000*patience})
  await until(page,()=>window.__beer.player.sim.pad[17]===1,5000)
  const pinch=v=>page.evaluate(v=>headset.hands.right.updatePinchValue(v),v)
  await pinch(1);await frames(page,8);await pinch(0)
  await page.waitForFunction(()=>window.__beer.player.sim.state[46]===1,null,{timeout:6000*patience})
  await frames(page,8)
  await pinch(1)
  await page.waitForFunction(()=>[1,2].includes(window.__beer.player.sim.state[0]),null,{timeout:6000*patience})
  await page.evaluate(()=>window.__beer.player.headset.end())
},headset)
if(failed)process.exitCode=1
