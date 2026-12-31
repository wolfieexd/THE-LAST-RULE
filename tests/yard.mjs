import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
let errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 260))
})
const click = (a) => p.click('[data-a=' + a + ']')
const shot = async (name) => {
  await p.waitForTimeout(410)
  await p.screenshot({ path: 'out/mercy-' + name + '.jpg', quality: 97 })
}
try {
  await p.addInitScript(() => {
    let q = [],
      now = 0
    window.requestAnimationFrame = (fn) => q.push(fn)
    Object.defineProperty(performance, 'now', { value: () => now })
    window.advance = (n, ms = 100) => {
      let peak = 0
      for (let i = 0; i < n; i++) {
        now += ms
        q.splice(0).forEach((fn) => fn(now))
        peak = Math.max(peak, +document.querySelector('#world').dataset.droplets)
      }
      return peak
    }
  })
  const frames = (n, ms) => p.evaluate(([n, ms]) => window.advance(n, ms), [n, ms])
  await p.goto('http://127.0.0.1:4173/?seed=5')
  await p.waitForSelector('[data-a=settings]')
  await frames(4)
  await shot('title')
  await click('settings')
  await p.uncheck('#pa')
  await p.fill('#intensity', '75')
  await click('back')
  const runs = []
  for (const enabled of [true, false]) {
    await click('settings')
    if (!enabled) await p.uncheck('#blood')
    await click('back')
    await p.reload()
    await p.waitForSelector('[data-a=settings]')
    await click('settings')
    assert.equal(await p.isChecked('#blood'), enabled)
    assert.equal(await p.inputValue('#intensity'), '75')
    if (enabled) {
      await frames(2)
      await shot('settings')
    }
    await click('back')
    await p.click('.launch .primary')

    await frames(30)
    await p.keyboard.down('w')
    await frames(6)
    await p.keyboard.up('w')
    if (enabled) await shot('entry')
    await p.mouse.down({ button: 'left' })
    let peak = 0
    for (let k = 0; k < 8; k++) {
      let value = await frames(8)
      if (k === 1 && enabled) await shot('fight')
      peak = Math.max(value, peak)
    }
    await p.mouse.up({ button: 'left' })
    await p.mouse.down({ button: 'right' })
    await p.mouse.up({ button: 'right' })
    peak = Math.max(peak, await frames(17))
    assert.equal(+(await p.getAttribute('#world', 'data-decals')) > 0, enabled)
    await frames(2)
    await p.keyboard.press('Space')
    await frames(4)
    if (enabled) await shot('dodge')
    peak = Math.max(peak, await frames(89))
    const summary = await p.innerText('#who')
    runs.push(summary)
    console.log('Blood', enabled, 'particles', peak, summary)
    assert.equal(peak > 0, enabled)
    if (enabled) {
      let n = 0
      while (n++ < 120 && !+(await p.getAttribute('#world', 'data-fallen'))) await frames(3, 200)
      assert.ok(+(await p.getAttribute('#world', 'data-fallen')) > 0)
      await frames(18, 25)
      await shot('fall')
      await frames(31, 25)
      await shot('ground')
      await frames(20, 25)
      console.log('Post KO', await p.innerText('#status'))
      await p.keyboard.press('Enter')
      await frames(1)
      assert.equal(await p.getAttribute('#world', 'data-fallen'), '0')
    }
    await p.keyboard.press('Escape')
    await click('home')
  }
  assert.deepEqual(runs[0], runs[1])
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
