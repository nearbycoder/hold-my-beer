import {cpSync,copyFileSync,existsSync,mkdirSync,readdirSync,readFileSync,rmSync,writeFileSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {blood} from './blood.mjs'

const root=fileURLToPath(new URL('..',import.meta.url))
const out=resolve(root,'dist')
const wasm=join(root,'.build/tap.wasm')
if(!process.argv.includes('--assets-only')||!existsSync(wasm))blood('build')
if(existsSync(out)){
  if(!existsSync(join(out,'build.json')))throw new Error('dist is not a generated game directory')
  rmSync(out,{recursive:true})
}
mkdirSync(join(out,'site'),{recursive:true})
for(const name of ['site','host','assets']){
  cpSync(join(root,name),join(out,name),{recursive:true,filter:path=>
    !/\.test\.mjs$|\.psd$|\.blend$|\.ttf$|\.DS_Store$/.test(path)})
}
for(const name of ['index.html','app.webmanifest','404.html','LICENSE','NOTICE','robots.txt','privacy.html']){
  if(existsSync(join(root,name)))copyFileSync(join(root,name),join(out,name))
}
copyFileSync(join(root,'engine/LICENSE'),join(out,'host/LICENSE'))
copyFileSync(wasm,join(out,'site/tap.wasm'))
writeFileSync(join(out,'.nojekyll'),'')
function files(dir=''){
  return readdirSync(join(out,dir),{withFileTypes:true}).flatMap(ent=>{
    const name=dir?dir+'/'+ent.name:ent.name
    if(ent.isDirectory())return files(name)
    return [name]
  }).sort()
}
const deployed=files()
const hash=createHash('sha256')
for(const item of deployed)hash.update(item).update(readFileSync(join(out,item)))
const version=hash.digest('hex').slice(0,16)
if(existsSync(join(root,'tools/offline.js'))){
  const core=deployed.filter(f=>!/\.(mp4|webm|txt)$|^assets\/stills\//.test(f))
  writeFileSync(join(out,'sw.js'),readFileSync(join(root,'tools/offline.js'),'utf8').replace('__BUILD__',version).replace('__PRECACHE__',JSON.stringify(core)))
}
writeFileSync(join(out,'build.json'),JSON.stringify({name:'Hold My Beer',version,files:deployed.length})+'\n')
console.log('Hold My Beer',version,'·',statSync(wasm).size,'bytes of Blood WebAssembly ·',deployed.length,'files')

