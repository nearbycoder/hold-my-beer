import {campaign, daily} from './campaign.js'
import {barLines, drinks, glasses, gloves, outfits, modes} from './catalog.js'
import {songs} from './music.js'

export const K = Object.freeze({guard:1,use:2,pass:4,toss:8,lend:16,brace:32,center:64,again:128,pause:256,next:512,replay:1024,play:2048,quit:4096,release:8192,grab:16384,go:32768,pub:65536,train:131072,graduate:262144,drink:524288,glass:1048576,skip:2097152})
export const PHASE = Object.freeze({ready:0,count:1,live:2,result:3,cinema:4,paused:5})
export const MODE = Object.freeze({campaign:0,endless:1,perfect:2,double:3,delivery:4,orbit:5,tiny:6,party:7,coop:8,versus:9,sandbox:10,chill:11,daily:12,lesson:13,pub:14})
// The first shift and the bar between rounds. They have no score and aren't in the mode list.
export const isRoom=mode=>mode===MODE.lesson||mode===MODE.pub
export const STATUS = ['phase','time','limit','percent','second','lost','score','rank','reason','event','warning','warnIn','progress','quota','guard','hit','dodge','catch','pass','pours','health','style','success','cueX','cueY','cupX','cupY','tiltX','tiltY','sound','buzz','holder','bonus','replay','peak','teammate','total','timer','job','shots','count','kind','glass','risk','dirX','dirY','ar','notice','noticeTime','round','extra','combo','maxCombo','wait','next','pause','frameCost','grab','assist','spare','targetX','targetY','catchTime','hand','ready','motion','drops','steer','gravity','tipX','tipZ','pressure','boss','switchSide','streak','palm','near','stage','pick','play','seated','yaw','seatX','seatY','seatZ','step','cheer','done','wanted','dark','lift','offer','tall','armReach','away','floor','buddyX','buddyY','buddyZ','earX','earY','earZ','look','throws','buzzLeft','buzzRight','slosh','edge','flow','cueUp','freeze','heat','joy','gasp','saves','close','orders','fresh','pole','clear','catchReady']
export const WORDS={pad:32,state:121}
export const S = Object.freeze(Object.fromEntries(STATUS.map((field,i)=>[field,i])))
export const defaults = Object.freeze({mode:0,level:0,mask:0,glass:0,drink:0,glove:0,outfit:0,hand:1,reach:1,assist:.48,motion:1,mini:false,vignette:.12,comfort:.6,tall:0,travel:0,turning:0,cheap:false,standing:false,gripLock:true,intensity:1,preview:false,inputScale:1,silent:false,noAlcohol:false,players:2,volume:.64,music:songs.length,musicVolume:1,voiceVolume:1,effectsVolume:1,captions:true})
export function configure(options={},date=new Date()){
  const cfg={...defaults,...options}
  if(!modes[cfg.mode]&&!isRoom(cfg.mode)) cfg.mode=0
  if(cfg.mode===MODE.lesson) cfg.level=0
  if(cfg.mode===MODE.daily) Object.assign(cfg,daily(date))
  if(cfg.mode===MODE.tiny) cfg.glass=9
  if(cfg.noAlcohol && drinks[cfg.drink]?.alcohol) cfg.drink=1
  const stage=campaign[cfg.level]??campaign[0]
  const glass=glasses[cfg.glass]??glasses[0]
  const drink=drinks[cfg.drink]??drinks[1]
  const duration=cfg.mode===MODE.party ? 18 : stage.duration
  const free=cfg.mode===MODE.sandbox
  const target=cfg.mode===MODE.perfect ? 100 : cfg.mode===MODE.campaign ? stage.keep : cfg.mode===MODE.daily ? 60 : 1
  const room=isRoom(cfg.mode)
  const job=room?99:cfg.mode===MODE.delivery?11:stage.job
  const quota=room?99:cfg.mode===MODE.delivery?3:stage.quota
  const seed=cfg.seed??(19421+stage.id*367)
  const data=new Float32Array(160)
  const mask=cfg.mode===MODE.daily||free||cfg.mode===MODE.chill?cfg.mask:0
  const cast=cfg.mode===MODE.lesson?[0,0,0,0]:(free||cfg.mode===MODE.daily)&&cfg.cast?cfg.cast:stage.cast
  const course=free&&Array.isArray(cfg.course)?cfg.course.slice(0,8):[]
  const custom=free?cfg.intensity:1
  data.set([cfg.mode,stage.id,seed,mask,duration,target,job,quota,stage.strength,stage.pace,
    (gloves[cfg.glove]??gloves[0]).color,(outfits[cfg.outfit]??outfits[0]).color,cfg.assist,
    cfg.hand,cfg.reach,cfg.motion,+cfg.mini,cfg.comfort,+cfg.cheap,+cfg.standing,+cfg.gripLock,
    custom,+cfg.preview,cfg.inputScale,...cast])
  const shapes=[glass,glasses[(glass.id+7)%glasses.length],glasses[(glass.id+16)%glasses.length]]
  shapes.forEach((g,i)=>data.set([g.id,g.bottom,g.belly,g.rim,g.height,g.stem,g.mass,g.center,g.capacity,g.fill,g.strength,g.grip,g.difficulty,g.trim,g.flags],32+16*i))
  data.set([drink.id,drink.color,drink.head,drink.density,drink.viscosity,drink.carbonation,drink.froth,drink.ice,drink.volatile,drink.glow,+drink.pearls,drink.opacity],80)
  const cues=cfg.mode===MODE.daily?cfg.cues:stage.cues
  data[92]=Math.min(cues.length,16)
  cues.slice(0,16).forEach(({time,event,power},i)=>data.set([time*duration/stage.duration,event,power],93+i*3))
  data[142]=course.length
  course.forEach(([x,y],i)=>data.set([Math.max(-1,Math.min(1,x)),Math.max(-1,Math.min(1,y))],143+2*i))
  data[28]=cfg.open??0
  data[141]=cfg.trophies??0
  data[29]=modes[cfg.play]?cfg.play:0
  data[30]=cfg.tall
  data[31]=cfg.travel+4*cfg.turning
  if(!data.every(Number.isFinite)) throw new Error('Invalid game configuration')
  return {...cfg,level:stage.id,glass:glass.id,drink:drink.id,seed,stage,duration,target,job,quota,mask,course,cast,data:withBook(data,cfg.mode===MODE.pub?tour:[stage.name.toUpperCase(),stage.brief,stage.twist,stage.incident,...captions])}
}
// Everything the signs in the headset may say, after the numbers: a count, then each length and its letters.
const plain=s=>s.normalize('NFKD').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/[^\x20-\x7e]/g,'')
const captions=barLines.map(line=>'Barkeep  "'+line.words+'"')
const house=['keep enough to open the next stop','how long can you last?','not one drop','a glass in each hand','serve three coasters','low gravity, floating drops','a very full espresso','','','','','no clock, no danger','the same course for everyone today']
const tour=[...campaign.flatMap(s=>[s.name.toUpperCase(),s.brief]),...modes.map((m,i)=>m.name.toUpperCase()+(house[i]?': '+house[i]:''))]
function withBook(numbers,strings){
  const words=strings.map(s=>[...plain(s)].map(c=>c.charCodeAt(0)))
  return Float32Array.from([...numbers,words.length,...words.flatMap(w=>[w.length,...w])])
}
export function makePad(){
  const pad=new Float32Array(WORDS.pad)
  pad[10]=-1
  pad[12]=1
  pad[13]=16/9
  pad[19]=1
  return pad
}

