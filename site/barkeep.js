import {barLines} from './catalog.js'
import {events} from './campaign.js'
import {PHASE,S} from './protocol.js'

// Decide what was said even with a muted speaker, a missing clip, or no Web Audio.
// Only the opening greeting can wait for audio, while its caption is current.
export class Barkeep {
  constructor(){this.nextSave=2;this.freeAt=0;this.reset()}
  reset(){
    this.phase=PHASE.ready
    this.saves=this.line=0
    this.greetAt=Infinity
    this.praised=false
  }
  follow(s,room,now){
    const phase=s[S.phase],previous=this.phase,fresh=this.round!==s[S.round]
    const saved=s[S.saves]>this.saves
    this.phase=phase;this.saves=s[S.saves];this.round=s[S.round]
    if(room||phase===PHASE.ready||phase===PHASE.paused||phase===PHASE.cinema){
      this.greetAt=Infinity
      return this.line=0
    }
    if(phase===PHASE.count&&(fresh||previous!==phase&&previous!==PHASE.paused)){
      this.line=0;this.praised=false
      if(!this.greeted)this.greetAt=now+.22
    }
    if(now>=this.until)this.line=0
    if(phase===PHASE.count&&now>=this.greetAt){
      this.greetAt=Infinity;this.greeted=true
      return this.say(1,now)
    }
    if(phase===PHASE.result&&previous===PHASE.live){
      this.line=0
      if(s[S.success]&&now>=this.freeAt)return this.say(s[S.lost]===0?5:4,now)
    }
    // A real recovery from the rim, once per round. Leave space for urgent orders.
    if(phase===PHASE.live&&saved&&!this.praised&&now>=this.freeAt&&s[S.timer]>3&&
        !s[S.reason]&&!events[s[S.warning]]&&!s[S.pole]&&!s[S.catchTime]&&!s[S.freeze]&&
        !s[S.heat]&&!s[S.gasp]&&s[S.streak]>.8){
      this.praised=true
      const line=this.nextSave
      this.nextSave=line===2?3:2
      return this.say(line,now)
    }
    return this.line
  }
  say(line,now){
    this.until=now+barLines[line-1].duration
    this.freeAt=this.until+1.2
    return this.line=line
  }
}
