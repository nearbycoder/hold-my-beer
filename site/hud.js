import {icon} from './icons.js'
import {S,MODE,PHASE} from './protocol.js'
import {events} from './campaign.js'
import {props} from './catalog.js'
import {$,task,hint,clock,percentage} from './ui.js'

const notes=['','Blocked!','Ouch!','Nice dodge!','Caught it! Press Action to throw.','Bullseye!','Switched hands','Buddy’s got it','Catch it!','Thanks, Buddy!','Saved!','Rest your arm','Heads up!','Gate switched','Fixed it!','Wrong fuse','Nice steering','Move your hands closer','Reach for the switch','Served!','Clean past!','It saw you move!','Like a statue!','Cool hands!','Too hot!','Saved it!','Close one!']
const tool=(act,label,key,i='')=>'<button data-act="'+act+'" class="hotkey">'+(i?icon(i):'')+'<span>'+label+'</span><kbd>'+key+'</kbd></button>'
// The first shift on a screen. Keys are the step numbers in game/lesson.blood; the ones about hands never come up here.
const touch=matchMedia('(pointer:coarse)').matches
const steps={
  5:['Keep it level',touch?'Hold Move and slide the glass over the glowing coaster. Keep it there.':'Hold A or D to slide the glass over the glowing coaster. Keep it there.','move'],
  6:['Now spill some','Drag sideways to tip the glass. Feel how easily it goes? Never do that again.',''],
  7:['Block the pretzels',touch?'Hold Guard just before a pretzel lands.':'Hold Space just before a pretzel lands.','guard'],
  8:['Hold the rail',touch?'The floor is shaking! Hold Rail.':'The floor is shaking! Hold Shift.','brace'],
  9:['Throw a ball',touch?'Slide toward the target, then tap Action.':'Hold A or D to move toward the target, then press E.','use'],
  10:['Swap hands',touch?'Tap Pass.':'Press Q.','pass'],
  11:['Trust Buddy',touch?'Tap Buddy. He gives it back. Usually.':'Press F. He gives it back. Usually.','lend'],
  15:['You’re hired!','Rule one: the world can end. Just don’t spill the beer.',''],
}
function text(el,v){if(el.textContent!==v)el.textContent=v}
const percent=n=>Math.round(n)+'%'
export class HUD {
  constructor(node){this.node=node}
  show(cfg){
    this.cfg=cfg
    const pair=cfg.mode===MODE.double,solo=pair||cfg.mask&512
    const noTask=cfg.mode===MODE.chill
    const tools=[tool('move','Move','WASD','hands')]
    if(!solo)tools.push(tool('guard','Guard','Space','shield'),tool('brace','Rail','Shift'))
    if(!solo)tools.push(tool('use','Action','E'),tool('pass','Pass','Q'))
    if(!pair)tools.push(tool('toss','Toss','T'),tool('lend','Buddy','F'))
    if(noTask)tools.push('<button class="hotkey" data-cmd="restart">'+icon('restart')+' Refill</button>')
    const bar=i=>'<div class="liquid-readout" data-cup="'+i+'"><div>'+icon('cup')+'<b>100%</b></div><div class="meter"><i></i></div></div>'
    this.node.innerHTML='<div class="readouts">'+bar(0)+(pair?bar(1):'')+'<div class="health">'+icon('shield')+'<span>100%</span></div></div>'+
      '<div class="timer">'+icon('clock')+'<b></b></div>'+
      '<div class="objective" '+(noTask?'hidden':'')+'><div><em>'+(cfg.mode===MODE.delivery?'Goal':'Bonus')+'</em> '+task(cfg)+' <b></b></div><span></span></div>'+
      '<div class="cues"><div class="callout" role="status"></div><div class="action-note"></div><div class="barkeep" role="status"></div></div><div class="combo"></div>'+
      '<div class="reticle" aria-hidden="true"><i></i><b></b></div>'+
      '<div class="hotbar">'+tools.join('')+'</div><div class="countdown"></div>'
    if(cfg.mode===MODE.lesson){$('.hotbar',this.node).insertAdjacentHTML('beforeend','<button class="hotkey" data-cmd="step">'+icon('arrow')+' Skip step</button>');$('.objective',this.node).hidden=true;$('.timer',this.node).hidden=true}
    this.pair=pair
    this.node.classList.toggle('paired',pair)
    this.solo=solo
    this.cups=[...this.node.querySelectorAll('.liquid-readout')].map(el=>({el,n:$('b',el),bar:$('i',el)}))
    this.health=$('.health span',this.node)
    this.timer=$('.timer b',this.node)
    this.goal=$('.objective b',this.node)
    this.tip=$('.objective span',this.node)
    this.warning=$('.callout',this.node)
    this.note=$('.action-note',this.node)
    this.caption=$('.barkeep',this.node)
    this.combo=$('.combo',this.node)
    this.count=$('.countdown',this.node)
    this.toss=$('[data-act="toss"] span',this.node)
    this.move=$('[data-act="move"]',this.node)
    this.pass=$('[data-act="pass"]',this.node)
    this.guard=$('[data-act="guard"]',this.node)
    this.hold=$('[data-act="brace"]',this.node)
    this.cross=$('.reticle',this.node)
    this.cue=$('.reticle i',this.node)
    this.hand=$('.reticle b',this.node)
    this.tip.hidden=!cfg.showHints
    this.node.hidden=false
    this.next=0
  }
  teach(s){
    const step=steps[s[S.step]]
    if(!step)return
    const [title,line,tool]=step,won=s[S.cheer]>0
    text(this.warning,won?'That’s it!':title+(s[S.wanted]>1?' '+Math.min(s[S.done],s[S.wanted])+'/'+s[S.wanted]:''))
    text(this.note,won?'':line)
    for(const b of this.node.querySelectorAll('.hotkey'))b.classList.toggle('wanted',!won&&b.dataset.act===tool&&!!tool)
  }
  update(now,s,pad,caption=''){
    if(this.node.hidden||now<this.next)return
    this.next=now+33
    const c=this.cfg
    for(let i=0;i<this.cups.length;i++){
      const v=s[i?S.second:S.percent],cup=this.cups[i]
      text(cup.n,percentage(v))
      cup.bar.style.width=percent(v)
      cup.el.classList.toggle('at-risk',v<c.target||v<24)
    }
    text(this.health,percent(s[S.health]))
    this.health.parentNode.classList.toggle('at-risk',s[S.health]<35)
    text(this.timer,clock(s[S.timer]))
    const waiting=s[S.phase]===PHASE.count
    text(this.count,waiting?String(Math.max(1,Math.ceil(s[S.count]))):'')
    text(this.caption,caption?'Barkeep  “'+caption+'”':'')
    this.node.classList.toggle('waiting',waiting)
    if(waiting)return
    if(c.mode===MODE.lesson)return this.teach(s)
    const met=s[S.progress]>=s[S.quota]
    text(this.goal,met?'✓':Math.round(s[S.progress])+'/'+s[S.quota])
    this.goal.classList.toggle('done',met)
    text(this.tip,met?'':hint(c,s[S.switchSide]))
    const catching=s[S.holder]===2||s[S.holder]===4||s[S.catchTime]>0
    const spare=s[S.spare]>0
    if(this.toss){
      text(this.toss,catching?'Catch':s[S.warning]===10||spare?'Wait':'Toss')
      this.toss.parentNode.classList.toggle('wanted',!!s[S.catchReady])
    }
    if(this.guard){
      this.guard.style.setProperty('--energy',percent(s[S.grab]))
      this.guard.classList.toggle('spent',s[S.assist]>0||spare)
      this.guard.classList.toggle('held',!spare&&!!(pad[0]&1))
      this.hold.classList.toggle('held',!spare&&!!(pad[0]&32))
    }
    // Get both glasses moving as soon as the warning ring appears. A free
    // hand can wait for the closer swat cue.
    const dodge=this.solo||spare||s[S.assist]>0
    const danger=s[S.kind]>=0&&s[S.streak]<(dodge||s[S.catchTime]>0?1.12:.8)
    const warning=events[s[S.warning]]
    const order=s[S.pole]||s[S.warning]
    const pole=order===18||order===19
    const hot=s[S.heat]>0||order===21
    const incoming=danger?props[s[S.kind]]+' · '+(dodge?(s[S.near]>0?'Dodge left!':'Dodge right!'):'Guard!'):''
    let cue='',moveHint=''
    if(s[S.freeze]>0)cue=s[S.freeze]>1.8?'Freeze!':'Stay still!'
    else if(catching&&s[S.palm]<12)cue='Action to throw first!'
    else if(catching)cue=s[S.holder]===4?'Pick up your glass!':s[S.catchTime]&&!s[S.catchReady]?'Get ready to catch':'Catch now!'
    else if(hot)cue=touch?'Hot! Tap Pass!':'Hot! Pass · Q'
    else if(pole){
      const lift=order===19
      cue=s[S.clear]?'Hold it there!':this.pair?(lift?'Lift both!':'Lower both!'):events[order].warning
      if(!s[S.clear])moveHint=touch?(lift?'Drag Move up':'Drag Move down'):(lift?'Hold W':'Hold S')
    }
    else if(s[S.palm]<12)cue='Action to throw!'
    else if(danger)cue=incoming
    else if(warning)cue=warning.warning
    else if(spare)cue='Keep both upright!'
    else if(s[S.assist]>0)cue='Let your arm rest'
    else if(s[S.time]<2.3&&c.showHints)cue=this.pair?'Drag each side to tilt':'Drag gently to tilt'
    text(this.warning,cue)
    this.warning.parentNode.classList.toggle('incoming',danger&&cue===incoming)
    this.warning.classList.toggle('alert',catching||hot||cue===incoming&&danger)
    this.warning.classList.toggle('clear',!!s[S.clear]&&!catching&&!hot)
    this.move.classList.toggle('wanted',(pole||danger&&dodge)&&!catching)
    this.pass?.classList.toggle('wanted',hot&&!catching)
    const next=s[S.near]>0?'Then dodge left!':'Then dodge right!'
    const secondary=cue!==incoming&&danger?(s[S.freeze]>0?props[s[S.kind]]+' on thaw!':s[S.catchTime]>0?next:catching?'':incoming):''
    const saved=caption&&s[S.notice]===25
    text(this.note,secondary||moveHint||(s[S.noticeTime]>0&&!catching&&!danger&&!saved?notes[s[S.notice]]||'':''))
    text(this.combo,s[S.combo]>=3?'×'+s[S.combo]+' streak':'')
    this.cross.hidden=!c.showHints||c.mode===MODE.chill
    if(!this.cross.hidden){
      const g=Math.max(4,s[S.gravity]*9.81)
      const px=(n)=>Math.max(-17,Math.min(17,n*35)).toFixed(1)+'px'
      this.cue.style.transform='translate('+px(s[S.cueX]/g)+','+px(s[S.cueY]/g)+')'
      this.hand.style.transform='translate('+px(s[S.tiltX])+','+px(s[S.tiltY])+')'
    }
  }
}
