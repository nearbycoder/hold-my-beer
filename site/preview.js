import {drinks,glasses,hex} from './catalog.js'
import {K,MODE,S} from './protocol.js'
import {allowed} from './progress.js'
import {icon} from './icons.js'
import {$,esc,iconButton,percentage,toast} from './ui.js'

export class Preview {
  constructor(app){
    this.app=app
    this.screen=app.display
    this.root=$('#glass-demo')
    this.drink=app.profile.prefs.drink
    this.glass=app.profile.prefs.glass
    this.key=0
    this.x=this.y=0
    this.paint=this.frame.bind(this)
    this.static=matchMedia('(prefers-reduced-motion:reduce)').matches
    this.drawMenu()
    const watcher=new IntersectionObserver(([entry])=>{this.visible=entry.isIntersecting;this.sync()},{rootMargin:'100px'})
    watcher.observe(this.root)
    $('#selection').addEventListener('click',e=>{
      const cmd=e.target.closest('button')?.dataset.cmd
      if(!cmd)return
      const [field,dir]=cmd.split('-')
      const list=field==='drink'?drinks:glasses
      do this[field]=(this[field]+(dir==='next'?1:-1)+list.length)%list.length
      while(field==='drink'&&app.profile.prefs.noAlcohol&&list[this[field]].alcohol)
      this.drawMenu()
      this.sync(true)
    })
    $('#zero').onchange=e=>{
      const p=app.profile.prefs
      p.noAlcohol=e.target.checked
      if(p.noAlcohol&&drinks[p.drink].alcohol)p.drink=1
      if(p.noAlcohol&&drinks[this.drink].alcohol)this.drink=1
      app.save()
      this.drawMenu()
      this.sync(true)
    }
    $('#refill').onclick=()=>{app.sound.unlock();this.sim?.request(K.again)}
    $('#use-drink').onclick=()=>{
      if(!this.isOpen()){app.open('loadout');return}
      Object.assign(app.profile.prefs,{drink:this.drink,glass:this.glass})
      app.save();app.playDefault()
    }
    this.root.addEventListener('pointerdown',e=>{
      if(!this.sim)return
      app.sound.unlock()
      this.drag=[e.clientX,e.clientY,this.root.offsetWidth*.31]
      this.root.setPointerCapture(e.pointerId)
    })
    this.root.addEventListener('pointermove',e=>{
      if(!this.drag)return
      const [x,y,s]=this.drag
      this.x=Math.max(-1.7,Math.min(1.7,(e.clientX-x)/s))
      this.y=Math.max(-1.4,Math.min(1.4,(e.clientY-y)/s))
    })
    this.root.addEventListener('lostpointercapture',()=>this.neutral())
    this.root.addEventListener('keydown',e=>{
      if(!e.code.startsWith('Arrow'))return
      e.preventDefault()
      this.x=Number(e.code==='ArrowRight')-Number(e.code==='ArrowLeft')
      this.y=Number(e.code==='ArrowDown')-Number(e.code==='ArrowUp')
    })
    this.root.addEventListener('keyup',()=>this.neutral())
    this.root.addEventListener('focusout',()=>this.neutral())
    window.addEventListener('resize',()=>{if(this.sim)this.screen.resize()})
  }
  isOpen(){
    return allowed(this.app.profile,drinks[this.drink])&&allowed(this.app.profile,glasses[this.glass])
  }
  neutral(){this.drag=null;this.x=this.y=0}
  drawMenu(){
    const d=drinks[this.drink],g=glasses[this.glass]
    const chooser=(name,type,label,option,list)=>'<div class="chooser"><div class="sub">'+name+' · '+(option.id+1)+' / '+list.length+'</div><div><strong>'+esc(label)+'</strong><div class="cluster">'+iconButton(type+'-prev','Previous '+type,'back')+iconButton(type+'-next','Next '+type,'arrow')+'</div></div></div>'
    const locked=!this.isOpen()
    $('#selection').innerHTML=chooser('Drink','drink',d.name,d,drinks)+chooser('Vessel','glass',g.name,g,glasses)+
      '<p>'+esc(d.note)+'</p><div class="specs"><span>'+g.capacity+' ml</span><span>'+g.mass+' g empty</span><span>'+g.difficulty.toFixed(2)+'× points</span>'+(d.alcohol?'':'<span>Alcohol-free</span>')+'</div>'
    $('#zero').checked=this.app.profile.prefs.noAlcohol
    $('#use-drink').innerHTML=locked?icon('lock')+Math.max(d.unlock,g.unlock)+' stamps':icon('play')+'Play this pour'
  }
  stop(){
    cancelAnimationFrame(this.id)
    this.key++
    this.neutral()
    if(this.sim||this.loading)this.screen.stop()
    this.sim=null;this.loading=false
  }
  async sync(force=false){
    if(this.app.player?.active)return
    if(!this.visible){this.stop();return}
    if(!force&&(this.loading||this.sim))return
    this.stop()
    const key=this.key
    this.loading=true
    this.root.classList.add('loading')
    this.root.querySelector('p')?.remove()
    try{
      const sim=await this.screen.mount(this.root,{preview:true,mode:MODE.chill,glass:this.glass,drink:this.drink,assist:.12,inputScale:1.08})
      if(!sim||key!==this.key)return
      this.sim=sim
      sim.start(true)
      this.last=0
      this.id=requestAnimationFrame(this.paint)
    }catch(e){
      if(key===this.key)this.root.innerHTML='<p>Enable WebGL 2 to try this drink.</p>'
    }finally{
      if(this.key===key){this.loading=false;this.root.classList.remove('loading')}
    }
  }
  frame(t){
    if(!this.sim)return
    this.id=requestAnimationFrame(this.paint)
    if(this.last&&t-this.last<(this.drag?16:33))return
    const dt=this.last?Math.min(.08,(t-this.last)*.001):1/60
    this.last=t
    const sim=this.sim
    const auto=this.drag||this.static||this.x||this.y?0:1
    sim.pad[2]=this.x+auto*.085*Math.sin(t*.0014)
    sim.pad[3]=this.y+auto*.065*Math.sin(t*.0019)
    const s=sim.step(dt,this.screen.aspect)
    this.screen.draw()
    if(this.drag||s[S.sound]&32)this.app.sound.play(s[S.sound])
    $('#demo-pct').textContent=percentage(s[S.total])
  }
}
