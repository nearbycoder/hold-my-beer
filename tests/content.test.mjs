import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {campaign,daily,events,jobs} from '../site/campaign.js'
import {drinks,glasses,modes,modifiers,gloves,outfits,props,chapters,ranks} from '../site/catalog.js'
import {configure,MODE} from '../site/protocol.js'

test('the campaign has 52 complete, distinct challenges in four chapters',()=>{
  assert.equal(campaign.length,52)
  assert.equal(new Set(campaign.map(s=>s.name)).size,52)
  assert.equal(new Set(campaign.map(s=>s.brief)).size,52)
  assert.equal(new Set(campaign.map(s=>s.goal)).size,52)
  for(const s of campaign){
    assert.ok(s.keep>=35&&s.keep<=70,s.name+' target')
    assert.ok(s.cues.length>=5&&s.cues.every((c,i)=>c.time<s.duration&&(!i||c.time>s.cues[i-1].time)&&events[c.event]),s.name+' cues')
    assert.ok(s.cast.length===4&&s.cast.every(i=>props[i]),s.name+' cast')
    assert.ok(jobs[s.job]&&s.quota>0&&chapters[s.chapter])
    assert.ok(existsSync('assets/stills/'+s.id+'.webp'))
  }
})
test('drinks and vessels are playable, with an alcohol-free path from the first pour',()=>{
  assert.ok(drinks.length>=24&&glasses.length>=24)
  assert.ok(modes.length>=13&&modifiers.length>=13);assert.equal(ranks.length,8)
  for(const list of [drinks,glasses,gloves,outfits])assert.equal(new Set(list.map(i=>i.name)).size,list.length)
  assert.ok(drinks.filter(d=>!d.alcohol&&!d.unlock).length>=3)
  for(const g of glasses)assert.ok(g.fill<=1&&g.capacity>0&&g.strength>0&&g.rim>0,g.name)
  const {name:a,note:b,alcohol:c,id:d,head:x,...beer}=drinks[0]
  const {name:e,note:f,alcohol:h,id:i,head:y,...free}=drinks[1]
  assert.deepEqual({...beer,color:0},{...free,color:0},'the alcohol-free lager must play identically')
})
test('every mode and place makes a finite configuration',()=>{
  for(const mode of modes)for(const place of campaign){
    const c=configure({mode:mode.id,level:place.id,noAlcohol:true})
    assert.ok(c.data.every(Number.isFinite))
    assert.ok(!drinks[c.drink].alcohol)
  }
})
test('unknown options fall back instead of reaching the simulation',()=>{
  const c=configure({mode:99,level:-4,glass:999,drink:'x'})
  assert.equal(c.mode,0);assert.equal(c.level,0);assert.equal(c.glass,0)
  const s=configure({mode:MODE.sandbox,course:Array(40).fill([9,-9])})
  assert.equal(s.course.length,8);assert.equal(s.data[143],1);assert.equal(s.data[144],-1)
})
test('Daily Spill is the same for everyone on a UTC day and changes the next',()=>{
  const a=daily(new Date('2026-12-24T00:00:01Z')),b=daily(new Date('2026-12-24T23:59:59Z'))
  assert.deepEqual(a,b)
  const days=Array.from({length:60},(_,i)=>daily(new Date(Date.UTC(2027,0,1+i))))
  assert.ok(new Set(days.map(d=>d.level+':'+d.glass+':'+d.mask)).size>50)
  for(const d of days)assert.ok(campaign[d.level]&&glasses[d.glass]&&!drinks[d.drink].alcohol)
})
