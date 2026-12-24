import {icon,icons} from './icons.js'
import {campaign} from './campaign.js'
import {drinks,glasses,modes} from './catalog.js'
icons()
const $=s=>document.querySelector(s)
const stats=[campaign.length+' handcrafted challenges',modes.length+' game modes',drinks.length+' drinks',glasses.length+' containers','100% open source']
const roll='<div>'+stats.map(s=>icon('burst')+s).join('').repeat(2)+'</div>'
$('#strip').innerHTML=roll+roll
const featured=[13,39,45,0,28,15,5,42,29,20,26,49]
let slide=0
function showCards() {
  $('#featured').innerHTML=[0,1,2].map(k=>{
    const s=campaign[featured[(slide+k)%featured.length]]
    return '<button class="card" data-stage="'+s.id+'"><img src="assets/stills/'+s.id+'.webp" alt="" width="960" height="540"><span class="number">#'+String(s.id+1).padStart(2,'0')+'</span><div class="card-body"><h3>'+s.name+'</h3><p>'+s.brief+'</p><span class="circle">'+icon('arrow')+'</span></div></button>'
  }).join('')
}
showCards()
for(const [name,dir] of [['prev',-1],['next',1]]){
  $('#'+name+'-stages').onclick=()=>{
    const count=matchMedia('(max-width:535px)').matches?1:matchMedia('(max-width:740px)').matches?2:3
    slide=(slide+dir*count+featured.length)%featured.length
    showCards()
  }
}

import {Player} from './player.js'
import {Screens} from './app.js'
import {toast} from './ui.js'
import {MODE} from './protocol.js'

const app=new Screens()
app.player=new Player(app)
app.refresh(false)
// Read by the automated playtest and handy in the console. It holds no secrets.
window.__beer=app
$('#play-now').onclick=()=>app.begin()
// In a headset's browser the big button goes straight in. Everywhere else the page says where it is best.
app.player.ready.then(({vr,ar})=>{
  $('#best').hidden=vr
  if(!vr)return
  const go=$('#play-now')
  go.innerHTML=icon('vr')+'Enter VR'
  go.setAttribute('aria-label','Enter VR')
  go.onclick=()=>app.player.immerse()
  $('#hero-flat').hidden=false
  $('#hero-flat').onclick=()=>app.begin()
  if(ar){$('#hero-mr').hidden=false;$('#hero-mr').onclick=()=>app.player.immerse(true)}
})
const nav=$('#nav'),burger=$('#menu')
function toggleNav(open){
  nav.classList.toggle('open',open)
  burger.setAttribute('aria-expanded',String(open))
  burger.innerHTML=icon(open?'close':'menu')
}
document.addEventListener('click',e=>{
  const el=e.target.closest('a,button')
  if(!el?.closest('#menu'))toggleNav(false)
  else toggleNav(!nav.classList.contains('open'))
  if(!el)return
  if(el.dataset.open)app.open(el.dataset.open)
  if(el.dataset.video)app.open(el.dataset.video)
  if(el.dataset.stage)app.playStage(+el.dataset.stage)
  if(el.hasAttribute('data-sound'))app.mute()
})
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleNav(false)})
const hero=$('.hero')
const moveAllowed=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)')
hero.addEventListener('pointermove',e=>{
  if(!moveAllowed.matches)return
  const x=e.clientX/innerWidth-.5,y=e.clientY/innerHeight-.5
  for(const [key,n] of [['--mx',x*13],['--my',y*13],['--bx',x*-8],['--by',y*-8]])hero.style.setProperty(key,n.toFixed(1)+'px')
})
const opt=new URL(location.href).searchParams
if(opt.has('play')){
  const stage=Number(opt.get('stage'))
  if(opt.get('play')==='daily')app.play({mode:MODE.daily})
  else if(opt.has('stage')&&Number.isInteger(stage)&&campaign[stage])app.playStage(stage)
  else app.playDefault()
}
if('serviceWorker'in navigator&&location.protocol==='https:'){
  window.addEventListener('load',()=>navigator.serviceWorker.register(new URL('../sw.js',import.meta.url)).catch(()=>{}))
}
