import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { profile } from '../src/progress.js'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1152, height: 720 } })
const issues = []
p.on('pageerror', (e) => issues.push(e.message))
try {
  await p.addInitScript(
    (save) => {
      localStorage.setItem(
        'last.settings',
        JSON.stringify({
          cameraVersion: 3,
          sensitivity: 100,
          verticalSensitivity: 22,
          autoAlign: true,
          captureMouse: false,
          quality: 0,
          pa: false,
          distance: 4.45,
          volume: 23,
        }),
      )
      localStorage.setItem('last.survivor', JSON.stringify(save))
      let now = 0,
        q = []
      Object.defineProperty(performance, 'now', { value: () => now })
      window.requestAnimationFrame = (f) => q.push(f)
      window.renderOnce = (ms) => {
        now += ms
        q.splice(0).forEach((f) => f(now))
        return document.querySelector('#world').dataset.orbit.split(',').map(Number)
      }
    },
    profile({ name: 'Orbit', xp: 3500, owned: ['club'], look: { weapon: 'club' } }),
  )
  await p.goto('http://127.0.0.1:4173/?seed=14')
  const click = (a) => p.click('[data-a=' + a + ']')
  const waitLock = () => p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 75 })
  const frame = (ms = 100) => p.evaluate((ms) => window.renderOnce(ms), ms)
  const sweep = async (label, turns, fps, n) => {
    const report = await p.evaluate(
      ([turns, fps, n]) => {
        const el = document.querySelector('#world')
        const start = +el.dataset.orbit.split(',')[0]
        const total = Math.round((turns * 2 * Math.PI) / 0.0015)
        let maxError = 0,
          maxRadius = 0,
          combat = 0,
          offset = 0,
          yaw
        for (let i = 1; i <= n; i++) {
          const pixels = Math.round((total * i) / n)
          const dest = i % 3 ? el : document.querySelector('#hud')
          dest.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: pixels - offset }))
          offset = pixels
          const pose = window.renderOnce(1000 / fps)
          yaw = pose[0]
          maxRadius = Math.max(maxRadius, pose[3])
          maxError = Math.max(maxError, Math.abs(yaw - start + pixels * 0.0015))
          if (el.dataset.cameraMode === 'COMBAT') combat++
        }
        return { start, yaw, maxError, maxRadius, combat }
      },
      [turns, fps, n],
    )
    console.log(label, turns, fps, JSON.stringify(report))
    assert.ok(report.maxError < 0.00002)
    assert.ok(report.maxRadius <= 18.851)
    return report
  }
  const saved = await p.evaluate(() => [
    JSON.parse(localStorage.getItem('last.settings')),
    JSON.parse(localStorage.getItem('last.survivor')).look.weapon,
  ])
  assert.equal(saved[1], 'club')
  assert.equal(saved[0].cameraVersion, 4)
  assert.equal(saved[0].volume, 23)
  assert.equal(saved[0].distance, 4.2)
  for (const key of ['captureMouse', 'autoAlign', 'verticalSensitivity']) assert.ok(!(key in saved[0]))
  await click('solo')
  await waitLock()
  await frame(200)
  for (const fps of [30, 60, 120]) {
    const cw = await sweep('stationary', 5, fps, 84)
    const idle = await frame()
    assert.equal(idle[0], cw.yaw)
    await sweep('reverse', -5, fps, 84)
    await p.keyboard.press('Escape')
    await click('solo')
    await waitLock()
    await frame(200)
  }
  for (let i = 0; i < 12; i++) await frame(250)
  await p.keyboard.down('s')
  for (let i = 0; i < 8; i++) await frame()
  await p.keyboard.up('s')
  const rim = await frame()
  assert.ok(Math.hypot(rim[4], rim[5]) > 12)
  await sweep('fence', 1, 120, 48)
  await p.keyboard.down('a')
  await sweep('strafe', -1, 60, 36)
  await p.keyboard.up('a')
  await p.keyboard.down('w')
  await sweep('run', 1, 60, 36)
  await p.keyboard.up('w')
  await p.keyboard.down('j')
  const weapon = await sweep('club', -1, 60, 45)
  assert.ok(weapon.combat > 0)
  await p.keyboard.up('j')
  await p.keyboard.press('k')
  await sweep('grab input', 1, 60, 36)
  await p.keyboard.press('Escape')
  await p.waitForSelector('[data-a=pause]')
  await click('settings')
  await p.check('#invert')
  await p.fill('#sensitivity', '125')
  await p.selectOption('#distance', '5.8')
  await click('back')
  await click('pause')
  await waitLock()
  const start = await frame(200)
  const final = await p.evaluate(() => {
    document
      .querySelector('#hud')
      .dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: 100, movementY: 100 }))
    return window.renderOnce(16)
  })
  assert.ok(Math.abs(final[0] - start[0] + 0.1875) < 0.00002)
  assert.ok(Math.abs(final[1] - start[1] + 0.15) < 0.00002)
  assert.deepEqual(issues, [])
  console.log('PASS migration, native lock, continuous yaw, combat, rim, HUD, inverted sensitivity')
} finally {
  await b.close()
}
