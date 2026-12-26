import {defaults,MODE,S} from './protocol.js'
import {campaign} from './campaign.js'
import {drinks,glasses,modifiers,gloves,outfits,modes} from './catalog.js'

const fields=[['drink',drinks],['glass',glasses],['glove',gloves],['outfit',outfits]]
const lists=fields.map(([,a])=>a).concat([modifiers])
const key='hold-my-beer.v1'
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const integer=(x,max=1e8)=>Number.isInteger(x)&&x>=0&&x<=max
const counts=['runs','wins','ml','stamps','perfect','catches','blocked','time']
const settingsBounds={hand:[0,1],reach:[.65,1.6],tall:[-.45,.45],travel:[0,3],turning:[0,2],comfort:[0,1],motion:[0,1],assist:[0,1],inputScale:[.42,1.7],volume:[0,1],music:[0,defaults.music],musicVolume:[0,1],voiceVolume:[0,1],effectsVolume:[0,1],players:[2,8],vignette:[0,.9],intensity:[.2,2]}
const switches=['gripLock','mini','standing','cheap','silent','captions','noAlcohol','tilt','haptic','showHints','highContrast']
export const badges=[
 ['Not a Single Drop','Win without a measurable spill.',r=>r.win&&r.ml===0],
 ['The Beer Survived, I Didn’t','Win with under 20% glass health.',r=>r.win&&r.health<20],
 ['Pour Decisions','Spill on five separate occasions in one shift.',r=>r.pours>=5],
 ['Houston, We Have a Drinking Problem','Rescue a drink in low orbit.',r=>(r.mode===MODE.orbit||[44,45,46,49].includes(r.level))&&r.catches>(r.juggled??0)],
 ['99 Problems but a Spill Ain’t One','Finish with at least 99% and less than 100%.',r=>r.win&&r.pct>=99&&r.pct<100],
 ['Emotional Support Beverage','Protect the same drink for a minute.',r=>r.seconds>=60],
 ['Slosh and Burn','Survive the volcano.',r=>r.win&&r.level===29],
 ['That’s Coming Out of Your Tab','Break your glass.',r=>r.reason===3],
 ['One Does Not Simply Spill','Finish the final campaign challenge.',r=>r.win&&r.mode===0&&r.level===campaign.length-1],
 ['Liquid Assets','Earn 24 house stamps.',(r,p)=>p.stamps>=24],
 ['The Last Drop','Win with less than 10% left.',r=>r.win&&r.pct>0&&r.pct<10],
 ['Hold My Beer, Literally','Recover a drink from the robot.',r=>r.robot>0],
].map(([name,hint,test],id)=>({id,name,hint,test}))

