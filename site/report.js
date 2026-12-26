import {drinks,glasses,ranks,modes} from './catalog.js'
import {PHASE,MODE} from './protocol.js'
import {button,textButton,iconButton,num,clock,esc,fmt,task,hint,mission} from './ui.js'
import {icon} from './icons.js'
import {canSkip} from './progress.js'
import {campaign} from './campaign.js'
import {SpillClip} from './recorder.js'

const reason=['','Time’s up','Dry as a bone','Glass down!','A single drop','Below the line','Last call','Shift over']
export function brief(g,paused=false){
  const cfg=g.sim.config,s=cfg.stage
  const drink=drinks[cfg.drink],glass=glasses[cfg.glass]
  const hero=cfg.mode===MODE.campaign?'Stop '+num(s.id+1)+' / '+campaign.length:modes[cfg.mode].name
  const time=cfg.mode===MODE.chill?'No timer':cfg.mode===MODE.endless?'Endless':cfg.duration+' sec'
  const coop=cfg.mode===MODE.coop
  const pair=cfg.mode===MODE.double
  const goal=cfg.mode===MODE.chill?'':task(cfg)
  const enter=[g.support.vr?button('vr','Enter VR','vr','btn outline'):'',g.support.ar?button('ar','Tabletop MR','mr','btn outline'):''].join('')
  return '<article class="brief"><div class="eyebrow">'+esc(hero)+' · '+time+'</div><h2>'+(paused?'On a break':esc(s.name))+'</h2>'+
    (g.party?'<div class="player-label">'+icon('group')+' '+esc(g.party.current)+' · Turn '+(g.party.rounds.length+1)+' of '+g.party.players.length+'</div>':'')+
    '<p class="desc">'+esc(paused?'Your drink is safe. The universe will wait.':s.brief)+'</p>'+
    '<div class="load">'+icon('cup')+' '+esc(drink.name)+' · '+esc(glass.name)+'</div>'+
    (cfg.mode===MODE.chill?'':'<p class="rule"><b>House rule</b> '+esc(s.twist)+'</p>')+
    '<p class="mission">'+mission(cfg)+'</p>'+
    (goal?'<div class="goal">'+icon('star')+' '+(cfg.mode===MODE.delivery?'Goal':'Bonus')+' · '+esc(goal)+'</div>':'')+
    '<div class="tips">'+(pair?'<b>Drag</b> each side to tilt. Use <b>WASD</b> to dodge with the main glass and <b>arrows</b> for the other.':coop?'<b>P1</b> · Drag to balance, WASD to move. <b>P2</b> · Arrows to aim, U to guard, O for action, P for the rail.':
      '<b>Drag</b> to tilt. Hold <b>Guard</b> to block and <b>Rail</b> to steady your hand.')+'</div>'+
    '<div class="actions">'+button(paused?'pause':'start',paused?'Resume':'Start round','play')+
    (paused?button('restart','Restart','restart','btn outline'):button('setup','Game setup','sliders','btn outline'))+'</div>'+
    (enter&&!paused?'<div class="actions xr">'+enter+'</div><p class="safety">Clear your play area. Use virtual drinks only.</p>':'')+
    '<div class="cluster">'+textButton('help','Controls','question')+textButton('settings','Settings','sliders')+
    (paused?textButton('setup','Change game','grid'):textButton('modes','Modes','grid'))+'</div></article>'
}
// The first shift, before it starts and while it is paused.
export function room(g,paused=false){
  if(g.sim.config.mode===MODE.pub)return '<article class="brief"><h2>The pub is open</h2><p class="desc">It only exists in a headset.</p><div class="actions">'+(g.support.vr?button('vr','Enter VR','vr'):button('home','Home','back'))+'</div></article>'
  const vr=g.support.vr&&!paused
  return '<article class="brief"><div class="eyebrow">Training</div><h2>'+(paused?'On a break':'Your first shift')+'</h2>'+
    '<p class="desc">'+(paused?'Buddy is holding your spot.':'Buddy shows you every move, one at a time. You can’t fail this one.')+'</p>'+
    '<div class="actions">'+(vr?button('vr','Start in VR','vr')+button('start','Use this screen','play','btn outline'):button(paused?'pause':'start',paused?'Resume':'Start training','play'))+'</div>'+
    (vr&&g.support.ar?'<div class="actions xr">'+button('ar','Tabletop MR','mr','btn outline')+'</div>':'')+
    '<p class="safety">'+(vr?'Sit or stand with room to reach. ':'')+'Use virtual drinks only.</p>'+
    '<div class="cluster">'+textButton('graduate','Skip training','arrow')+textButton('settings','Settings','sliders')+'</div></article>'
}
export function clipControls(g){
  if(g.clip.file)return button('download','Save clip','save','text-btn')+(g.clip.shareable?textButton('share','Share clip','send'):'')
  return SpillClip.type()?textButton('record','Record clip','movie'):''
}
export function report(g){
  const {result:r,party,awards,sim:{config:c}}=g
  const incident=g.caption?'Barkeep  “'+g.caption+'”':r.win?(r.pct>=87?'An unreasonable amount of liquid survived.':'The mop department has a few questions.'):c.stage.incident
  const win=r.win
  const title=win?(r.ml===0?'Spotless!':'Still standing!'):reason[r.reason]
  const shots=r.avoided+r.blocked
  const line=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>'
  const next=party?!party.done:win&&c.mode!==MODE.daily
  const campaignEnd=c.mode===0&&c.level===g.lastLevel
  const nextLabel=party?'Next player':campaignEnd?'Tour complete':'Next stop'
  const rewards=[...awards.earned,...awards.opened].map(x=>esc(x.name))
  const recap='<div class="paper-slip"><div class="eyebrow">Incident report · '+esc(c.stage.name)+'</div>'+
    '<h2>'+title+'</h2><p class="incident">'+esc(incident)+'</p><div class="rating"><strong>'+r.pct.toFixed(1)+'<small>%</small></strong>'+
    '<div><b>'+fmt(r.score)+' pts</b><span>'+ranks[r.rank]+'</span></div></div>'+
    '<dl class="facts">'+line('Spilled',r.ml.toFixed(1)+' ml')+line('Time',r.seconds.toFixed(1)+' s')+line('Glass',Math.round(r.health)+'%')+
    line('Avoided',shots)+line('Saves',r.saves)+line('Close calls',r.close)+'</dl>'+
    '<details><summary>Full damage assessment</summary><dl class="facts">'+
    line('Blocked',r.blocked)+line('Hits',r.hits)+line('Dodged',r.avoided)+line('Pours',r.pours)+line('Peak tilt',Math.round(Math.atan(r.peak)*180/Math.PI)+'°')+
    line('Best streak',r.combo)+line('Catches',r.catches)+line('Style',r.style)+line('Orders obeyed',r.orders)+line('Passes',r.passed)+line('Juggles',r.juggled)+line('Saved drops',r.recovered)+'</dl></details>'+
    '<div class="stamps">'+icon(r.bonus?'star':'cup')+' '+(r.bonus?'Bonus earned':'Bonus missed')+(awards.stamps?' · +'+awards.stamps+' house stamp'+(awards.stamps>1?'s':''):'')+'</div>'+
    (rewards.length?'<p class="earned">Unlocked '+rewards.join(' · ')+'</p>':'')+
    (party?'<ol class="rounds">'+party.standings().map((x,i)=>'<li><b>'+esc(x.player)+'</b> '+(party.mode===MODE.versus?x.pct.toFixed(2)+'%':fmt(x.score)+' pts')+(i===0&&party.done?' · Winner!':'')+'</li>').join('')+'</ol>':'')+
    (c.mode===MODE.daily&&win&&g.app.scores.online?'<div id="submit-row">'+textButton('submit','Post to the daily board','trophy')+'</div>':'')+
    '<div class="actions">'+(next?button('next',nextLabel,'arrow'):'')+
    (!party||party.done?button('restart',party?'New series':'Try again','restart',next?'btn outline':'btn primary'):'')+
    (g.hasReplay?button('replay','Replay','trailer','btn outline'):'')+'</div>'+
    '<div class="cluster report-links">'+textButton('setup','Game setup','sliders')+textButton('home','Home','back')+(!party&&canSkip(g.app.profile,r)?textButton('skip','Skip this stop','arrow'):'')+'<span id="clip-actions">'+(g.hasReplay?clipControls(g):'')+'</span></div></div>'
  return recap
}
export function cinema(g){
  return '<div class="screen-label">'+icon('movie')+(g.clip.active?'Recording':'Spill cam')+'<b id="playback-pct"></b></div>'+
    '<div class="timeline">'+iconButton('freeze','Pause or resume replay','pause')+
    '<input type="range" min="0" max="1000" step="1" value="0" aria-label="Seek through replay" id="seek" '+(g.clip.active?'disabled':'')+'>'+
    button('cut','Auto','movie','pill')+button('replay',g.clip.active?'Stop':'Back','back','pill')+'</div>'
}
