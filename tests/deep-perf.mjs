import { chromium } from 'playwright'
import { performance } from 'node:perf_hooks'
import { create, bot, step } from '../src/sim.js'
import { combat } from '../src/combat.js'
import assert from 'node:assert/strict'
const game = create(18, 0, 2)
game.t = 25
function measure(label, fn) {
  for (let i = 0; i < 1200; i++) fn()
  const samples = []
  for (let j = 0; j < 20; j++) {
    let begin = performance.now()
    for (let n = 0; n < 1000; n++) fn()
    samples.push(performance.now() - begin)
  }
  samples.sort((a, b) => a - b)
  console.log(label, 'median microseconds per iteration', +samples[10].toFixed(3))
}
measure('decision batch (eight)', () => {
  for (const p of game.p) bot(game, p)
})
measure('stationary physics (eight)', () => combat(game, []))
let current = create(18, 0, 2)
measure('live tick including AI', () => {
  step(current)
  if (current.winner >= 0) current = create(current.seed + 1, 0, 2)
})
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  console.log('browser', b.version())
  const t = Date.now()
  await p.goto('http://127.0.0.1:4173/?seed=7')
  await p.waitForSelector('[data-a=quick]')
  console.log(
    'menu ms',
    Date.now() - t,
    'resource sizes',
    await p.evaluate(() =>
      performance.getEntriesByType('resource').map((r) => [new URL(r.name).pathname, r.encodedBodySize]),
    ),
  )
  const click = (a) => p.click('[data-a=' + a + ']')
  await p.keyboard.press('F3')
  for (const quality of [0, 1, 2]) {
    await click('settings')
    await p.selectOption('#quality', { index: quality })
    await p.uncheck('#pa')
    await click('back')
    await p.click('.launch .primary')
    await p.waitForFunction(() => !!document.pointerLockElement)
    await p.waitForTimeout(2970)
    await p.keyboard.down('w')
    await p.waitForTimeout(890)
    await p.keyboard.up('w')
    await p.keyboard.down('j')
    const metrics = await p.evaluate(async () => {
      const frames = []
      const raw = () => new Promise((f) => requestAnimationFrame(f))
      let first = await raw(),
        last = first
      while (last - first < 3500) {
        const now = await raw()
        frames.push(now - last)
        last = now
      }
      const a = frames.sort((a, b) => a - b)
      const w = document.getElementById('world')
      return {
        fps: +((a.length * 1000) / (last - first)).toFixed(2),
        medianMs: +a[Math.floor(a.length * 0.5)].toFixed(2),
        p95Ms: +a[Math.floor(a.length * 0.95)].toFixed(2),
        backbuffer: [w.width, w.height],
        stats: document.getElementById('stats').innerText,
      }
    })
    console.log(quality, JSON.stringify(metrics))
    await p.keyboard.up('j')
    await p.keyboard.press('Escape')
    await click('home')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
