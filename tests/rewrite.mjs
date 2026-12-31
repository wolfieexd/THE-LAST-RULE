import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
try {
  let p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  await p.addInitScript(() => {
    let tasks = [],
      t = 0
    window.requestAnimationFrame = (f) => tasks.push(f)
    Object.defineProperty(performance, 'now', { value: () => t })
    window.advance = (n) => {
      while (n--) {
        t += 250
        tasks.splice(0).forEach((f) => f(t))
      }
    }
  })
  const frames = (n) => p.evaluate((n) => window.advance(n), n)
  await p.goto((process.env.GAME_URL || 'http://127.0.0.1:4173/') + '?seed=6')
  await p.click('.launch .primary')
  await frames(16)
  await p.keyboard.down('w')
  await frames(5)
  await p.keyboard.up('w')
  await frames(8)
  assert.match(await p.innerText('#tool'), /REDIRECT RING/)
  await p.keyboard.press('e')
  await frames(1)
  await p.waitForTimeout(380)
  console.log(await p.innerText('#voice'), await p.innerText('#timer'))
  assert.match(await p.innerText('#voice'), /Echo/)
  assert.match(await p.innerText('#tool'), /RING REDIRECTED BY ECHO/)
  await p.screenshot({ path: 'out/mercy-rewrite.jpg', quality: 95 })
} finally {
  await b.close()
}