export function cleanName(s){
  return String(s??'').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,16)
}
export function fresh(){
  return {runs:0,wins:0,ml:0,stamps:0,perfect:0,catches:0,blocked:0,time:0,trained:false,trainedVR:false,cleared:[],skipped:[],losses:[0,0],badges:[],records:[],
    prefs:{...defaults,tilt:false,haptic:true,showHints:true,highContrast:false},initials:'',names:[]}
}
export function allowed(p,entry){return !!entry&&entry.unlock<=p.stamps}
export function campaignMax(p){
  // Clearing a course opens its successor, even after the previous final level.
  let i=0
  while(i<campaign.length-1&&(p.cleared.includes(i)||p.skipped.includes(i)))i++
  return i
}
// A stop that keeps winning can be skipped. It earns no stamp and stays open.
export const SKIP_AFTER=3
export function canSkip(p,r){
  return r.mode===MODE.campaign&&!r.win&&r.level<campaign.length-1&&r.level===campaignMax(p)&&p.losses[0]===r.level&&p.losses[1]>=SKIP_AFTER
}
export function skip(p,level){
  if(level===campaignMax(p)&&!p.skipped.includes(level))p.skipped.push(level)
  p.losses=[0,0]
}
export function sanitized(raw){
  const p=fresh()
  if(!raw||typeof raw!=='object')return p
  for(const k of counts)if(integer(raw[k],1e12))p[k]=raw[k]
  for(const k of ['trained','trainedVR'])p[k]=raw[k]===true
  for(const [k,max] of [['cleared',campaign.length],['skipped',campaign.length-1],['badges',badges.length]]){
    if(Array.isArray(raw[k]))p[k]=[...new Set(raw[k].filter(id=>integer(id,max-1)))]
  }
  if(Array.isArray(raw.losses)&&integer(raw.losses[0],campaign.length-1)&&integer(raw.losses[1],1e6))p.losses=raw.losses.slice(0,2)
  const settings=raw.prefs||{}
  for(const [k,list] of fields)if(integer(settings[k])&&allowed(p,list[settings[k]]))p.prefs[k]=settings[k]
  for(const k of switches)if(typeof settings[k]==='boolean')p.prefs[k]=settings[k]
  for(const [k,[lo,hi]] of Object.entries(settingsBounds))if(Number.isFinite(settings[k]))p.prefs[k]=clamp(settings[k],lo,hi)
  for(const k of ['players','hand','travel','turning','music'])p.prefs[k]=Math.round(p.prefs[k])
  if(p.prefs.noAlcohol&&drinks[p.prefs.drink].alcohol)p.prefs.drink=1
  if(Array.isArray(raw.names))p.names=raw.names.slice(0,8).map(cleanName)
  p.initials=cleanName(raw.initials)
  if(Array.isArray(raw.records))p.records=raw.records.filter(r=>r&&integer(r.level,campaign.length-1)&&integer(r.mode,modes.length-1)
    &&integer(r.score)&&integer(r.rank,7)&&Number.isFinite(r.pct)&&r.pct>=0&&r.pct<=100.001
    &&Number.isFinite(r.seconds)&&Number.isFinite(r.when)&&r.when>0&&r.when<9e15
    &&typeof r.win==='boolean').slice(0,200).map(r=>({...r,player:cleanName(r.player)}))
  return p
}
export function readProfile(storage){
  try{return sanitized(JSON.parse((storage??localStorage).getItem(key)))}catch{return fresh()}
}
export function save(p,storage){
  try{(storage??localStorage).setItem(key,JSON.stringify(p));return true}catch{return false}
}
export function receipt(cfg,s,player='',date=Date.now()){
  const stats={mode:cfg.mode,level:cfg.level,drink:cfg.drink,glass:cfg.glass,mask:cfg.mask,player:cleanName(player),when:date,
    key:cfg.key??'',win:!!s[S.success],bonus:!!s[S.bonus],pct:s[S.total],ml:s[S.lost],seconds:s[S.time]}
  for(const [key,index] of Object.entries({robot:S.teammate,catches:S.catch,blocked:S.guard,health:S.health,style:S.style,
    score:S.score,rank:S.rank,pours:S.pours,avoided:S.dodge,hits:S.hit,combo:S.maxCombo,reason:S.reason,
    peak:S.peak,passed:S.pass,juggled:S.boss,progress:S.progress,quota:S.quota,recovered:S.drops,saves:S.saves,close:S.close,orders:S.orders}))stats[key]=s[index]
  return stats
}
export function award(p,r){
  const before=p.stamps
  p.runs++
  p.ml+=Math.round(r.ml)
  p.catches+=r.catches
  p.time+=Math.round(r.seconds)
  p.blocked+=r.blocked
  if(r.win){
    p.wins++
    p.stamps+=1+Number(r.bonus)
    if(r.ml===0)p.perfect++
    if(r.mode===MODE.campaign&&!p.cleared.includes(r.level)&&r.level<=campaignMax(p))p.cleared.push(r.level)
  }
  if(r.mode===MODE.campaign)p.losses=r.win?[0,0]:p.losses[0]===r.level?[r.level,p.losses[1]+1]:[r.level,1]
  const earned=badges.filter(b=>!p.badges.includes(b.id)&&b.test(r,p))
  p.badges.push(...earned.map(b=>b.id))
  p.records.unshift(r)
  if(p.records.length>200){
    // Preserve scores on the all-time board even as old ordinary runs expire.
    const best=p.records.slice().sort(byScore).slice(0,20)
    p.records=[...new Set([...best,...p.records])].slice(0,200).sort((a,b)=>b.when-a.when)
  }
  const opened=lists.flat().filter(i=>i.unlock>before&&i.unlock<=p.stamps)
  return {earned,opened,stamps:p.stamps-before}
}
export function byScore(a,b){return b.score-a.score||b.pct-a.pct||a.when-b.when}
export function byVolume(a,b){return b.pct-a.pct||b.score-a.score||a.when-b.when}
export function byRound(a,b){return Number(b.win)-Number(a.win)||byVolume(a,b)}
export function newParty(config,names){
  const players=Array.from({length:config.players},(_,i)=>cleanName(names[i])||'Player '+(i+1))
  return {mode:config.mode,players,rounds:[],get current(){return players[this.rounds.length]},get done(){return players.length===this.rounds.length},
    finish(result){if(!this.done)this.rounds.push({...result,player:this.current})},
    standings(){return this.rounds.slice().sort(this.mode===MODE.versus?byVolume:byScore)}}
}
