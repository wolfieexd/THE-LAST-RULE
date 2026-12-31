import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  async function client(name) {
    const p = await browser.newPage({ viewport: { width: 900, height: 600 } })
    await p.addInitScript(() => {
      localStorage.setItem('last.settings', JSON.stringify({ quality: 0, pa: false, volume: 0 }))
      const raf = requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (fn) => setTimeout(() => raf(fn), 80)
    })
    p.on('websocket', (ws) =>
      ws.on('framereceived', ({ payload }) => {
        const m = JSON.parse(payload)
        if (m.type === 'state') p.game = m.game
      }),
    )
    await p.goto(process.env.GAME_URL)
    await p.click('[data-a=character]')
    await p.fill('#survivor', name)
    await p.click('[data-a=saveLook]')
    await p.click('[data-a=multi]')
    return p
  }
  const a = await client('River'),
    d = await client('Flint')
  await a.click('[data-a=create]')
  await a.waitForSelector('[data-a=go]')
  const code = (await a.innerText('main h2')).trim().split(/\s+/).at(-1)
  await d.fill('#code', code)
  await d.click('[data-a=join]')
  await a.waitForFunction(() => document.querySelector('main').innerText.toLowerCase().includes('flint'))
  await a.click('[data-a=go]')
  await d.waitForSelector('#counter')
  await a.waitForTimeout(600)
  assert.equal(a.game.seed, d.game.seed)
  assert.equal(a.game.p[1].bot, false)
  const before = a.game.t,
    seed = a.game.seed
  await d.close()
  await a.waitForTimeout(4600)
  assert.equal(a.game.p[1].bot, true)
  assert.equal(seed, a.game.seed)
  assert.ok(a.game.t > before && a.game.p[1].active > 0)
  console.log(
    'PASS shared room',
    seed,
    before,
    'to',
    a.game.t,
    'CPU takeover action ticks',
    a.game.p[1].active,
  )
} finally {
  await browser.close()
}
