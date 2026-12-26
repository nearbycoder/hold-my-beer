// Generated into dist/sw.js by tools/build.mjs. Everything needed to play is
// cached. Video is left to the network, and level stills are kept once seen.
const BUILD='7e0b7a333c611cd2',CORE='hmb-core-'+BUILD,EXTRA='hmb-extra'
const FILES=[".nojekyll","404.html","LICENSE","NOTICE","app.webmanifest","assets/art/burst.svg","assets/art/cover.jpg","assets/art/grain.svg","assets/art/icon192.png","assets/art/icon512.png","assets/art/mark.svg","assets/art/mascot.svg","assets/art/poster.jpg","assets/art/wordmark.svg","assets/audio/bar-howd-you.mp3","assets/audio/bar-mop.mp3","assets/audio/bar-survived.mp3","assets/audio/bar-welcome.mp3","assets/audio/bar-what-a-save.mp3","assets/audio/cake-pass.mp3","assets/audio/clink.mp3","assets/audio/fizz.mp3","assets/audio/glug.mp3","assets/audio/loose-tap-swing.mp3","assets/audio/pour.mp3","assets/audio/shatter.mp3","assets/audio/spare.mp3","assets/audio/spill.mp3","assets/audio/splat.mp3","assets/audio/thump.mp3","assets/audio/toast.mp3","assets/font/README.md","assets/font/anton.woff2","assets/font/anybody-800.woff2","assets/font/atlas.png","assets/font/barlow-condensed.woff2","assets/font/dm-sans.woff2","assets/icon.svg","host/LICENSE","host/abi.js","host/core.js","host/flat/controls.js","host/gl/drinks.js","host/gl/gore.js","host/gl/meshes.js","host/gl/programs.js","host/gl/renderer.js","host/gl/shaders.js","host/gl/surfaces.js","host/gl/targets.js","host/gl/textures.js","host/gl/timer.js","host/noise.js","host/overlay.js","host/room.js","host/xr/adapt.js","host/xr/depth.js","host/xr/input.js","host/xr/profiles.js","host/xr/session.js","index.html","site/app.js","site/barkeep.js","site/board.js","site/campaign.js","site/catalog.js","site/foley.js","site/forms.js","site/guide.js","site/hud.js","site/icons.js","site/input.js","site/main.js","site/music.js","site/network.js","site/player.css","site/player.js","site/preview.js","site/progress.js","site/protocol.js","site/recorder.js","site/renderer.js","site/report.js","site/sheets.js","site/sim.js","site/sound.js","site/style.css","site/tap.wasm","site/ui.js","site/xr.js"]
self.addEventListener('install',event=>event.waitUntil(
  caches.open(CORE).then(cache=>cache.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('hmb-core-')&&name!==CORE)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const {request}=event,url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(registration.scope))return
  if(request.headers.has('range')||/\.(mp4|webm)$/.test(url.pathname))return
  if(request.mode==='navigate'){
    // Fresh pages first, so a new release reaches players the next time they are online.
    event.respondWith(fetch(request).catch(async()=>await caches.match(new URL('index.html',registration.scope).href)||Response.error()))
    return
  }
  event.respondWith((async()=>{
    const core=await caches.open(CORE),hit=await core.match(request,{ignoreSearch:true})
    if(hit)return hit
    const extra=await caches.open(EXTRA),old=await extra.match(request)
    const live=fetch(request).then(response=>{
      if(response.ok&&url.pathname.includes('/assets/'))event.waitUntil(extra.put(request,response.clone()))
      return response
    })
    if(old){event.waitUntil(live.catch(()=>{}));return old}
    // A postcard that was never seen online gets the poster instead.
    if(url.pathname.includes('/assets/stills/'))return live.catch(async()=>await core.match(new URL('assets/art/poster.jpg',registration.scope).href)||Response.error())
    return live
  })())
})
