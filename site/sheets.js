import {$,all,esc,button,iconButton,toast,num} from './ui.js'
import {icon} from './icons.js'
import {campaign} from './campaign.js'
import {chapters,modes,drinks,glasses,gloves,outfits} from './catalog.js'
import {MODE} from './protocol.js'
import {allowed,campaignMax,cleanName} from './progress.js'
import {setup,settings,gearPicker,routeEditor,readout} from './forms.js'
import {guide,info,records} from './guide.js'
const titles={levels:'All challenges',modes:'Game modes',settings:'Settings',loadout:'Tap list',controls:'How to play',records:'My stats',setup:'Game setup',info:'Credits & privacy',submit:'Daily Spill'}
const collections={drink:drinks,glass:glasses,glove:gloves,outfit:outfits}

function showLevels(chapter,profile){
  const max=campaignMax(profile)
  return '<div class="tabs chapters">'+chapters.map((name,id)=>'<button data-chapter="'+id+'" aria-pressed="'+(id===chapter)+'">'+name+'</button>').join('')+'</div><p>Clear campaign stops in order. Try any other stop in Sandbox.</p>'+
    '<div class="places">'+campaign.filter(s=>s.chapter===chapter).map(s=>'<button data-level="'+s.id+'"><img src="assets/stills/'+s.id+'.webp" loading="lazy" width="480" height="270" alt="">'+
      '<span><b>'+num(s.id+1)+' · '+esc(s.name)+'</b><small>'+s.duration+' sec · '+(profile.cleared.includes(s.id)?'Cleared':profile.skipped.includes(s.id)?'Skipped':s.id<=max?'Campaign':'Sandbox')+'</small></span></button>').join('')+'</div>'
}
function showModes(){
  return '<div class="mode-list">'+modes.map(m=>'<button data-mode="'+m.id+'">'+icon(m.icon)+'<span><b>'+m.name+'</b><small>'+m.desc+'</small></span>'+icon('arrow')+'</button>').join('')+'</div>'
}
export class Sheets {
  constructor(app){
    this.app=app
    this.dialog=$('#sheet')
    this.body=$('#sheet-body')
    this.dialog.addEventListener('click',e=>{
      if(e.target===this.dialog){this.dismiss();return}
      const btn=e.target.closest('button')
      if(btn)this.click(btn)
      const map=e.target.closest('#pattern')
      if(map){
        const rect=map.getBoundingClientRect()
        this.addPoint((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2)
      }
    })
    this.dialog.addEventListener('keydown',e=>{
      if(e.target.id!=='pattern')return
      if(e.key==='Enter'||e.key===' '){e.preventDefault();this.addPoint(...this.pointer);$('#pattern').focus();return}
      if(!e.key.startsWith('Arrow'))return
      e.preventDefault()
      const axis=['ArrowUp','ArrowDown'].includes(e.key)?1:0
      this.pointer[axis]=Math.max(-1,Math.min(1,this.pointer[axis]+(['ArrowUp','ArrowRight'].includes(e.key)?.2:-.2)))
      this.placePointer()
    })
    this.dialog.addEventListener('input',e=>{
      const el=e.target
      if(el.type==='range')el.closest('.range').querySelector('output').value=readout(el.name,+el.value)
      if(el.name?.startsWith('name'))this.draft.names[Number(el.name.slice(4))]=el.value
    })
    this.dialog.addEventListener('submit',e=>{e.preventDefault();this.click({dataset:{cmd:this.name==='settings'?'preferences':this.name==='submit'?'publish':'launch'}})})
    this.dialog.addEventListener('change',e=>this.changed(e.target))
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.dismiss()})
  }
  get profile(){return this.app.profile}
  open(name,options={}){
    const prefs=this.profile.prefs
    const level=options.level??campaignMax(this.profile)
    this.draft={mode:options.mode??0,level,...options,drink:prefs.drink,glass:prefs.glass,glove:prefs.glove,outfit:prefs.outfit,noAlcohol:prefs.noAlcohol,
      mask:options.mask||0,intensity:options.intensity??prefs.intensity,players:options.players??prefs.players,names:[...this.profile.names],course:structuredClone(options.course||[]),
      cast:(options.cast??campaign[level].cast).slice()}
    this.help=matchMedia('(pointer:coarse)').matches?'Touch':'Desktop'
    this.chapter=campaign[level].chapter
    this.pointer=[0,0]
    this.category='drink'
    this.render(name)
    if(!this.dialog.open)this.dialog.showModal()
    document.body.classList.add('modal')
  }
  dismiss(){
    if(!this.dialog.open)return
    this.dialog.querySelector('video')?.pause()
    this.dialog.close()
    this.body.replaceChildren()
    document.body.classList.remove('modal')
    this.name=null
  }
  render(name=this.name,keep=false){
    const p=this.profile,d=this.draft
    this.name=name
    const prior=this.body.scrollTop
    const active=document.activeElement?.name
    let content=''
    let title=titles[name]
    switch(name){
      case 'levels':content=showLevels(this.chapter,p);break
      case 'modes':content=showModes();break
      case 'setup':content=setup({...p,prefs:{...p.prefs,noAlcohol:d.noAlcohol}},d);break
      case 'controls':content=guide(this.help);break
      case 'settings':content=settings(p);break
      case 'records':content=records(p);break
      case 'loadout':content='<p>'+p.stamps+' stamps · Each win and completed bonus earns a stamp. Preview locked pours on the home page.</p>'+
        gearPicker(p,d,this.category)+'<div class="sheet-actions">'+button('wear','Use selection','check')+button('records','Achievements','trophy','text-btn')+'</div>';break
      case 'info':content=info;break
      case 'submit':content=this.app.scores.form(this.app.player.result);break
      case 'trailer':case 'spill':
        title=name==='trailer'?'Official trailer':'The spill reel'
        content='<video controls autoplay playsinline '+(p.prefs.silent?'muted ':'')+'poster="assets/stills/'+(name==='trailer'?'13':'spill')+'.webp" src="assets/media/'+name+'.mp4" aria-label="'+title+'"></video>'+
          '<p>'+(name==='trailer'?'Captured in-game. The world can end. Just don’t spill the beer.':'A slow-motion look at what went wrong. Nobody tell the bartender.')+'</p>'+
          '<div class="sheet-actions">'+button('begin','Play now','play')+'</div>'
        break
    }
    this.dialog.className='sheet '+name
    this.body.innerHTML='<div class="sheet-top"><h3 id="sheet-title">'+title+'</h3>'+iconButton('close','Close','close')+'</div><div class="sheet-content">'+content+'</div>'
    this.body.scrollTop=keep?prior:0
    if(keep&&active&&/^[a-z0-9]+$/i.test(active))this.body.querySelector('[name="'+active+'"]')?.focus({preventScroll:true})
    if(name==='trailer'||name==='spill'){
      const v=$('video',this.body)
      v.volume=p.prefs.volume
      v.play().catch(()=>{})
    }
  }
  changed(el){
    if(this.name!=='setup')return
    const d=this.draft,k=el.name,val=+el.value
    const dirty=['mode','level','noAlcohol','players']
    if(k==='modifier'){if(el.checked)d.mask|=val;else d.mask&=~val}
    else if(k==='noAlcohol'){d.noAlcohol=el.checked;if(d.noAlcohol&&drinks[d.drink].alcohol)d.drink=1}
    else if(/^prop\d$/.test(k))d.cast[+k.at(-1)]=val
    else if(!k.startsWith('name'))d[k]=val
    if(k==='mode'&&d.mode===MODE.campaign&&d.level>campaignMax(this.profile))d.level=campaignMax(this.profile)
    if(k==='level')d.cast=campaign[val].cast.slice()
    if(dirty.includes(k))this.render('setup',true)
  }
  addPoint(x,y){
    const pts=this.draft.course
    if(pts.length>=8)return
    pts.push([x,y].map(x=>Math.max(-1,Math.min(1,x))))
    this.drawPoints()
  }
  drawPoints(){
    $('#route').innerHTML=routeEditor(this.draft.course)
    this.placePointer()
  }
  placePointer(){
    const marker=$('#pattern span')
    marker.style.left=((this.pointer[0]+1)*50)+'%'
    marker.style.top=((1-this.pointer[1])*50)+'%'
  }
  click(btn){
    const app=this.app,p=this.profile,d=this.draft,data=btn.dataset
    if('mode' in data){
      d.mode=+data.mode
      if(d.mode===MODE.campaign)d.level=campaignMax(p)
      if(d.mode===MODE.orbit)d.level=46
      d.cast=campaign[d.level].cast.slice()
      return this.render('setup')
    }
    if('chapter'in data){this.chapter=+data.chapter;return this.render()}
    if('category'in data){this.category=data.category;return this.render()}
    if('help'in data){this.help=data.help;return this.render()}
    if('level'in data){this.dismiss();return app.playStage(+data.level)}
    if('item'in data){d[this.category]=+data.item;return this.render('loadout',true)}
    switch(data.cmd){
      case 'resetpoints':d.course=[];this.drawPoints();break
      case 'undo':d.course.pop();this.drawPoints();break
      case 'begin':this.dismiss();app.begin();break
      case 'train':this.dismiss();app.play({mode:MODE.lesson});break
      case 'publish':return app.scores.post(this)
      case 'launch':case 'wear':{
        for(const [name,list] of Object.entries(collections)){
          if(allowed(p,list[d[name]]))p.prefs[name]=d[name]
        }
        p.prefs.players=d.players
        p.prefs.noAlcohol=d.noAlcohol
        p.names=Array.from({length:8},(_,i)=>cleanName(d.names[i]))
        app.save()
        this.dismiss()
        if(data.cmd==='wear'){
          app.refresh()
          toast('Your next pour is ready.')
        }else{
          const {mode,level,mask,players,cast,course,intensity}=d
          app.play({mode,level,mask,players,cast,course,intensity})
        }
        break
      }
      case 'preferences':{
        const form=$('#preferences')
        for(const el of form.elements){
          if(!el.name)continue
          p.prefs[el.name]=el.type==='checkbox'?el.checked:el.name==='standing'?!!+el.value:+el.value
        }
        if(p.prefs.noAlcohol&&drinks[p.prefs.drink].alcohol)p.prefs.drink=1
        app.save();this.dismiss();app.refresh()
        if(app.player.active)app.play(app.player.options)
        else toast('Settings saved.')
        break
      }
      case 'close':this.dismiss();break
      case 'modes':case 'records':case 'loadout':this.render(data.cmd);break
    }
  }
}
