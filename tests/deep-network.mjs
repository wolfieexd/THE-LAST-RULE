import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { resolve } from 'node:path'
const cwd = resolve('out/deep-network')
const port = 45317
const host = spawn(process.execPath, [resolve('server.mjs')], {
  cwd,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', GAME_DATA: resolve(cwd, 'ratings') },
  windowsHide: true,
})
try {
  host.stderr.pipe(process.stderr)
  await once(host.stdout, 'data')
  for (const name of process.argv[2] === 'deep-disconnect' ? ['deep-disconnect'] : ['room', 'ranked']) {
    if (process.argv[2] && name !== process.argv[2]) continue
    const child = spawn(process.execPath, ['tests/' + name + '.mjs'], {
      env: { ...process.env, GAME_URL: 'http://127.0.0.1:' + port + '/' },
      stdio: 'inherit',
      windowsHide: true,
    })
    const [status] = await once(child, 'exit')
    console.log(name, 'exit', status)
    if (status !== 0) process.exitCode = 1
  }
} finally {
  host.kill()
}
