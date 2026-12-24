import {createGLRenderer} from '../host/gl/renderer.js'
import {Simulation,loadGame} from './sim.js'

// A single context serves the interactive tap list and the full game.
export class Display {
  constructor(){
    this.canvas=document.createElement('canvas')
    this.canvas.tabIndex=0
    this.epoch=0
    this.resolution=1
    this.module=null
    this.sim=null
    this.renderer=null
  }
  async init(){
    if(this.renderer&&this.module)return
    this.startup??=Promise.all([loadGame(),createGLRenderer(this.canvas,{antialias:true})]).then(([module,renderer])=>{
      if(!renderer)throw new Error('WebGL 2 is unavailable. Try a recent browser with graphics acceleration enabled.')
      this.module=module;this.renderer=renderer
    }).catch(e=>{this.startup=null;throw e})
    await this.startup
  }
  async mount(element,settings){
    const epoch=++this.epoch
    await this.init()
    if(epoch!==this.epoch)return null
    this.drop()
    this.resolution=settings.cheap?.78:1
    element.append(this.canvas)
    this.canvas.setAttribute('aria-label',settings.preview?'Drag or use arrows to tilt the drink':'Game view. Drag to tilt, press Space to guard and Shift to brace.')
    const sim=this.sim=new Simulation(this.module,settings)
    this.resize()
    sim.step(0,this.aspect)
    sim.sync(this.renderer)
    this.renderer.prepare(sim.x)
    await Promise.all([this.renderer.ready(),this.renderer.textures.loadFont()])
    if(epoch!==this.epoch)return null
    return sim
  }
  resize(){
    const c=this.canvas
    const w=c.clientWidth||640,h=c.clientHeight||480
    const scale=Math.min(2,devicePixelRatio||1,Math.sqrt(2488320/(w*h)))*this.resolution
    const rw=Math.round(w*scale),rh=Math.round(h*scale)
    if(c.width!==rw||c.height!==rh){c.width=rw;c.height=rh}
    this.aspect=w/h
  }
  draw(){
    this.sim.sync(this.renderer)
    this.renderer.drawFlat(this.sim.x)
  }
  // The one picture inside the world: the travel poster in the pub.
  async poster(level){
    const sim=this.sim,job=this.printing=(this.printing||0)+1
    try{
      const response=await fetch(new URL('../assets/stills/'+level+'.webp',import.meta.url))
      if(!response.ok)return
      const image=await createImageBitmap(await response.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none'})
      if(this.sim===sim&&job===this.printing)this.renderer.textures.set(2,image)
    }catch{/* Offline and never seen: the poster stays blank and the name still shows. */}
  }
  drop(){
    if(this.sim){this.sim.dispose();this.sim=null;this.renderer.reset()}
  }
  stop(){this.epoch++;this.drop();this.canvas.remove()}
}
