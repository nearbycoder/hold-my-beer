import {icon} from './icons.js'
import {MODE} from './protocol.js'
import {jobs} from './campaign.js'
export const $=(s,root=document)=>root.querySelector(s)
export const all=(s,root=document)=>[...root.querySelectorAll(s)]
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const num=n=>String(n).padStart(2,'0')
export const fmt=n=>Math.round(n).toLocaleString('en-US')
export function clock(n){
  n=Math.max(0,Math.ceil(n))
  return Math.floor(n/60)+':'+num(n%60)
}
export const button=(cmd,label,i='',cls='btn primary')=>'<button type="button" class="'+cls+'" data-cmd="'+cmd+'">'+(i?icon(i):'')+label+'</button>'
export const textButton=(cmd,label,i)=>button(cmd,label,i,'text-btn')
export const iconButton=(cmd,label,i)=>'<button type="button" class="circle" title="'+label+'" aria-label="'+label+'" data-cmd="'+cmd+'">'+icon(i)+'</button>'
export const field=(title,control)=>'<label class="field"><span>'+title+'</span>'+control+'</label>'
export const select=(name,list,value,disabled=false)=>'<select name="'+name+'" '+(disabled?'disabled':'')+'>'+list.map(([id,t,lock=false])=>'<option value="'+id+'" '+(String(value)===String(id)?'selected':'')+(lock?' disabled':'')+'>'+esc(t)+'</option>').join('')+'</select>'
export const switcher=(name,label,checked)=>'<label class="switch-row"><input type="checkbox" name="'+name+'" '+(checked?'checked':'')+'>'+label+'</label>'
export function task(cfg){
  return cfg.mode===MODE.delivery?'Serve all three coasters':cfg.stage.goal
}
export function mission(cfg){
  switch(cfg.mode){
    case MODE.chill:return 'No clock. Pour, play and refill whenever you like.'
    case MODE.endless:return 'Survive 30 seconds to qualify. Keep going until the glass gives up.'
    case MODE.delivery:return 'Move over each glowing coaster and hold steady for a moment.'
    case MODE.perfect:return 'Keep every drop until time runs out.'
    case MODE.double:return 'Keep both drinks intact until the clock runs out.'
    case MODE.party:return 'Protect your drink for 18 seconds. Highest score wins.'
    case MODE.versus:return 'The fullest drink wins. Everyone gets the same hazards.'
    case MODE.coop:return 'One player balances. A partner guards, braces and works the controls.'
    case MODE.orbit:return 'Guide floating drops back into your glass and dodge the debris.'
    default:return cfg.target>1?'Keep at least '+cfg.target+'% until last call.':'Stay upright with something left in the glass.'
  }
}
export function hint(cfg,side=-1){
  const name=side<0?'left':'right'
  return [
    'Hold Guard just before impact.',
    'Hold Rail between attacks.',
    'Press Action when the gate lights up.',
    'Move '+name+', then press Action.',
    'Hold Move and steer '+name+'.',
    'Move '+name+' and press Action to throw.',
    'Tap Pass to switch hands.',
    'Press Catch when the spare drops.',
    'Press Action and trust the robot.',
    'Use Rail and keep the glass upright.',
    'Move sideways to dodge the next hit.',
    'Hold Move and slide '+name+' over the coaster.',
  ][cfg.job]??jobs[cfg.job]?.hint
}
let timer
export function toast(s){
  const el=$('#toast')
  el.hidden=false
  el.textContent=s
  clearTimeout(timer)
  timer=setTimeout(()=>{el.hidden=true},3600)
}
export const percentage=n=>n>=99.99999?'100%':n>0&&n<1?'<1%':Math.floor(n)+'%'
