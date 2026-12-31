import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext()
  const p = await ctx.newPage()
  p.setDefaultTimeout(30000)
  await p.goto('http://127.0.0.1:4173/?seed=14')
  await p.click('[data-a=quick]')
  await p.waitForFunction(() => !!document.pointerLockElement)
  await p.waitForTimeout(350)
  const camera = () => p.evaluate(() => document.querySelector('#world').dataset.orbit.split(',').slice(0, 2))
  const before = await camera()
  const second = await ctx.newPage()
  await second.bringToFront()
  await second.waitForTimeout(750)
  const state = await p.evaluate(() => ({
    hidden: document.hidden,
    focus: document.hasFocus(),
    locked: !!document.pointerLockElement,
    paused: !!document.querySelector('main [data-a=pause]'),
  }))
  console.log('background tab', state)
  await p.bringToFront()
  if (!state.hidden && state.focus && state.locked)
    console.log('This driver keeps both tabs active. No native focus test.')
  else {
    await p.waitForSelector('main [data-a=pause]')
    assert.equal(state.locked, false)
    await p.click('main [data-a=pause]')
    await p.waitForFunction(() => !!document.pointerLockElement)
    await p.waitForTimeout(300)
    assert.deepEqual(await camera(), before)
    console.log('Switch tabs, re-enter and capture passed')
  }
} finally {
  await browser.close()
}
