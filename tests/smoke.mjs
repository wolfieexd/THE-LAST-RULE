import { chromium, firefox } from 'playwright'
import assert from 'node:assert/strict'
for (const channel of ['chrome', 'msedge', 'firefox']) {
  const b = channel === 'firefox' ? await firefox.launch() : await chromium.launch({ channel })
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const click = (a) => p.click('[data-a=' + a + ']')
    await p.goto('http://127.0.0.1:4173/?seed=7')
    await click('character')
    await p.fill('#survivor', 'Delta')
    await click('saveLook')
    for (const tab of ['profile', 'loadout', 'store']) {
      await click(tab)
      if (tab === 'store') {
        for (const id of ['baton', 'shield', 'goggles', 'coat', 'mask', 'wraps', 'visor', 'warden']) {
          await click('item-' + id)
          await p.waitForTimeout(90)
        }
      }
      await click('home')
    }
    await click('solo')
    await p.waitForFunction(() => !document.querySelector('#count').textContent)
    await p.keyboard.down('w')
    await p.waitForTimeout(700)
    await p.keyboard.up('w')
    await p.keyboard.down('j')
    const fps = await p.evaluate(async () => {
      let n = 0,
        start = performance.now()
      while (performance.now() < start + 4300) {
        await new Promise(requestAnimationFrame)
        n++
      }
      return Math.round((n * 1000) / (performance.now() - start))
    })
    console.log(channel, 'medium', fps, 'FPS', await p.innerText('#who'))
    await p.keyboard.up('j')
    await p.keyboard.press('Escape')
    await p.click('main [data-a=home]')
    await p.waitForSelector('[data-a=solo]')
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
}
