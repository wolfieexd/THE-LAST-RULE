import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
const size = { width: 1280, height: 720 }
const p = await b.newPage({ viewport: size, recordVideo: { dir: 'out', size } }),
  errors = []
p.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => p.waitForTimeout(ms)
const click = (a) => p.click('[data-a="' + a + '"]')
const frame = () => p.evaluate(() => document.querySelector('#world').dataset.orbit.split(',').map(Number))
const drag = (x, y, time) =>
  p.evaluate(
    ([x, y, time]) =>
      new Promise((done) => {
        const world = document.getElementById('world')
        let dx = 0,
          dy = 0,
          start = performance.now()
        function RAF(now) {
          const t = Math.min(1, Math.max(0, now - start) / time)
          const f = t * t * (3 - 2 * t)
          const a = Math.round(x * f),
            b = Math.round(y * f)
          world.dispatchEvent(
            new MouseEvent('mousemove', { movementX: a - dx, movementY: b - dy, bubbles: true }),
          )
          dx = a
          dy = b
          if (t < 1) requestAnimationFrame(RAF)
          else done()
        }
        requestAnimationFrame(RAF)
      }),
    [x, y, time],
  )
const pause = (ms) => p.keyboard.press('Escape').then(() => wait(ms))
const photo = (tag) => p.screenshot({ path: 'out/camera-live-' + tag + '.jpg', quality: 94 })
try {
  await p.goto('http://127.0.0.1:4173/?seed=18')
  await click('quick')
  await p.waitForFunction(() => !!document.pointerLockElement)
  await wait(510)
  await drag(4189, 0, 3150)
  const orbit = await frame()
  console.log('Chrome full orbit', orbit.slice(0, 3))
  assert.ok(Math.abs(orbit[0] + 6.2835) < 0.01)
  await p.keyboard.down('d')
  await wait(225)
  await p.keyboard.up('d')
  await p.keyboard.down('w')
  await wait(450)
  await photo('boards')
  await drag(360, 80, 780)
  await p.keyboard.up('w')
  await p.keyboard.down('j')
  await drag(-600, 35, 1200)
  await photo('fight')
  await p.keyboard.up('j')
  await p.keyboard.down('a')
  await p.keyboard.press('Space')
  await wait(380)
  await p.keyboard.up('a')
  await drag(420, -80, 1200)
  await p.mouse.wheel(0, 540)
  await wait(900)
  await drag(-180, 0, 680)
  await p.keyboard.press('k')
  await wait(1180)
  await pause(450)
  await click('settings')
  await p.fill('#sensitivity', '85')
  await wait(640)
  await click('back')
  await click('pause')
  await wait(450)
  await drag(220, 22, 870)
  await photo('resume')
  assert.deepEqual(errors, [])
  console.log('Live camera sequence complete')
} finally {
  const video = p.video()
  await p.close()
  await video.saveAs('out/Camera-demo.webm')
  await video.delete()
  await b.close()
}
