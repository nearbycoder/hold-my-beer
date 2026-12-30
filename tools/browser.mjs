// Integration tests and the release capture suite share a temporary origin.
// No login state or personal browser profile is used.
import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {serve} from './serve.mjs'
export async function fixture(width=1280,height=720,flags=[]){
  const exe=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--disable-background-timer-throttling',...(process.env.SOFTWARE_GPU?['--use-angle=swiftshader']:[]),...flags]})
  const server=await serve()
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // The website's counter is not part of the game, and may be out of reach or offline.
  const counter='https://app.bloodhog.com/'
  page.on('console',m=>{
    if(m.text().includes(counter)||m.location().url.startsWith(counter))return
    if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text())
  })
  return {browser,page,errors,url:server.url,async close(){server.close();await browser.close()}}
}

export async function studio(width=1280,height=720) {
  const rig=await fixture(width,height)
  const {page,url}=rig
  try {
    await page.goto(url+'/__test__')
    await page.evaluate(async()=>{
      const {Simulation,loadGame,lookAt,writeView}=await import('/site/sim.js')
      const {createGLRenderer}=await import('/host/gl/renderer.js')
      const {K,S}=await import('/site/protocol.js')
      const canvas=document.createElement('canvas')
      canvas.width=innerWidth;canvas.height=innerHeight
      document.body.append(canvas)
      const renderer=await createGLRenderer(canvas,{antialias:true})
      if(!renderer)throw new Error('No WebGL 2 context')
      const module=await loadGame()
      const aspect=innerWidth/innerHeight
      let sim
      window.setScene=(opts,live=false)=>{
        sim?.dispose()
        renderer.reset()
        sim=new Simulation(module,opts)
        if(live)sim.start(true)
        window.studioSim=sim
      }
      window.paint=async({ticks=1,view=null,pad=[],align=0,settle=false}={})=>{
        sim.pad.set(pad)
        for(let i=0;i<ticks;i++){
          if(align)sim.pad[0]=sim.state[S.streak]<.42?K.guard:0
          sim.step(1/90,aspect)
        }
        const render=()=>{
          if(view)lookAt(sim.x.input,aspect,...view)
          sim.sync(renderer)
          renderer.drawFlat(sim.x)
        }
        render()
        if(settle){
          await Promise.all([renderer.ready(),renderer.textures.loadFont()])
          for(let i=0;i<5;i++){
            await new Promise(requestAnimationFrame)
            sim.step(0,aspect)
            render()
          }
        }
        return {stats:{...renderer.stats},time:sim.state[S.time],remaining:sim.state[S.percent],phase:sim.state[S.phase],error:renderer.gl.getError()}
      }
    })
    return rig
  }catch(e){await rig.close();throw e}
}

