import { chromium } from 'playwright'
import { preview } from 'vite'
import { createHash } from 'node:crypto'
import { readFile, readdir, appendFile, mkdir, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
const execute = promisify(execFile)
const start = Date.now()
const id = new Date(start).toISOString().replace(/[:.]/g, '-')
const dir = 'out/endurance-' + id
await mkdir(dir, { recursive: true })
const target = 7200
const stamp = () => new Date().toISOString()
const files = await readdir('dist/assets')
const script = files.find((f) => f.endsWith('.js'))
const digest = async () =>
  createHash('sha256')
    .update(await readFile('dist/assets/' + script))
    .digest('hex')
const hash = await digest()
const server = await preview({ preview: { host: '127.0.0.1', port: 43170, open: false } })
const base = server.resolvedUrls.local[0]
const errors = [],
  events = [],
  seen = new Set(),
  receipts = []
let b,
  activeSec = 0
const log = async (type, values = {}) => {
  const item = { type, utc: stamp(), ...values }
  await appendFile(dir + '/events.jsonl', JSON.stringify(item) + '\n')
  if (type !== 'pulse')
    console.log(type, item.utc, values.match || '', Math.round(activeSec), values.error || '')
}
const mib = (n) => Math.round(n / 10485.76) / 100
try {
  b = await chromium.launch({ channel: 'chrome' })
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  const c = await p.context().newCDPSession(p)
  const browser = await b.newBrowserCDPSession()
  const mem = async () => {
    const { usedSize, totalSize, embedderHeapUsedSize, backingStorageSize } =
      await c.send('Runtime.getHeapUsage')
    return {
      used: mib(usedSize),
      total: mib(totalSize),
      embedder: mib(embedderHeapUsedSize),
      backing: mib(backingStorageSize),
    }
  }
  async function processes() {
    try {
      const { processInfo } = await browser.send('SystemInfo.getProcessInfo')
      const ids = processInfo.map((x) => x.id).filter(Number.isSafeInteger)
      const { stdout } = await execute(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Get-Process -Id ' +
            ids.join(',') +
            ' -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet64,PrivateMemorySize64 | ConvertTo-Json -Compress',
        ],
        { windowsHide: true, timeout: 30000 },
      )
      return [JSON.parse(stdout)]
        .flat()
        .map((x) => ({
          type: processInfo.find((o) => o.id === x.Id)?.type,
          working: mib(x.WorkingSet64),
          private: mib(x.PrivateMemorySize64),
        }))
    } catch (e) {
      return { unavailable: e.message.slice(0, 190) }
    }
  }
  console.log(dir)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('crash', () => errors.push('page crash'))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type()) && events.length < 50) events.push(m.text().slice(0, 230))
  })
  p.setDefaultTimeout(300000)
  await p.addInitScript(() => {
    localStorage.setItem('last.settings', JSON.stringify({ quality: 1, pa: false }))
    let last,
      groups,
      gaps,
      lost = 0,
      prev
    window.startSample = () => {
      groups = {}
      last = undefined
      gaps = []
      prev = null
    }
    window.endSample = () => {
      const out = { groups, gaps, lost }
      groups = null
      return out
    }
    window.addEventListener('webglcontextlost', () => lost++, true)
    function frame(t) {
      if (groups) {
        const hud = document.getElementById('hud')
        const mode = document.getElementById('world').dataset.cameraMode
        const which = mode === 'SPECTATOR' ? 'watch' : hud.dataset.phase === 'ACTIVE_ZONE' ? 'play' : 'break'
        const tag = document.querySelector('main [data-a=pause]') || document.hidden ? 'paused' : which
        if (last !== undefined) {
          const dt = t - last
          if (dt >= 1000 || tag === 'paused' || prev === 'paused') {
            if (dt >= 1000) gaps.push({ dt, at: new Date().toISOString() })
          } else if (dt > 0) {
            const a = (groups[tag] ??= { n: 0, ms: 0, worst: 0, over50: 0, over100: 0, hist: {} })
            a.n++
            a.ms += dt
            a.worst = Math.max(a.worst, dt)
            if (dt > 50) a.over50++
            if (dt > 100) a.over100++
            const k = Math.round(dt * 10)
            a.hist[k] = (a.hist[k] || 0) + 1
          }
        }
        last = t
        prev = tag
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await p.goto(base)
  await p.waitForSelector('[data-a=quick]')
  await p.keyboard.press('F3')
  const device = await p.evaluate(() => {
    const canvas = document.querySelector('#world'),
      gl = canvas.getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      buffer: [canvas.width, canvas.height],
      renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      script: document.querySelector('script[type=module]').src,
    }
  })
  assert.ok(device.script.endsWith(script))
  await log('start', {
    dir,
    hash,
    chrome: b.version(),
    device,
    target,
    quality: 'Medium',
    processes: await processes(),
  })
  const rows = []
  let xp = 0,
    credits = 0
  for (let match = 1; activeSec < target; match++) {
    const began = stamp()
    await p.click(match === 1 ? '[data-a=quick]' : '[data-a=again]')
    await p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 100 })
    await p.evaluate(() => window.startSample())
    const seed = await p.getAttribute('#hud', 'data-seed')
    assert.match(await p.innerText('#counter'), /8 \/ 8 ALIVE/)
    assert.match(await p.innerText('#who'), /100 HP/)
    assert.equal(await p.locator('#spectate').isVisible(), false)
    await wait(3100)
    await p.keyboard.down('w')
    await p.keyboard.down('j')
    await wait(1450)
    await p.keyboard.up('w')
    const key = match % 2 ? 'a' : 'd'
    await p.keyboard.down(key)
    await wait(520)
    await p.keyboard.up(key)
    await p.keyboard.press('Space')
    await wait(6500)
    await p.keyboard.up('j')
    const render = await p.innerText('#stats')
    let lastState,
      stale = 0,
      pauses = 0
    while (true) {
      const status = await p.evaluate(() => {
        const h = document.querySelector('#hud')
        return {
          done: !!document.querySelector('[data-a=again]'),
          paused: !!document.querySelector('main [data-a=pause]'),
          phase: h.dataset.phase,
          remaining: h.dataset.remaining,
          mode: document.querySelector('#world').dataset.cameraMode,
          stats: document.querySelector('#stats').textContent,
        }
      })
      if (status.done) break
      if (status.paused) {
        await p.click('main [data-a=pause]')
        pauses++
      }
      const state = status.phase + status.remaining
      stale = state === lastState ? stale + 1 : 0
      lastState = state
      if (stale >= 6) throw Error('clock stalled ' + state)
      await log('pulse', { match, seed, status, heap: await mem() })
      await p.waitForSelector('[data-a=again]', { timeout: 15000 }).catch((e) => {
        if (e.name !== 'TimeoutError') throw e
      })
    }
    const { groups, gaps, lost } = await p.evaluate(() => window.endSample())
    const seconds = Object.values(groups).reduce((s, g) => s + g.ms, 0) / 1000
    activeSec += seconds
    assert.equal(lost, 0)
    assert.equal(
      await p.evaluate(() => document.querySelector('#world').getContext('webgl2').isContextLost()),
      false,
    )
    assert.equal(await p.locator('main .row').count(), 8)
    const save = await p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')))
    assert.equal(save.matches, match)
    assert.ok(save.last && !seen.has(save.last))
    seen.add(save.last)
    receipts.push(save.last)
    assert.deepEqual(save.receipts, receipts.slice(-32))
    assert.ok(save.xp > xp && save.credits > credits)
    xp = save.xp
    credits = save.credits
    const before = await mem()
    await c.send('HeapProfiler.collectGarbage')
    const after = await mem()
    const dom = await c.send('Memory.getDOMCounters')
    const proc = await processes()
    const row = {
      match,
      began,
      seed,
      seconds,
      activeSec,
      gaps,
      groups,
      lost,
      pauses,
      render,
      xp,
      credits,
      before,
      after,
      dom,
      proc,
    }
    rows.push(row)
    await log('match', row)
    await writeFile(
      dir + '/state.json',
      JSON.stringify({ match, activeSec, at: stamp(), after, dom, errors, events }),
    )
    assert.deepEqual(errors, [])
  }
  assert.equal(await digest(), hash)
  await log('complete', {
    activeSec,
    matches: rows.length,
    secondsWall: (Date.now() - start) / 1000,
    errors,
    events,
    hash,
  })
} catch (e) {
  await log('failure', { error: String(e.stack), errors, events, activeSec })
  process.exitCode = 1
} finally {
  await b?.close()
  await server.close()
}
