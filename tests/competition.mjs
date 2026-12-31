import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { catalogItems } from '../src/progress.js'
await mkdir('out', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const url = process.env.GAME_URL || 'http://127.0.0.1:4173/'
  const issues = []
  page.on('websocket', (ws) => issues.push(ws.url()))
  page.on('pageerror', (e) => issues.push(e.message))
  page.on('requestfailed', (r) => issues.push(r.url()))
  page.on('response', (r) => {
    if (r.status() >= 400 || new URL(r.url()).origin !== new URL(url).origin) issues.push(r.url())
  })
  const click = (a) => page.click('[data-a="' + a + '"]', { timeout: 6000 })
  const shot = async (label) => {
    await page.waitForTimeout(380)
    await page.screenshot({ path: 'out/competition-' + label + '.jpg', quality: 94 })
  }
  const menu = async () => {
    await page.waitForSelector('.launch')
    const labels = await page.locator('main button').allInnerTexts()
    assert.equal(labels.length, 7)
    assert.match(labels[0], /quick play/i)
    assert.match(labels[0], /Survive against 7 AI opponents\./i)
    assert.deepEqual(
      labels.slice(1).map((s) => s.trim().toUpperCase()),
      ['CHARACTER', 'LOADOUT', 'STORE', 'PROFILE', 'SETTINGS', 'HOW TO PLAY'],
    )
    assert.equal(await page.evaluate(() => !!document.pointerLockElement), false)
    assert.notEqual(await page.locator('#world').evaluate((w) => getComputedStyle(w).cursor), 'none')
    const fits = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('main button,#fullscreen')]
      const boxes = buttons.map((b) => b.getBoundingClientRect())
      return boxes.every(
        (r, i) =>
          r.top >= 0 &&
          r.right <= innerWidth &&
          r.left >= 0 &&
          r.bottom <= innerHeight &&
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') ===
            buttons[i] &&
          boxes.every(
            (b, j) =>
              i === j || b.bottom <= r.top || b.top >= r.bottom || b.left >= r.right || b.right <= r.left,
          ),
      )
    })
    assert.ok(fits, JSON.stringify(page.viewportSize()))
  }
  await page.goto(url)
  await page.waitForSelector('main nav')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1366, 768],
    [1024, 600],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await shot('menu-' + width)
    await menu()
    console.log('PASS menu', width, height)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.click('#fullscreen')
  await page.waitForFunction(() => !!document.fullscreenElement)
  await menu()
  await click('settings')
  await page.fill('#sensitivity', '83')
  await page.check('#invert')
  await page.uncheck('#blood')
  await click('back')
  await menu()
  await page.click('#fullscreen')
  await page.waitForFunction(() => !document.fullscreenElement)
  await page.reload()
  await click('settings')
  assert.equal(await page.inputValue('#sensitivity'), '83')
  assert.ok(await page.isChecked('#invert'))
  assert.ok(!(await page.isChecked('#blood')))
  await page.keyboard.press('Escape')
  await menu()
  await click('character')
  await page.fill('#survivor', 'River')
  const select = (k, v) => page.selectOption('[data-look=' + k + ']', v)
  await select('outfit', 'stealth')
  assert.equal(await page.locator('[data-a=saveLook]').isVisible(), false)
  assert.match(await page.innerText('#costumeNote'), /preview/i)
  await select('outfit', 'street')
  await select('presentation', '1')
  await select('body', '2')
  await select('headwear', '0')
  await select('hair', '2')
  await select('face', '1')
  await select('accessory', 'earpiece')
  await page.click('[data-color=color][data-value="1"]')
  for (const key of ['left', 'right', 'zoomIn', 'zoomOut']) await click(key)
  await page.locator('.editorFields').evaluate((e) => (e.scrollTop = 0))
  await shot('character')
  await click('saveLook')
  await page.reload()
  await menu()
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')))
  const before = await read()
  assert.equal(before.name, 'River')
  for (const [key, value] of Object.entries({
    presentation: 1,
    body: 2,
    outfit: 'street',
    hair: 2,
    accessory: 'earpiece',
    color: 1,
    face: 1,
  }))
    assert.equal(before.look[key], value)
  await click('character')
  await page.fill('#survivor', 'Undo')
  await click('home')
  assert.equal((await read()).name, 'River')
  await click('loadout')
  await click('equip-fists')
  await click('store')
  for (const it of catalogItems) {
    await click('item-' + it.id)
    assert.equal((await page.innerText('main h3')).toLowerCase(), it.name.toLowerCase())
  }
  await click('item-club')
  await shot('store')
  assert.equal(await page.locator('[data-a=wallet]').count(), 0)
  await click('home')
  await click('profile')
  await shot('profile')
  for (const word of ['matches', 'wins', 'eliminations', 'longest survival', 'achievements', 'store unlocks'])
    assert.ok((await page.innerText('main')).toLowerCase().includes(word))
  assert.doesNotMatch(await page.innerText('main'), /ranked|online/i)
  await click('home')
  await click('help')
  await shot('help')
  await click('back')
  await menu()
  await click('help')
  await click('train')
  await page.waitForFunction(() => !!document.pointerLockElement)
  await page.keyboard.press('t')
  await menu()
  assert.equal((await read()).matches, 0)
  await click('solo')
  await page.waitForFunction(() => !!document.pointerLockElement)
  await page.waitForSelector('#counter')
  assert.equal(await page.innerText('#counter'), '8 / 8 ALIVE')
  await page.keyboard.press('Escape')
  await click('home')
  await menu()
  assert.deepEqual(issues, [])
  console.log(
    'PASS all routes, fullscreen, settings, character, 16 store items, profile, training, Quick Play, no socket or asset errors',
  )
} finally {
  await browser.close()
}
