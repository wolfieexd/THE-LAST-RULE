import { chromium, firefox } from 'playwright'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:4173/?seed=14'
for (const channel of ['chrome', 'msedge', 'firefox']) {
  const browser = channel === 'firefox' ? await firefox.launch() : await chromium.launch({ channel })
  try {
    const p = await browser.newPage({ viewport: { width: 1152, height: 720 } })
    const issues = []
    p.on('pageerror', (e) => issues.push(e.message))
    const click = (a) => p.click('main [data-a=' + a + ']')
    const lock = () =>
      p.waitForFunction(() => document.pointerLockElement === document.querySelector('#world'), null, {
        timeout: 7000,
      })
    const state = () =>
      p.evaluate(() => ({
        locked: !!document.pointerLockElement,
        look: document.querySelector('#world').dataset.look,
        angle: document.querySelector('#world').dataset.orbit?.split(',').slice(0, 2),
        timer: document.querySelector('#timer').textContent,
      }))
    await p.goto(url)
    assert.equal((await state()).locked, false)
    await click('quick')
    await lock()
    await p.waitForTimeout(250)
    const first = await state()
    assert.equal(first.look, 'locked')
    await p.evaluate(() => document.exitPointerLock())
    await p.waitForSelector('main [data-a=pause]')
    assert.equal((await state()).locked, false)
    await p.waitForTimeout(320)
    await click('pause')
    await lock()
    await p.waitForTimeout(200)
    assert.deepEqual((await state()).angle, first.angle)
    console.log(channel, 'PASS Play, browser release, menu, Resume and preserved angles')
    await p.keyboard.press('Escape')
    await p.waitForSelector('main [data-a=pause]')
    await p.evaluate(() => {
      const w = document.querySelector('#world')
      window.calls = 0
      w.requestPointerLock = () =>
        new Promise((resolve, reject) => {
          window.calls++
          window.block = () => reject(new DOMException('Requested test denial', 'NotAllowedError'))
        })
    })
    const frozen = await state()
    await click('pause')
    await p.waitForTimeout(500)
    assert.equal(await p.isVisible('main [data-a=pause]'), true)
    await click('pause')
    assert.equal(await p.evaluate(() => window.calls), 1)
    assert.deepEqual(await state(), frozen)
    await p.evaluate(() => window.block())
    await p.waitForSelector('[data-a=keyboardOnly]')
    await click('keyboardOnly')
    await p.mouse.move(410, 260)
    await p.mouse.move(840, 410)
    assert.deepEqual((await state()).angle, first.angle)
    await p.keyboard.press('Escape')
    await click('home')
    await click('solo')
    await p.waitForTimeout(260)
    const clock = (await state()).timer
    await p.waitForTimeout(1350)
    assert.equal((await state()).timer, clock)
    await p.keyboard.press('Escape')
    await p.waitForSelector('main [data-a=pause]')
    await click('home')
    await p.evaluate(() => window.block())
    await p.waitForTimeout(120)
    assert.equal(await p.isVisible('main [data-a=solo]'), true)
    assert.deepEqual(issues, [])
    console.log(
      channel,
      'PASS pending prompt, repeated Resume, denial, unlocked movement ignored and cancellation',
    )
  } finally {
    await browser.close()
  }
}
