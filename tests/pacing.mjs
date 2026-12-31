// Fast-forward only the approach to the first siren using a scripted WASD route.
// Run the countdown itself in real time using the game's unmodified fixed step.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { create, step } from '../src/sim.js'
await mkdir('out', { recursive: true })
const game = create(14, 1, 0),
  route = []
while (game.t < 2640) {
  const p = game.p[0],
    z = game.rule.zones[0]
  const x = Math.abs(z.x - p.x) > 1 ? Math.sign(z.x - p.x) : 0
  const v = Math.abs(z.z - p.z) > 1 ? Math.sign(z.z - p.z) : 0
  route.push([x, v])
  for (let i = 0; i < 15; i++) step(game, [{ x, z: v }])
}
const size = { width: 1152, height: 720 }
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: size, recordVideo: { dir: 'out', size } })
const video = p.video(),
  errors = []
p.on('pageerror', (e) => errors.push(e.message))
const shot = (tag) => p.screenshot({ path: 'out/pace-' + tag + '.jpg', quality: 94 })
const click = (a) => p.click('[data-a=' + a + ']')
const state = () =>
  p.evaluate(() => {
    const d = document.querySelector('#hud').dataset
    return [
      d.phase,
      +d.remaining,
      document.querySelector('#title').textContent,
      document.querySelector('#brief').textContent,
      document.querySelector('#who').textContent,
      document.querySelector('#world').dataset.orbit,
    ]
  })
try {
  await p.addInitScript(() => {
    const realFrame = window.requestAnimationFrame.bind(window)
    let pending = [],
      now = 0
    const realNow = performance.now.bind(performance)
    window.requestAnimationFrame = (f) => pending.push(f)
    Object.defineProperty(performance, 'now', { value: () => now })
    function frame(ms) {
      now += ms
      pending.splice(0).forEach((f) => f(now))
    }
    window.approach = (route) => {
      let held = new Set()
      for (const [x, z] of [...route, [0, 0]]) {
        const next = new Set(
          [x === 1 ? 'KeyD' : x === -1 ? 'KeyA' : '', z === 1 ? 'KeyS' : z === -1 ? 'KeyW' : ''].filter(
            Boolean,
          ),
        )
        for (const code of held)
          if (!next.has(code)) window.dispatchEvent(new KeyboardEvent('keyup', { code }))
        for (const code of next)
          if (!held.has(code)) window.dispatchEvent(new KeyboardEvent('keydown', { code }))
        held = next
        frame(250)
      }
    }
    window.playFor = (ms) =>
      new Promise((resolve) => {
        let last = realNow()
        function tick() {
          const t = realNow(),
            dt = Math.min(ms, 200, t - last)
          if (dt > 0) {
            frame(dt)
            ms -= dt
          }
          last = t
          if (ms > 0) realFrame(tick)
          else resolve()
        }
        realFrame(tick)
      })
  })
  const run = (ms) => p.evaluate((ms) => window.playFor(ms), ms)
  await p.goto('http://127.0.0.1:4173/?seed=14')
  await click('character')
  await p.fill('#survivor', 'River')
  await click('saveLook')
  await click('solo')
  await p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 50 })
  await p.evaluate((route) => window.approach(route), route)
  console.log('approach', await state())
  await run(1800)
  const a = await state()
  console.log('siren', a)
  assert.equal(a[0], 'RECOVERY')
  assert.match(a[2], /NEXT ROUND IN 7/)
  assert.match(a[3], /Bolt/)
  await p.keyboard.down('d')
  await p.keyboard.down('j')
  await p.keyboard.press('k')
  await p.keyboard.press('e')
  await run(500)
  await p.keyboard.up('d')
  await p.keyboard.up('j')
  await shot('recovery')
  await run(1100)
  const pre = await state()
  assert.ok(a[4].startsWith('River') && !a[4].includes('  0 HP'))
  assert.equal(pre[4].split('·')[0], a[4].split('·')[0])
  assert.notEqual(pre[5].split(',')[4], a[5].split(',')[4])
  await p.keyboard.press('Escape')
  await p.waitForSelector('main [data-a=pause]')
  await p.mouse.move(780, 255)
  await run(750)
  assert.deepEqual(await state(), pre)
  await p.click('main [data-a=pause]')
  await run(200)
  const post = await state()
  console.log('resume', pre[1], post[1])
  assert.ok(Math.abs(pre[1] - post[1] - 12) <= 1)
  assert.deepEqual(pre[5].split(',').slice(0, 2), post[5].split(',').slice(0, 2))
  await p.mouse.move(540, 350)
  await run(100)
  await Promise.all([p.mouse.move(255, 300, { steps: 24 }), run(1100)])
  await run(4000)
  const warn = await state()
  console.log('warning', warn)
  assert.equal(warn[0], 'WARNING')
  assert.match(warn[2], /FIGHT IN 3/)
  await run(420)
  await shot('warning')
  const warningBefore = await state()
  await p.keyboard.press('Escape')
  await p.waitForSelector('main [data-a=pause]')
  await run(800)
  assert.deepEqual(await state(), warningBefore)
  await p.click('main [data-a=pause]')
  await run(200)
  const warningAfter = await state()
  assert.ok(Math.abs(warningBefore[1] - warningAfter[1] - 12) <= 1)
  console.log('warning resume', warningBefore[1], warningAfter[1])
  await run(2380)
  const active = await state()
  console.log('active', active)
  assert.equal(active[0], 'ACTIVE_ZONE')
  assert.equal(active[2], 'The Crush')
  assert.ok(active[1] >= 22 * 60 - 10)
  await p.keyboard.down('w')
  await run(395)
  await p.keyboard.up('w')
  await p.keyboard.down('j')
  await run(1150)
  await p.keyboard.up('j')
  await shot('active')
  assert.deepEqual(errors, [])
} finally {
  await p.close()
  await video.saveAs('out/Round-transition.webm')
  await video.delete()
  await b.close()
}
