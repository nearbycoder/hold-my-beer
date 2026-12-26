import {campaign,daily} from './campaign.js'
import {modes,drinks,glasses,gloves,outfits,props,modifiers,hex} from './catalog.js'
import {MODE,configure} from './protocol.js'
import {allowed,campaignMax} from './progress.js'
import {icon} from './icons.js'
import {songs} from './music.js'
import {field,select,esc,switcher,button,num} from './ui.js'

const row=(label,control)=>'<div class="row"><b>'+label+'</b>'+control+'</div>'
const asPercent=v=>Math.round(v*100)+'%'
const units={tall:v=>(v>0?'+':'')+Math.round(v*100)+' cm'}
export const readout=(name,v)=>(units[name]??asPercent)(v)
const range=(name,label,value,lo,hi,step='.01')=>'<label class="range"><span>'+label+' <output for="'+name+'">'+readout(name,value)+'</output></span><input type="range" id="'+name+'" name="'+name+'" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+value+'"></label>'
function pick(p,items,name,label,chosen,disabled=false){
  const list=items.filter(item=>!item.alcohol||!p.prefs.noAlcohol).map(item=>{
    const ok=allowed(p,item)
    return [item.id,item.name+(ok?'':' · '+item.unlock+' stamps'),!ok]
  })
  return field(label,select(name,list,chosen,disabled))
}
export function locker(p,config){
  const cfg=configure({...p.prefs,...config})
  return '<div class="fields">'+pick(p,drinks,'drink','Drink',cfg.drink,cfg.mode===MODE.daily)+
    pick(p,glasses,'glass','Container',cfg.glass,[MODE.daily,MODE.tiny].includes(cfg.mode))+
    pick(p,gloves,'glove','Gloves',cfg.glove)+pick(p,outfits,'outfit','Outfit',cfg.outfit)+'</div>'+
    switcher('noAlcohol','Alcohol-free only',p.prefs.noAlcohol)+
    '<p class="subtle">You have '+p.stamps+' house stamps. Each win earns one and a completed bonus earns another.</p>'
}
export function gearPicker(p,c,kind){
  const entries={drink:drinks,glass:glasses,glove:gloves,outfit:outfits}[kind]
  return '<div class="tabs">'+[['drink','Drinks'],['glass','Vessels'],['glove','Gloves'],['outfit','Outfits']].map(([k,title])=>
    '<button data-category="'+k+'" aria-pressed="'+(kind===k)+'">'+title+'</button>').join('')+'</div>'+
    '<div class="gear">'+entries.filter(i=>!i.alcohol||!c.noAlcohol).map(i=>{
      const locked=!allowed(p,i)
      const code=kind==='glass'?'cup':kind==='drink'?'droplet':kind==='glove'?'hands':'star'
      const desc=kind==='glass'?i.capacity+' ml · '+i.mass+' g · '+i.difficulty.toFixed(2)+'×':kind==='drink'?i.note:''
      return '<button class="item" data-item="'+i.id+'" aria-pressed="'+(i.id===c[kind])+'" '+(locked?'disabled':'')+'><span class="swatch" style="--fill:'+hex(i.color??i.trim)+'">'+icon(code)+'</span><span><b>'+esc(i.name)+'</b><small>'+esc(desc)+'</small></span>'+
        (locked?'<small>'+icon('lock')+' '+i.unlock+'</small>':i.id===c[kind]?icon('check'):'')+'</button>'
    }).join('')+'</div>'
}
const modForm=(p,c)=>'<section class="block"><h4>House rules</h4><p>Stack unlocked modifiers for a bigger score multiplier.</p><div class="modifier-list">'+modifiers.map(m=>{
  const locked=!allowed(p,m)
  return '<label class="choice'+(locked?' locked':'')+'"><input type="checkbox" name="modifier" value="'+m.bit+'" '+(locked?'disabled':'')+((c.mask&m.bit)?' checked':'')+'><span><b>'+m.name+'</b><small>'+(locked?'Opens at '+m.unlock+' stamps':m.desc)+'</small></span></label>'
}).join('')+'</div></section>'

