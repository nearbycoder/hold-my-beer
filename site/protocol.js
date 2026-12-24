import {campaign, daily} from './campaign.js'
import {drinks, glasses, gloves, outfits, modes} from './catalog.js'

export const K = Object.freeze({guard:1,use:2,pass:4,toss:8,lend:16,brace:32,center:64,again:128,pause:256,next:512,replay:1024,play:2048,quit:4096,release:8192,grab:16384})
export const PHASE = Object.freeze({ready:0,count:1,live:2,result:3,cinema:4,paused:5})
export const MODE = Object.freeze({campaign:0,endless:1,perfect:2,double:3,delivery:4,orbit:5,tiny:6,party:7,coop:8,versus:9,sandbox:10,chill:11,daily:12})
export const STATUS = ['phase','time','limit','percent','second','lost','score','rank','reason','event','warning','warnIn','progress','quota','guard','hit','dodge','catch','pass','pours','health','style','success','cueX','cueY','cupX','cupY','tiltX','tiltY','sound','buzz','holder','bonus','replay','peak','teammate','total','timer','job','shots','count','kind','glass','risk','dirX','dirY','ar','notice','noticeTime','round','extra','combo','maxCombo','wait','next','pause','frameCost','grab','assist','spare','targetX','targetY','catchTime','hand','ready','motion','drops','steer','gravity','tipX','tipZ','pressure','boss','switchSide','streak','palm','near','stage']
export const S = Object.freeze(Object.fromEntries(STATUS.map((field,i)=>[field,i])))
export const defaults = Object.freeze({mode:0,level:0,mask:0,glass:0,drink:0,glove:0,outfit:0,hand:1,reach:1,assist:.48,motion:1,mini:false,vignette:.12,cheap:false,standing:false,gripLock:true,intensity:1,preview:false,inputScale:1,silent:false,noAlcohol:false,players:2,volume:.64})
export function configure(options={},date=new Date()){
  const cfg={...defaults,...options}
  if(!modes[cfg.mode]) cfg.mode=0
  if(cfg.mode===MODE.daily) Object.assign(cfg,daily(date))
  if(cfg.mode===MODE.tiny) cfg.glass=9
  if(cfg.noAlcohol && drinks[cfg.drink]?.alcohol) cfg.drink=1
  const stage=campaign[cfg.level]??campaign[0]
  const glass=glasses[cfg.glass]??glasses[0]
  const drink=drinks[cfg.drink]??drinks[1]
  const duration=cfg.mode===MODE.party ? 18 : stage.duration
  const free=cfg.mode===MODE.sandbox
  const target=cfg.mode===MODE.perfect ? 100 : cfg.mode===MODE.campaign ? stage.keep : cfg.mode===MODE.daily ? 60 : 1
  const job=cfg.mode===MODE.delivery?11:stage.job
  const quota=cfg.mode===MODE.delivery?3:stage.quota
  const seed=cfg.seed??(19421+stage.id*367)
  const data=new Float32Array(160)
  const mask=cfg.mode===MODE.daily||free||cfg.mode===MODE.chill?cfg.mask:0
  const cast=(free||cfg.mode===MODE.daily)&&cfg.cast?cfg.cast:stage.cast
  const course=free&&Array.isArray(cfg.course)?cfg.course.slice(0,8):[]
  const custom=free?cfg.intensity:1
  data.set([cfg.mode,stage.id,seed,mask,duration,target,job,quota,stage.strength,stage.pace,
    (gloves[cfg.glove]??gloves[0]).color,(outfits[cfg.outfit]??outfits[0]).color,cfg.assist,
    cfg.hand,cfg.reach,cfg.motion,+cfg.mini,cfg.vignette,+cfg.cheap,+cfg.standing,+cfg.gripLock,
    custom,+cfg.preview,cfg.inputScale,...cast])
  const shapes=[glass,glasses[(glass.id+7)%glasses.length],glasses[(glass.id+16)%glasses.length]]
  shapes.forEach((g,i)=>data.set([g.id,g.bottom,g.belly,g.rim,g.height,g.stem,g.mass,g.center,g.capacity,g.fill,g.strength,g.grip,g.difficulty,g.trim,g.flags],32+16*i))
  data.set([drink.id,drink.color,drink.head,drink.density,drink.viscosity,drink.carbonation,drink.froth,drink.ice,drink.volatile,drink.glow,+drink.pearls,drink.opacity],80)
  const cues=cfg.mode===MODE.daily?cfg.cues:stage.cues
  data[92]=Math.min(cues.length,16)
  cues.slice(0,16).forEach(({time,event,power},i)=>data.set([time*duration/stage.duration,event,power],93+i*3))
  data[142]=course.length
  course.forEach(([x,y],i)=>data.set([Math.max(-1,Math.min(1,x)),Math.max(-1,Math.min(1,y))],143+2*i))
  if(!data.every(Number.isFinite)) throw new Error('Invalid game configuration')
  return {...cfg,level:stage.id,glass:glass.id,drink:drink.id,seed,stage,duration,target,job,quota,mask,course,cast,data}
}
export function makePad(){
  const pad=new Float32Array(24)
  pad[10]=-1
  pad[12]=1
  pad[13]=16/9
  pad[19]=1
  return pad
}

