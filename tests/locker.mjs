import { catalogItems, costumes } from '../src/progress.js'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 600, height: 820 } })
  const err = []
  p.on('pageerror', (e) => err.push(e.message))
  const click = (a) => p.click('[data-a="' + a + '"]', { timeout: 10000 })
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  await click('character')
  await p.fill('#survivor', 'Rowan')
  await p.selectOption('[data-look=outfit]', 'worker')
  await p.selectOption('[data-look=headwear]', '3')
  await p.waitForTimeout(950)
  await p.screenshot({ path: 'out/wardrobe-portrait-check.jpg' })
  await p.setViewportSize({ width: 1280, height: 800 })
  await click('saveLook')
  if (!process.argv.includes('--legacy')) {
    for (const key of ['profile', 'loadout']) {
      await click(key)
      await click('home')
    }
    await click('store')
    await click('wallet')
    await p.waitForSelector('main .switcher')
    assert.match(await p.innerText('main'), /Online locker/i)
    for (const it of catalogItems) {
      await click('item-' + it.id)
      assert.equal(await p.innerText('main h3').then((t) => t.toLowerCase()), it.name.toLowerCase())
    }
    await click('item-club')
    await p.waitForTimeout(640)
    await p.screenshot({ path: 'out/wardrobe-online.jpg' })
    await click('store')
    await click('home')
    await click('character')
    for (const key of Object.keys(costumes)) await p.selectOption('[data-look=outfit]', key)
    for (const key of ['left', 'right', 'zoomIn', 'zoomOut']) await click(key)
    await click('home')
  }
  await click('multi')
  await click('create')
  await click('go')
  await p.waitForSelector('#hud')
  await p.keyboard.down('w')
  await p.waitForTimeout(4600)
  await p.keyboard.up('w')
  assert.ok(await p.getAttribute('#world', 'data-orbit'))
  assert.match(await p.innerText('#who'), /Rowan/i)
  assert.deepEqual(err, [])
  console.log('Room joined, character and HUD live', await p.innerText('#who'))
} finally {
  await b.close()
}
