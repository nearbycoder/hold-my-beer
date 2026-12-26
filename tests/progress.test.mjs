import test from 'node:test'
import assert from 'node:assert/strict'
import {award,badges,campaignMax,canSkip,skip,cleanName,fresh,newParty,readProfile,sanitized,save} from '../site/progress.js'
import {MODE} from '../site/protocol.js'

const round=(o={})=>({mode:0,level:0,win:true,bonus:false,pct:90,ml:30,seconds:22,health:80,score:1000,rank:3,catches:0,blocked:2,avoided:1,pours:1,reason:1,robot:0,when:1,player:'',...o})
test('clearing a stop opens the next one and earns stamps',()=>{
  const p=fresh()
  assert.equal(campaignMax(p),0)
  assert.equal(award(p,round({bonus:true})).stamps,2)
  assert.equal(campaignMax(p),1)
  award(p,round({level:7}))
  assert.equal(campaignMax(p),1,'a later stop cannot be cleared early')
  award(p,round({mode:MODE.sandbox,level:1}))
  assert.equal(campaignMax(p),1,'sandbox wins do not advance the tour')
})
test('three losses in a row offer a skip, without a stamp',()=>{
  const p=fresh(),lost=round({win:false,reason:3})
  for(let i=0;i<2;i++){award(p,lost);assert.equal(canSkip(p,lost),false)}
  award(p,lost)
  assert.equal(canSkip(p,lost),true)
  skip(p,0)
  assert.equal(campaignMax(p),1);assert.equal(p.stamps,0)
  assert.deepEqual(sanitized(JSON.parse(JSON.stringify(p))).skipped,[0])
  const q=fresh()
  award(q,lost);award(q,lost);award(q,round());award(q,round({level:1,win:false}))
  assert.equal(q.losses[1],1,'a win clears the count')
})
test('all twelve achievements can be earned',()=>{
  const cases=[{ml:0},{health:9},{pours:5},{level:46,catches:1},{pct:99.4},{seconds:61},{level:29},{win:false,reason:3},{level:51},{},{pct:6},{robot:1}]
  badges.forEach((b,i)=>{
    const p=fresh();if(i===9)p.stamps=24
    assert.ok(b.test(round(cases[i]),p),b.name)
  })
  assert.equal(badges.length,12)
})
test('orbit asks for a rescued drink and keeps earlier badges and high scores',()=>{
  const p=fresh()
  award(p,round({mode:MODE.orbit,catches:4,juggled:4}))
  assert.ok(!p.badges.includes(3))
  award(p,round({mode:MODE.orbit,catches:5,juggled:4}))
  assert.ok(p.badges.includes(3))
  const old=round({level:46,catches:2,score:22431})
  const profile=readProfile({getItem:()=>JSON.stringify({badges:[3],records:[old]})})
  assert.ok(profile.badges.includes(3))
  assert.equal(profile.records[0].score,old.score)
})
test('damaged or hostile saves are repaired',()=>{
  const p=sanitized({stamps:-4,cleared:[0,0,99,'x'],prefs:{drink:23,volume:90,hand:'left',mini:1},records:[{level:900},{}],names:['<img onerror=1>'],losses:['a']})
  assert.equal(p.stamps,0);assert.deepEqual(p.cleared,[0]);assert.equal(p.prefs.drink,0);assert.equal(p.prefs.volume,1);assert.equal(p.records.length,0)
  assert.ok(!/[<>]/.test(p.names[0]))
  assert.equal(readProfile({getItem:()=>'{nope'}).runs,0)
  assert.equal(save(p,{setItem(){throw new Error('full')}}),false)
  assert.equal(cleanName('  Zoë 🍺 O.  '),'Zoë  O.')
})
test('records stay bounded and keep the best scores',()=>{
  const p=fresh()
  award(p,round({score:999999,when:1}))
  for(let i=0;i<260;i++)award(p,round({score:i,when:2+i}))
  assert.equal(p.records.length,200)
  assert.ok(p.records.some(r=>r.score===999999))
})
test('party ranks by score and competitive ranks by liquid',()=>{
  for(const [mode,winner] of [[MODE.party,'Ann'],[MODE.versus,'Bo']]){
    const party=newParty({mode,players:2},['Ann','Bo'])
    party.finish(round({score:900,pct:50}));party.finish(round({score:100,pct:80}))
    assert.ok(party.done);assert.equal(party.standings()[0].player,winner)
  }
})
