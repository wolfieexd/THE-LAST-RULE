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
  await p.goto('http://127.0.0.1:4173/?seed=3')
  await p.click('.launch .primary')
  await frames(30)
  await p.keyboard.down('w')
  await p.keyboard.down('d')
  await frames(6)
  await p.keyboard.up('w')

  await p.mouse.down({ button: 'right' })
  await p.mouse.up({ button: 'right' })
  await frames(4)
  console.log(await p.innerText('#status'), await p.innerText('#who'))
  assert.match(await p.innerText('#status'), /AIM SHOVE/)
  await shot('grab')
  await frames(4)
  console.log(await p.innerText('#hit'))
  assert.match(await p.innerText('#hit'), /SHOVE/)
  await shot('shove')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
