import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('out', { recursive: true })
const receipts = []
const rematches = Number(process.env.REMATCHES || 10)
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 960, height: 600 } })
const c = await p.context().newCDPSession(p),
  errors = [],
  runs = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url())
})
p.setDefaultTimeout(45000)
const started = Date.now()
try {
  await p.addInitScript(() => {
    const native = window.requestAnimationFrame.bind(window)
    let q = [],
      now = 0
    window.requestAnimationFrame = (f) => q.push(f)
    Object.defineProperty(performance, 'now', { value: () => now })
    window.tick = (n, ms = 250) => {
      for (let i = 0; i < n; i++) {
        now += ms
        q.splice(0).forEach((f) => f(now))
        if (document.querySelector('[data-a=again]')) break
      }
    }
    window.measure = () =>
      new Promise((resolve) => {
        let first,
          last,
          samples = []
        function frame(at) {
          if (!first) first = at
          if (last) samples.push(at - last)
          last = at
          window.tick(1, 1000 / 120)
          if (samples.length >= 42 || at - first > 1400)
            resolve({
              fps: +((samples.length * 1000) / (at - first)).toFixed(1),
              p95: +samples.sort((a, b) => a - b)[Math.floor(samples.length * 0.95)].toFixed(1),
            })
          else native(frame)
        }
        native(frame)
      })
  })
  await p.goto('http://127.0.0.1:4173/')
  const click = (a) => p.click('[data-a=' + a + ']')
  await click('settings')
  await p.selectOption('#quality', { index: 0 })

  await p.uncheck('#pa')
  await click('back')
  await p.keyboard.press('F3')
  let xp = 0,
    credits = 0
  for (let i = 0; i <= rematches; i++) {
    await click(i ? 'again' : 'quick')
    await p.waitForFunction(() => !!document.pointerLockElement, null, {
      polling: 50,
    })
    await p.evaluate(() => tick(5))
    assert.equal(await p.innerText('#counter'), '8 / 8 ALIVE')
    assert.match(await p.innerText('#who'), /100 HP/)
    assert.equal(await p.locator('#spectate').isVisible(), false)
    const perf = await p.evaluate(() => measure())
    await p.keyboard.down('w')
    await p.keyboard.down('j')
    await p.evaluate(() => tick(12))
    await p.keyboard.up('w')
    await p.keyboard.up('j')
    const seed = await p.getAttribute('#hud', 'data-seed')
    const render = await p.innerText('#stats')
    for (let j = 0; j < 40; j++) {
      if (
        await p.evaluate(() => {
          tick(25)
          return !!document.querySelector('[data-a=again]')
        })
      )
        break
    }
    assert.equal(await p.locator('main .row').count(), 8)
    const save = await p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')))
    assert.equal(save.matches, i + 1)
    assert.ok(save.last && !receipts.includes(save.last))
    receipts.push(save.last)
    assert.deepEqual(save.receipts, receipts.slice(-32))
    assert.ok(save.xp > xp && save.credits > credits)
    xp = save.xp
    credits = save.credits
    const lost = await p.evaluate(() => document.querySelector('#world').getContext('webgl2').isContextLost())
    assert.equal(lost, false)
    await c.send('HeapProfiler.collectGarbage')
    const { usedSize } = await c.send('Runtime.getHeapUsage')
    const { nodes, jsEventListeners } = await c.send('Memory.getDOMCounters')
    const result = {
      i,
      seed,
      xp,
      credits,
      elapsedSeconds: Math.round((Date.now() - started) / 1000),
      heapMB: +(usedSize / 1048576).toFixed(2),
      nodes,
      jsEventListeners,
      render,
      ...perf,
    }
    runs.push(result)
    console.log(i, seed, perf.fps, result.heapMB, nodes, jsEventListeners, render)
    await writeFile(
      rematches === 10
        ? 'out/release-rematches.json'
        : rematches >= 30
          ? 'out/pacing-soak.json'
          : 'out/camera-soak.json',
      JSON.stringify({ runs, errors }, null, 2),
    )
    assert.deepEqual(errors, [])
  }
  assert.equal(new Set(runs.map((r) => r.seed)).size, rematches + 1)
  console.log('PASS Quick Play + ' + rematches + ' rematches', xp, credits)
} finally {
  await b.close()
}