export function routeEditor(points){
  return '<div class="route-map" id="pattern" role="button" tabindex="0" aria-label="Add obstacle target. Click the grid or move with arrows and press Enter.">'+
    points.map(([x,y],i)=>'<b style="left:'+((x+1)*50)+'%;top:'+((1-y)*50)+'%">'+(i+1)+'</b>').join('')+
    '<span aria-hidden="true"></span></div><div class="cluster">'+button('undo','Undo point','restart','text-btn')+button('resetpoints','Clear','close','text-btn')+'<output>'+points.length+' / 8</output></div>'
}
function sandbox(c){
  const cast=c.cast||campaign[c.level].cast
  return '<section class="block"><h4>Flying objects</h4>'+
    range('intensity','Chaos intensity',c.intensity,.2,2,'.05')+
    '<div class="fields">'+['Regular','Heavy','Falling','Runaway'].map((name,k)=>field(name,select('prop'+k,props.map((n,i)=>[i,n]),cast[k]))).join('')+'</div>'+
    '<details><summary>Build an obstacle course</summary><p>Tap the grid to set up to eight impact points. Debris follows them in order. Leave it empty for moving targets. These are virtual points relative to your seated reach.</p>'+
    '<div id="route">'+routeEditor(c.course||[])+'</div></details></section>'
}
export function settings(p){
  const c=p.prefs
  return '<form id="preferences">'+
    '<div class="fields">'+field('Drink hand',select('hand',[[1,'Right'],[0,'Left']],c.hand))+field('Posture',select('standing',[[0,'Seated'],[1,'Standing / room-scale']],+c.standing))+'</div>'+
    '<section class="block"><h4>Control</h4><div class="fields">'+range('assist','Grip assistance',c.assist,0,1)+
    range('inputScale','Tilt sensitivity',c.inputScale,.42,1.7)+'</div>'+
    switcher('gripLock','Keep the cup attached when grip is released in XR',c.gripLock)+
    switcher('haptic','Haptics on supported devices',c.haptic)+
    switcher('tilt','Use phone tilt with permission at round start',c.tilt)+
    switcher('noAlcohol','Alcohol-free only',c.noAlcohol)+'</section>'+
    '<section class="block"><h4>Sound</h4><div class="fields">'+range('volume','Master volume',c.volume,0,1)+
    field('Jukebox',select('music',[[0,'Off'],...songs.map((t,i)=>[i+1,t.name])],c.music))+
    range('musicVolume','Music',c.musicVolume,0,1)+range('voiceVolume','Barkeep',c.voiceVolume,0,1)+
    range('effectsVolume','Sound effects',c.effectsVolume,0,1)+'</div>'+
    switcher('captions','Show barkeep captions, even when muted',c.captions)+
    switcher('silent','Mute all sound',c.silent)+'</section>'+
    '<section class="block"><h4>Comfort</h4><div class="fields">'+range('vignette','Edge vignette on a screen',c.vignette,0,.9)+range('motion','Scenery motion',c.motion,0,1)+'</div></section>'+
    '<section class="block"><h4>In a headset</h4><p class="subtle">Push FIT ME on the counter to set height and reach by hand.</p><div class="fields">'+
    field('Getting around',select('travel',[[0,'Walk and teleport'],[1,'Walk only'],[2,'Teleport only'],[3,'Stay at the bar']],c.travel))+
    field('Turning',select('turning',[[0,'30° steps'],[1,'45° steps'],[2,'Smooth']],c.turning))+
    range('comfort','Dark edges while moving',c.comfort,0,1)+range('reach','Arm reach',c.reach,.65,1.6)+range('tall','Eye height',c.tall,-.45,.45)+'</div>'+
    switcher('mini','Miniature diorama',c.mini)+switcher('cheap','Reduced graphics for slower devices',c.cheap)+
    switcher('showHints','Show the balance guide and tips',c.showHints)+switcher('highContrast','High contrast display',c.highContrast)+
    '<p>The scenery moves independently of your head. Mixed reality uses a miniature set and leaves your peripheral vision clear.</p></section>'+
    '<p class="subtle">Settings stay on this device. Applying changes during a round will start a fresh pour.</p>'+
    '<div class="sheet-actions">'+button('preferences','Apply settings','check')+button('close','Cancel','','text-btn')+'</div></form>'
}
export function setup(p,draft){
  const c={...p.prefs,...draft}
  const m=modes[c.mode]
  const day=c.mode===MODE.daily
  const group=[MODE.party,MODE.versus].includes(c.mode)
  const stage=campaign[day?daily().level:c.level]
  const locked=campaignMax(p)
  let parts='<div class="summary-card"><img src="assets/stills/'+stage.id+'.webp" alt=""><div><h3>'+esc(m.name)+'</h3><p>'+m.desc+'</p></div></div>'
  parts+='<div class="fields">'+field('Game mode',select('mode',modes.map(m=>[m.id,m.name]),m.id))+
    field('Challenge',select('level',campaign.map(s=>{
      const stop=m.id===MODE.campaign&&s.id>locked
      return [s.id,num(s.id+1)+' · '+s.name+(stop?' · Locked':''),stop]
    }),stage.id,day))+'</div>'
  if(c.mode===MODE.campaign)parts+='<p class="subtle">Campaign unlocks stops in order. Sandbox lets you try them all now.</p>'
  if(group)parts+='<section class="block">'+field('Players',select('players',Array.from({length:7},(_,i)=>[i+2,(i+2)+' players']),c.players))+
    '<div class="fields">'+Array.from({length:c.players},(_,i)=>field('Player '+(i+1),'<input type="text" maxlength="16" autocomplete="off" name="name'+i+'" placeholder="Player '+(i+1)+'" value="'+esc(c.names?.[i]??p.names[i]??'')+'">')).join('')+'</div></section>'
  if(c.mode===MODE.coop)parts+='<p>Play together at one keyboard, or give the guard a standard gamepad. The first player uses the pointer and WASD. The second aims with arrows and presses U to guard, O for action and P for the rail.</p>'
  if(day)parts+='<p>The house supplies an alcohol-free drink and a fixed vessel for everyone today.</p>'
  parts+='<section class="block"><h4>Your pour</h4>'+locker(p,c)+'</section>'
  if(c.mode===MODE.sandbox)parts+=sandbox(c)
  if(c.mode===MODE.sandbox||c.mode===MODE.chill)parts+=modForm(p,c)
  return '<form id="setup">'+parts+'<div class="sheet-actions">'+button('launch','Pour drink','play')+button('modes','All modes','grid','text-btn')+'</div></form>'
}
