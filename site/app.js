import {Sheets} from './sheets.js'
import {Display} from './renderer.js'
import {Preview} from './preview.js'
import {Sound} from './sound.js'
import {Scores} from './board.js'
import {readProfile,save,campaignMax} from './progress.js'
import {MODE} from './protocol.js'
import {icon} from './icons.js'
import {all,toast} from './ui.js'

export class Screens{
  constructor(){
    this.profile=readProfile()
    this.sound=new Sound(this.profile.prefs)
    this.display=new Display()
    this.sheets=new Sheets(this)
    this.scores=new Scores(this)
    this.preview=new Preview(this)
    this.saveFailed=false
  }
  mute(){
    const prefs=this.profile.prefs
    prefs.silent=!prefs.silent
    this.sound.unlock();this.sound.set();this.sound.play(8)
    this.save()
    this.soundButtons()
  }
  soundButtons(){
    const off=this.profile.prefs.silent
    for(const b of all('[data-sound]')){
      b.innerHTML=icon(off?'mute':'sound')
      b.title=off?'Unmute all sound':'Mute all sound'
      b.setAttribute('aria-label',b.title)
    }
  }
  refresh(reset=true){
    this.sound.set()
    this.soundButtons()
    this.scores.render()
    if(reset){
      this.preview.drink=this.profile.prefs.drink
      this.preview.glass=this.profile.prefs.glass
      this.preview.drawMenu()
      this.preview.sync(true)
    }
  }
  save(){
    if(!save(this.profile)&&!this.saveFailed){this.saveFailed=true;toast('Storage isn’t available. Progress lasts for this visit.')}
  }
  open(name,options){this.sheets.open(name,options)}
  dismiss(){this.sheets.dismiss()}
  play(options){return this.player.open(options)}
  // Someone who has never played gets shown around first.
  begin(){const p=this.profile;return !p.trained&&!p.runs?this.play({mode:MODE.lesson}):this.playDefault()}
  playDefault(){return this.play({mode:MODE.campaign,level:campaignMax(this.profile)})}
  playStage(level){return this.play({mode:level>campaignMax(this.profile)?MODE.sandbox:MODE.campaign,level})}
}
