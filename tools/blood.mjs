import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const root = fileURLToPath(new URL('..', import.meta.url))
export function blood(...args) {
  const cmd = ['bash','tools/blood.sh',...args]
  if (process.platform === 'win32') cmd.unshift('wsl.exe','--exec')
  const result = spawnSync(cmd[0],cmd.slice(1),{cwd:root,stdio:'inherit',windowsHide:true})
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status || 1)
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) blood(...process.argv.slice(2))

