import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1152, height: 720 }, deviceScaleFactor: 1.25 })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(12000)
  await p.addInitScript(() => {
    let now = 0,
      q = []
    Object.defineProperty(performance, 'now', { value: () => now })
    window.requestAnimationFrame = (f) => q.push(f)
    window.drive = ([n, fps, dx, dy]) => {
      const world = document.querySelector('#world')
      const state = () => world.dataset.orbit.split(',').map(Number)
      for (let i = 1; i <= n; i++) {
        const inc = (d) => Math.round((d * i) / n) - Math.round((d * (i - 1)) / n)
        if (dx || dy)
          world.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, movementX: inc(dx), movementY: inc(dy) }),
          )
        now += 1000 / fps
        q.splice(0).forEach((f) => f(now))
      }
      return state()
    }
  })
  const drive = (n = 1, fps = 60, dx = 0, dy = 0) => p.evaluate((v) => window.drive(v), [n, fps, dx, dy])
  const click = (a) => p.click('[data-a="' + a + '"]')
  const lock = () => p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 50 })
  const shot = async (tag) => {
    await p.waitForTimeout(240)
    await p.screenshot({ path: 'out/camera-' + tag + '.jpg', quality: 94, scale: 'css' })
  }
  const reset = async () => {
    await p.keyboard.press('Escape')
    await click('solo')
    await lock()
    return drive(1)
  }
  const mode = () => p.getAttribute('#world', 'data-camera-mode')
  const close = (a, b, eps = 0.0001) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b)
  await p.goto('http://127.0.0.1:4173/?seed=7')
  await click('quick')
  await lock()
  await drive()
  const base = await drive(1, 60, 590, -480)
  close(base[0], 0)
  await drive(12, 4)
  const start = await drive(1, 60, 1)
  close(start[0], -0.0015)
  const turned = await drive(120, 60, 4189)
  close(turned[0], -4190 * 0.0015)
  assert.deepEqual(turned.slice(6, 8), base.slice(6, 8))
  const stop = await drive(12)
  assert.deepEqual(stop.slice(0, 2), turned.slice(0, 2))
  await shot('orbit')
  await drive(3, 120, 750, -180)
  const back = await drive(3, 120, -750, 180)
  close(back[0], stop[0])
  close(back[1], stop[1])
  console.log('360, reversal, capture warp, stationary facing and drift passed')
  await reset()
  await drive(12, 4)
  await p.keyboard.down('w')
  const walk = await drive(19, 60, 180)
  assert.ok(walk[5] < 9 && walk[4] > 0)
  await p.keyboard.down('d')
  const diagonal = await drive(10)
  assert.ok(diagonal[4] > walk[4] && diagonal[5] < walk[5])
  await p.keyboard.up('w')
  const side = await drive(10)
  assert.ok(side[4] > diagonal[4])
  await p.keyboard.up('d')
  await p.keyboard.down('w')
  await p.keyboard.press('Space')
  const preDash = await drive(1, 120, 12)
  const dash = await drive(2, 60, -12)
  close(dash[0] - preDash[0], 0.018)
  assert.ok(dash[15] > 0)
  const circle = await drive(96, 30, -4189)
  close(circle[0] - dash[0], 4189 * 0.0015)
  await p.keyboard.up('w')
  await p.keyboard.down('j')
  await drive(10, 60, 115)
  assert.equal(await mode(), 'COMBAT')
  await shot('strike')
  await p.keyboard.up('j')
  let lift = 0,
    landed = false
  for (let i = 0; i < 45; i++) {
    const before = await p.evaluate(() =>
      Number(document.querySelector('#world').dataset.orbit.split(',')[0]),
    )
    const body = await drive(2, 60, i % 2 ? -8 : 8)
    close(body[0] - before, i % 2 ? 0.012 : -0.012)
    lift = Math.max(lift, body[11])
    if (lift > 0 && body[11] === 0) {
      landed = true
      break
    }
  }
  assert.ok(landed)
  console.log('Shove, airborne tracking and landing passed', lift)
  console.log('run, strafe, diagonal, dodge, circle, rotating attack passed')
  await reset()
  await p.mouse.wheel(0, 3000)
  await p.waitForTimeout(150)
  close((await drive(10, 10))[2], 5.8, 0.01)
  await drive(10, 5)
  await p.keyboard.down('s')
  const rim = await drive(45, 60)
  await p.keyboard.up('s')
  console.log('fence', rim)
  assert.ok(rim[3] <= 18.851 && rim[8] < 6)
  await shot('fence')
  await drive(14, 60, 100, -570)
  await shot('low')
  await drive(18, 60, 0, 1500)
  await drive(12, 60, 0, -550)
  await p.mouse.wheel(0, -3000)
  await p.waitForTimeout(130)
  const near = await drive(10, 10)
  close(near[2], 2.8, 0.01)
  await shot('near')
  await p.keyboard.press('Escape')
  await click('settings')
  await shot('settings')
  await p.fill('#sensitivity', '60')
  assert.equal(
    await p.locator('#verticalSensitivity,#autoAlign,#captureMouse,#shakeStrength,#shoulder,#fov').count(),
    0,
  )
  await p.selectOption('#distance', '4.2')
  await p.uncheck('#shake')
  await click('back')
  await click('pause')
  await lock()
  const resume = await drive(3)
  close(near[0], resume[0])
  close(near[1], resume[1])
  const moved = await drive(10, 60, 100, 100)
  close(moved[0] - resume[0], -0.09)
  close(moved[1] - resume[1], 0.072)
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  await p.waitForSelector('[data-a=pause]')
  await drive()
  assert.equal(await mode(), 'MENU')
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
  await click('pause')
  await lock()
  close((await drive())[0], moved[0])
  const fresh = await reset()
  close(fresh[0], 0)
  close(fresh[1], Math.PI / 10)
  close(fresh[2], 4.2, 0.01)
  await p.reload()
  await click('settings')
  assert.equal(await p.inputValue('#sensitivity'), '60')
  assert.equal(await p.inputValue('#distance'), '4.2')
  assert.equal(await p.isChecked('#shake'), false)
  await click('resetCamera')
  assert.equal(await p.inputValue('#sensitivity'), '100')
  assert.equal(await p.inputValue('#distance'), '4.2')
  assert.equal(await p.isChecked('#shake'), true)
  assert.deepEqual(errors, [])
  console.log('zoom, pause settings, focus events, restart, persistence and reset passed')
} finally {
  await b.close()
}
