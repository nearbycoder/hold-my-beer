// Optional Daily Spill board. No accounts, cookies or dependencies.
// PORT=8787 SCORES_FILE=scores.json ALLOW_ORIGIN=https://example.com node server/scores.mjs
import {createServer} from 'node:http'
import {existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {daily} from '../site/campaign.js'

const KEEP=100,LIMIT=8,WINDOW=60000
export function validate(body,today){
  if(!body||typeof body!=='object')return 400
  const {player,level,key,pct,score}=body
  if(typeof player!=='string'||!/^[A-Z0-9]{1,4}$/.test(player))return 400
  if(!Number.isFinite(pct)||pct<60||pct>100||!Number.isInteger(score)||score<0||score>200000)return 400
  if(key!==today.key||level!==today.level)return 409
  return 0
}
export class Board{
  constructor(file){
    this.file=file
    this.key='';this.rows=[]
    if(file&&existsSync(file))try{({key:this.key,rows:this.rows}=JSON.parse(readFileSync(file,'utf8')))}catch{this.key='';this.rows=[]}
  }
  today(now){
    const day=daily(now)
    if(this.key!==day.key){this.key=day.key;this.rows=[]}
    return day
  }
  add({player,pct,score},when){
    const row={player,pct:Math.floor(pct*100)/100,score,when}
    const better=(a,b)=>b.pct-a.pct||b.score-a.score||a.when-b.when
    const old=this.rows.find(r=>r.player===player)
    if(old&&better(old,row)<=0)return
    this.rows=[...this.rows.filter(r=>r!==old),row].sort(better).slice(0,KEEP)
    if(this.file){
      writeFileSync(this.file+'.tmp',JSON.stringify({key:this.key,rows:this.rows}))
      renameSync(this.file+'.tmp',this.file)
    }
  }
}
export function scoreServer({file='',origin='*',clock=()=>new Date()}={}){
  const board=new Board(file),recent=new Map()
  // Addresses live in memory for one minute and are never written down.
  const limited=(ip,now)=>{
    for(const [k,v] of recent)if(now-v.start>WINDOW)recent.delete(k)
    const hit=recent.get(ip)??{start:now,n:0}
    recent.set(ip,hit)
    return ++hit.n>LIMIT
  }
  return createServer(async(req,res)=>{
    const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'});res.end(data===undefined?'':JSON.stringify(data))}
    try{
      if(new URL(req.url,'http://x').pathname!=='/api/scores')return send(404,{error:'Not found'})
      if(req.method==='OPTIONS')return send(204)
      const now=clock(),day=board.today(now)
      const list=()=>({key:day.key,level:day.level,rows:board.rows.slice(0,20).map(({player,pct,score})=>({player,pct,score}))})
      if(req.method==='GET')return send(200,list())
      if(req.method!=='POST')return send(405,{error:'Method not allowed'})
      if(limited(req.socket.remoteAddress,now.getTime()))return send(429,{error:'Slow down'})
      let text=''
      for await(const part of req){text+=part;if(text.length>1024)return send(413,{error:'Too large'})}
      let body
      try{body=JSON.parse(text)}catch{return send(400,{error:'Bad JSON'})}
      const problem=validate(body,day)
      if(problem)return send(problem,{error:problem===409?'The challenge has changed':'Invalid score'})
      board.add(body,now.getTime())
      send(201,list())
    }catch{if(!res.headersSent)send(500,{error:'Board error'})}
  })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.PORT)||8787
  scoreServer({file:process.env.SCORES_FILE||'scores.json',origin:process.env.ALLOW_ORIGIN||'*'}).listen(port,()=>console.log('Daily Spill board on port '+port))
}
