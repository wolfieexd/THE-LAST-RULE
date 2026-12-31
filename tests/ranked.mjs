import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' }),
  errors = []
async function client() {
  const p = await b.newPage({ viewport: { width: 1120, height: 680 } })
  p.on('pageerror', (e) => errors.push(e.message))
  // Keep the two network clients lightweight. The server clock and inputs stay real.
  await p.addInitScript(() => {
    localStorage.setItem('last.settings', JSON.stringify({ quality: 0, pa: false, volume: 0 }))
    const raf = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => setTimeout(() => raf(fn), 48)
  })
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  await click(p, 'character')
  await p.fill('#survivor', b.contexts().length === 1 ? 'River' : 'Flint')
  await click(p, 'saveLook')
  await click(p, 'ranked')
  await click(p, b.contexts().length === 1 ? 'equip-baton' : 'equip-shield')
  await click(p, 'rank')
  return p
}
const click = (p, a) => p.click('[data-a=' + a + ']')
try {
  let a = await client(),
    d = await client()
  let all = (fn) => Promise.all([a, d].map(fn))
  let read = () => all((p) => p.getAttribute('#hud', 'data-seed'))
  await all((p) => p.waitForSelector('#hud'))
  const seeds = await read()
  assert.equal(seeds[0], seeds[1])
  console.log('Room seed', seeds[0])
  await all((p) => p.keyboard.down('w'))
  await a.waitForTimeout(4270)
  await all((p) => p.keyboard.up('w'))
  await a.keyboard.down('j')
  await d.keyboard.down('k')
  await a.waitForTimeout(1500)
  let clocks = await all((p) => p.innerText('#timer'))
  console.log('Clocks', clocks)
  assert.ok(Math.abs(parseInt(clocks[0]) - parseInt(clocks[1])) <= 1)
  await a.keyboard.up('j')
  await d.keyboard.up('k')
  await a.keyboard.press('e')
  await a.screenshot({ path: 'out/hub-ranked.jpg', quality: 93 })
  await d.keyboard.down('k')
  await a.waitForTimeout(570)
  await d.keyboard.up('k')
  await d.keyboard.press('Space')
  await all((p) => p.waitForSelector('main h2', { timeout: 220000 }))
  console.log('Results', await all((p) => p.innerText('main h2')))
  const outcome = (p) =>
    p
      .locator('main .row')
      .allInnerTexts()
      .then((rows) => rows.map((x) => x.replace(' · YOU', '')))
  assert.deepEqual(await outcome(a), await outcome(d))
  assert.equal((await outcome(d)).length, 8)
  await a.waitForTimeout(600)
  await a.screenshot({ path: 'out/hub-ranked-end.jpg', quality: 93 })
  const record = async () => all((p) => p.evaluate(() => JSON.parse(localStorage.getItem('last.rated'))))
  const standings = await record()
  console.log('Ranked results', standings)
  assert.ok(standings.every((a) => a.played === 1))
  assert.equal(standings[0].rating + standings[1].rating, 2000)
  await all((p) => click(p, 'again'))
  await all((p) => click(p, 'rank'))
  await all((p) => p.waitForSelector('#hud', { timeout: 15000 }))
  assert.deepEqual(await record(), standings)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
