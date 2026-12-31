import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    const add = window.addEventListener
    window.mouseStreams = []
    window.addEventListener = function (type, ...args) {
      if (type === 'mousemove')
        window.mouseStreams.push([String(args[0]).slice(0, 96), new Error().stack.split('\n').slice(1, 4)])
      return add.call(this, type, ...args)
    }
    window.dx = 0
    window.events = 0
    document.addEventListener(
      'mousemove',
      (e) => {
        if (document.pointerLockElement && e.isTrusted) {
          window.dx += e.movementX
          window.events++
        }
      },
      true,
    )
  })
  await p.goto('http://127.0.0.1:4173/?seed=7')
  const state = () =>
    p.evaluate(() => {
      const w = document.querySelector('#world')
      return {
        lock: document.pointerLockElement === w,
        style: getComputedStyle(w).cursor,
        heading: Number(w.dataset.orbit?.split(',')[0] || 0),
        streams: window.mouseStreams.length,
        dx: window.dx,
        events: window.events,
      }
    })
  const waitLock = () =>
    p.waitForFunction(() => document.pointerLockElement === document.querySelector('#world'))
  assert.equal((await state()).lock, false)
  await p.click('[data-a=quick]')
  await waitLock()
  await p.waitForTimeout(225)
  const start = await state()
  console.log('before', start)
  assert.equal(start.style, 'none')

  await p.mouse.move(490, 300)
  await p.waitForTimeout(100)
  const base = await state()
  for (const sign of [1, -1]) {
    const at = await state()
    await p.mouse.move(490 + (sign > 0 ? 20944 : 0), 300, { steps: 100 })
    await p.waitForTimeout(100)
    const after = await state()
    console.log('trusted movement', sign, after)
    assert.ok(Math.abs(after.dx - at.dx - sign * 20944) < 2)
    assert.ok(Math.abs(after.heading - at.heading + (after.dx - at.dx) * 0.0015) < 0.0001)
    assert.ok(after.lock)
  }
  assert.equal((await state()).heading, base.heading)
  await p.keyboard.press('Escape')
  await p.waitForSelector('main [data-a=pause]')
  const paused = await state()
  assert.equal(paused.lock, false)
  assert.notEqual(paused.style, 'none')
  await p.mouse.move(110, 125)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(160)
  assert.deepEqual(await state(), paused)
  await p.click('main [data-a=pause]')
  await waitLock()
  await p.waitForTimeout(200)
  const end = await state()
  assert.equal(end.heading, paused.heading)
  const who = await p.evaluate(() => window.mouseStreams)
  console.log('Mouse listeners', JSON.stringify(who))
  assert.equal(who.filter(([, trace]) => trace.some((line) => line.includes('/assets/index-'))).length, 1)
  assert.equal(end.style, 'none')
  assert.deepEqual(errors, [])
  console.log('PASS hidden canvas cursor, edge crossing, 5 turns each way, Escape, resume, single listener')
} finally {
  await b.close()
}
