import {createServer} from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {resolve,sep,extname} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../dist',import.meta.url))
const types={'.wasm':'application/wasm','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.html':'text/html; charset=utf-8','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.mp3':'audio/mpeg','.mp4':'video/mp4','.webm':'video/webm'}
export async function serve(port=0,bind='127.0.0.1'){
  const server=createServer(async(req,res)=>{
    try{
      const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
      if(name==='/__test__' && !port) {res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Blood XR render harness</title><link rel="icon" href="/assets/art/mark.svg"><body style="margin:0;overflow:hidden"></body>');return}
      const file=resolve(root,'.'+(name.endsWith('/')?name+'index.html':name))
      if(!file.startsWith(root+sep))throw new Error()
      const info=statSync(file)
      if(!info.isFile())throw new Error()
      const headers={'Content-Type':types[extname(file)]||'text/plain','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Content-Length':info.size}
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
      let start=0,end=info.size-1
      if(range){
        start=Number(range[1])
        end=range[2]?Math.min(end,Number(range[2])):end
        if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return}
        headers['Content-Range']='bytes '+start+'-'+end+'/'+info.size
        headers['Content-Length']=end-start+1
      }
      res.writeHead(range?206:200,headers)
      if(req.method==='HEAD'||info.size===0)res.end()
      else createReadStream(file,{start,end}).pipe(res)
    }catch{res.writeHead(404);res.end('Not found')}
  })
  await new Promise((ready,fail)=>{server.once('error',fail);server.listen(port,bind,ready)})
  return {server,url:'http://'+bind+':'+server.address().port,close:()=>{server.closeAllConnections();server.close()}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const {url}=await serve(Number(process.env.PORT)||4173,process.env.HOST||'127.0.0.1')
  console.log('Open '+url+' in a WebGL2 browser.')
}

