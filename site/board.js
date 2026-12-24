import {campaign,daily} from './campaign.js'
import {MODE} from './protocol.js'
import {glasses,modifiers,modes} from './catalog.js'
import {icon} from './icons.js'
import {byScore,byRound} from './progress.js'
import {$,button,esc,num,fmt,toast} from './ui.js'
import {API} from './network.js'

const service=API?new URL('api/scores',API):null
const publicName=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4)
function table(list,daily){
  if(!list.length)return '<div class="empty">'+icon('trophy')+'<div><b>No scores yet</b><p>'+(daily?'Finish today’s challenge to set the bar.':'Play a round to put your name up here.')+'</p></div></div>'
  return '<table><thead><tr><th>#</th><th>'+(daily?'Player':'Challenge')+'</th><th>Saved</th><th>Score</th></tr></thead><tbody>'+
    list.slice(0,5).map((r,i)=>'<tr><td>'+num(i+1)+'</td><td>'+esc(daily?r.player||'You':campaign[r.level].name)+'</td><td>'+r.pct.toFixed(1)+'%</td><td>'+fmt(r.score)+'</td></tr>').join('')+
    '</tbody></table>'
}
export class Scores {
  constructor(app){
    this.app=app
    this.page=service?'global':'local'
    this.token=0
    $('#tabs').onclick=e=>{
      if(e.target.dataset.board){this.page=e.target.dataset.board;this.render()}
    }
    $('#play-daily').onclick=()=>app.play({mode:MODE.daily})
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&this.date!==daily().key)this.render()})
    new IntersectionObserver(([entry])=>{if(entry.isIntersecting){this.visible=true;this.render()}}).observe($('#scores'))
  }
  async render(){
    const now=new Date(),d=daily(now),s=campaign[d.level],m=modifiers.find(m=>d.mask&m.bit)
    this.date=d.key
    const stamp=++this.token
    $('#utc-date').textContent=now.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})+' · UTC'
    $('#daily').innerHTML='<p><b>'+esc(s.name)+'</b> · '+glasses[d.glass].name+(m?' · '+m.name:'')+'</p><p>'+esc(s.brief)+' Save at least 60%. Tomorrow brings a new disaster.</p>'
    const pages=[['local','My daily'],['all','All runs']]
    if(service)pages.unshift(['global','Global daily'])
    $('#tabs').innerHTML=pages.map(([k,label])=>'<button data-board="'+k+'" aria-pressed="'+(this.page===k)+'">'+label+'</button>').join('')
    const mine=this.app.profile.records
    if(this.page!=='global'){
      const entries=this.page==='local'?mine.filter(r=>r.mode===MODE.daily&&r.key===d.key).sort(byRound):mine.slice().sort(byScore)
      $('#board').innerHTML=table(entries,this.page==='local')+'<p class="subtle">Saved on this device</p>'
      return
    }
    if(!this.visible)return
    $('#board').innerHTML='<p class="empty">Checking the board…</p>'
    try{
      const response=await fetch(service,{credentials:'omit',signal:AbortSignal.timeout(7500)})
      if(!response.ok)throw new Error('Board unavailable')
      const data=await response.json()
      if(stamp!==this.token)return
      $('#board').innerHTML=table(data.rows,true)+'<p class="subtle">Community scores · Honor system · Resets at midnight UTC</p>'
    }catch{
      if(stamp===this.token)$('#board').innerHTML='<div class="empty"><div><b>Daily board offline</b><p>Your results are still saved here. Try My daily.</p></div></div>'
    }
  }
  get online(){return !!service}
  form(r){
    if(!service||!r||r.mode!==MODE.daily||!r.win)return '<p>Only a completed Daily Spill can be posted here.</p>'
    return '<form><p><b>'+esc(campaign[r.level].name)+' · '+r.pct.toFixed(2)+'% · '+fmt(r.score)+' pts</b></p>'+
      '<label class="field">Public initials<input name="initials" maxlength="4" pattern="[A-Za-z0-9]{1,4}" required autocomplete="off" autocapitalize="characters" value="'+publicName(this.app.profile.initials)+'"></label>'+
      '<p>Posting shares only your initials, course number, UTC date, percentage and score with the public daily board. Pick an alias. No account or identifying information is needed. Initials share one best result per day.</p>'+
      '<div class="sheet-actions">'+button('publish','Post score','trophy')+button('close','Keep local','','text-btn')+'</div></form>'
  }
  async post(sheet){
    const r=this.app.player.result
    if(!r||!r.win||r.mode!==MODE.daily||!service)return
    const input=$('[name=initials]',sheet.body)
    if(!input.reportValidity())return
    const player=publicName(input.value),button=$('[data-cmd=publish]',sheet.body)
    if(button.disabled)return
    button.disabled=true
    try{
      const response=await fetch(service,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',signal:AbortSignal.timeout(11000),
        body:JSON.stringify({player,level:r.level,key:r.key,pct:Math.floor(r.pct*100)/100,score:r.score})})
      if(!response.ok)throw new Error(response.status===409?'Today’s challenge has changed.':response.status===429?'Too many posts. Give it a minute.':'The public board is unavailable. Your score is saved locally.')
      this.app.profile.initials=player
      this.app.save()
      if(sheet.name==='submit')sheet.dismiss()
      this.page='global'
      this.render()
      toast('Daily result submitted for '+player+'.')
    }catch(e){button.disabled=false;let note=$('.submit-error',sheet.body);if(!note){note=document.createElement('p');note.className='submit-error';button.parentElement.before(note)}note.textContent=e.message}
  }
}
