import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1152, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    const lock = HTMLCanvasElement.prototype.requestPointerLock
    window.attempts = 0
    HTMLCanvasElement.prototype.requestPointerLock = function () {
      if (++window.attempts <= 2) return Promise.reject(new DOMException('test denial', 'NotAllowedError'))
      return lock.call(this)
    }
  })
  await p.goto('http://127.0.0.1:4173/?seed=7')
  await p.click('[data-a=quick]')
  await p.waitForFunction(() => window.attempts === 1)
  const active = () => p.evaluate(() => document.pointerLockElement?.id === 'world')
  const yaw = () => p.evaluate(() => Number(document.querySelector('#world').dataset.orbit.split(',')[0]))
  await p.waitForSelector('[data-a=keyboardOnly]')
  await p.screenshot({ path: 'out/lock-denial.jpg', quality: 90 })
  const firstHeading = await yaw()
  await p.click('[data-a=keyboardOnly]')
  await p.mouse.move(260, 320)
  await p.mouse.move(400, 320, { steps: 6 })
  assert.equal(await yaw(), firstHeading)
  await p.mouse.click(400, 320)
  await p.waitForSelector('[data-a=keyboardOnly]')
  assert.equal(await active(), false)
  assert.equal(await p.evaluate(() => window.attempts), 2)
  await p.waitForTimeout(160)
  const before = await yaw()
  await p.click('[data-a=keyboardOnly]')
  await p.mouse.click(400, 320)
  await p.waitForFunction(() => document.pointerLockElement?.id === 'world')
  await p.waitForTimeout(200)
  const first = await yaw()
  assert.equal(first, before)
  await p.mouse.move(650, 320, { steps: 10 })
  await p.waitForTimeout(200)
  const moved = await yaw()
  assert.ok(Math.abs(moved - first) > 0.1)
  console.log('native mouse after two simulated denials', { before, first, moved })
  await p.keyboard.press('Escape')
  await p.waitForSelector('[data-a=pause]')
  assert.equal(await active(), false)
  await p.mouse.move(940, 180)
  await p.click('[data-a=pause]')
  await p.waitForFunction(() => document.pointerLockElement?.id === 'world')
  await p.waitForTimeout(240)
  assert.equal(await yaw(), moved)
  assert.deepEqual(errors, [])
  console.log('PASS retry, mouse, menu, reacquisition')
} finally {
  await browser.close()
}
