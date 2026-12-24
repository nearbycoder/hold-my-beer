// Generated into dist/sw.js by tools/build.mjs. Everything needed to play is
// cached. Video is left to the network, and level stills are kept once seen.
const BUILD='__BUILD__',CORE='hmb-core-'+BUILD,EXTRA='hmb-extra'
const FILES=__PRECACHE__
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
