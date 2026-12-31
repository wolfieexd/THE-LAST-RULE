import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(12000)
  p.setDefaultNavigationTimeout(45000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:4173/?fullscreen=1')
  const button = p.locator('#fullscreen')
  const check = async (active) => {
    await p.waitForFunction((active) => !!document.fullscreenElement === active, active)
    await p.waitForFunction(
      (active) => document.querySelector('#fullscreen').classList.contains('expanded') === active,
      active,
    )
    assert.equal(await button.getAttribute('aria-label'), active ? 'Exit fullscreen' : 'Enter fullscreen')
  }
  const separate = async (ids) => {
    const boxes = await Promise.all(ids.map((id) => p.locator(id).boundingBox()))
    for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i - 1].x + boxes[i - 1].width < boxes[i].x)
  }
  await p.waitForSelector('.hubTop')
  await separate(['.profile', '#fullscreen'])
  await p.waitForTimeout(450)
  await p.screenshot({ path: 'out/fullscreen-hub.jpg' })
  await button.click()
  await check(true)
  await button.click()
  await check(false)
  await p.click('[data-a=quick]')
  await p.waitForSelector('#hud')
  await p.waitForFunction(() => !!document.pointerLockElement)
  await p.keyboard.press('Alt+Enter')
  await check(true)
  await separate(['#timer', '#pause', '#fullscreen'])
  await p.waitForTimeout(450)
  await p.screenshot({ path: 'out/fullscreen-play.jpg' })
  await p.keyboard.press('Alt+Enter')
  await check(false)
  if (!(await p.locator('main [data-a=pause]').count())) await p.keyboard.press('Escape')
  await p.waitForSelector('main [data-a=pause]')
  await button.click()
  await check(true)
  await p.evaluate(() => document.exitFullscreen())
  await check(false)
  await p.click('main [data-a=pause]')
  await p.waitForFunction(() => !!document.pointerLockElement)
  await p.keyboard.press('Escape')
  await p.click('[data-a=home]')
  await p.click('[data-a=settings]')
  // Exercise HUD controls when an embedded host doesn't offer pointer lock.
  await p.evaluate(() =>
    Object.defineProperty(document.getElementById('world'), 'requestPointerLock', { value: undefined }),
  )
  await p.click('[data-a=back]')
  await p.click('[data-a=solo]')
  await button.click()
  await check(true)
  await button.click()
  await check(false)
  assert.deepEqual(errors, [])
  console.log('PASS hub, HUD, locked shortcut, pause, external exit and resume')
} finally {
  await b.close()
}
