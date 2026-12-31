import { build } from 'vite'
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
  await p.screenshot({ path: 'out/hub-' + name + '.jpg', quality: 97 })
}
const orbitOnly = process.argv.includes('--orbit')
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
  // Generate the keyboard fixture in an isolated tab in the same JS engine.
  const built = await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, lib: { entry: 'tests/plan.mjs', name: 'Planner', formats: ['iife'] } },
  })
  const planner = await b.newPage()
  await planner.addScriptTag({ content: (Array.isArray(built) ? built[0] : built).output[0].code })
  const { seed, plan } = await planner.evaluate(() => {
    for (let i = 0; i < 260; i++) {
      const seed = ((228 + i) % 260) + 1
      const plan = window.Planner.runSolo(seed)
      if (plan.win && plan.history.includes('final') && plan.time >= 90) return { seed, plan }
    }
    throw Error('No winning route')
  })
  await planner.close()
  console.log('Plan', seed, plan.time)
  assert.ok(plan.win)
  await p.goto((process.env.GAME_URL || 'http://127.0.0.1:4173/') + '?seed=' + seed)
  await click('character')
  await p.fill('#survivor', 'River')
  for (const [k, v] of Object.entries({
    presentation: '1',
    eyes: '3',
    hair: '2',
    headwear: '0',
    outfit: 'street',
    shoes: '1',
  }))
    await p.selectOption('[data-look=' + k + ']', v)
  await p.click('[data-color=hairColor][data-value="4"]')
  await frames(8)
  await shot('created')
  await click('saveLook')
  await click('solo')
  await p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 50 })
  await frames(12, 250)
  const seen = new Set()
  let held = {}
  for (const [x, z, punch, grab, dodge, px, pz, turn] of plan.tape) {
    const actual = await p.evaluate(() =>
      document.querySelector('canvas').dataset.physics.split(',').map(Number),
    )
    if (Math.abs(actual[0] - px) > 0.003 || Math.abs(actual[1] - pz) > 0.003) {
      console.log('different movement', px, pz, actual, await p.innerText('#timer'))
      break
    }
    const keys = { a: x < 0, d: x > 0, s: z > 0, w: z < 0, j: punch, q: turn > 0, f: turn < 0 }
    for (const [key, state] of Object.entries(keys))
      if (!!held[key] !== state) await p.keyboard[state ? 'down' : 'up'](key)
    held = keys
    if (grab) await p.keyboard.press('k')
    if (dodge) await p.keyboard.press('Space')
    await frames(1, 250)
    const [name, timer, status] = await p.evaluate(() =>
      ['title', 'timer', 'status'].map((k) => document.getElementById(k).textContent),
    )
    if (orbitOnly && name.toUpperCase() === 'THE LAST STAND' && !/Watching/.test(status)) {
      for (const key in held) if (held[key]) await p.keyboard.up(key)
      const report = await p.evaluate(() => {
        const el = document.querySelector('#world')
        const start = Number(el.dataset.orbit.split(',')[0])
        let maxError = 0
        for (let i = 1; i <= 60; i++) {
          el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: 70 }))
          window.advance(1, 1000 / 60)
          const yaw = Number(el.dataset.orbit.split(',')[0])
          maxError = Math.max(maxError, Math.abs(yaw - start + i * 70 * 0.0015))
        }
        return {
          start,
          maxError,
          locked: !!document.pointerLockElement,
          stage: document.querySelector('#title').textContent,
          status: document.querySelector('#status').textContent,
        }
      })
      console.log('Final orbit', JSON.stringify(report))
      assert.ok(report.locked && report.maxError < 0.00002)
      assert.equal(report.stage, name)
      assert.doesNotMatch(report.status, /Watching/)
      await shot('final-orbit')
      seen.add('orbit')
      break
    }
    if (!seen.has(name)) {
      console.log(name, status)
      seen.add(name)
    }
    if (timer === '4s' && name === 'The Yard' && !seen.has('lock')) {
      seen.add('lock')
      await shot('siren')
    }
    if (timer === '8s' && name === 'The Last Stand' && !seen.has('duel')) {
      seen.add('duel')
      await shot('duel')
    }
  }
  // End the previous physical gestures before sending fresh presses after reload.
  console.log(
    'Release held keys at results',
    Object.keys(held).filter((k) => held[k]),
  )
  for (const k of Object.keys(held)) if (held[k]) await p.keyboard.up(k)
  if (orbitOnly) {
    assert.ok(seen.has('orbit'))
    assert.deepEqual(errors, [])
  } else {
    await frames(1, 250)
    for (let i = 0; i < 48 && !(await p.locator('main h2').count()); i++) await frames(12, 250)
    console.log(await p.innerText('main'))
    await shot('finish')
    assert.equal(await p.getAttribute('#world', 'data-camera-mode'), 'VICTORY')
    await p.click('.highlights summary')
    assert.match(await p.innerText('.highlights'), /wins/i)
    await shot('timeline')
    await p.click('.highlights summary')
    assert.match(await p.innerText('main h2'), /victory/i)
    assert.equal(await p.locator('.panel .row').count(), 8)
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')))
    const one = await read()
    assert.equal(one.matches, 1)
    assert.equal(one.wins, 1)
    assert.ok(one.credits >= 40)
    await click('home')
    await click('store')
    await click('item-club')
    await frames(5)
    await click('confirm')
    await shot('confirm')
    await click('buy-club')
    await click('wear-club')
    await click('loadout')
    await frames(5)
    await shot('loadout')
    await p.reload()
    await p.waitForSelector('[data-a=solo]')
    const saved = await read()
    assert.equal(saved.look.weapon, 'club')
    assert.equal(saved.credits, one.credits - 40)
    assert.equal(saved.xp, one.xp)
    await click('solo')
    await p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 50 })
    await frames(12, 250)
    await p.keyboard.down('w')
    await frames(4, 250)
    await p.keyboard.up('w')
    await p.keyboard.down('j')
    await frames(5, 250)
    await shot('club')
    console.log('Club combat', await p.innerText('#who'))
    await p.keyboard.up('j')
    for (let i = 0; i < 60 && !(await p.locator('main h2').count()); i++) await frames(12, 250)
    await p.waitForSelector('[data-a=again]')
    const two = await read()
    assert.equal(two.matches, 2)
    assert.ok(two.xp > one.xp)
    console.log('Guest profile after 2 matches', two)
    await click('home')
    await click('profile')
    assert.match(await p.innerText('.career'), /2\s*matches/i)
    assert.match(await p.innerText('.career'), /1\s*wins/i)
    assert.match(await p.innerText('main'), new RegExp(two.xp + ' total XP', 'i'))
    await frames(8)
    await shot('competition-profile')
    await click('home')
    await click('store')
    await click('item-athlete')
    await click('confirm')
    await click('buy-athlete')
    await click('wear-athlete')
    await click('home')
    await p.reload()
    await p.waitForSelector('[data-a=solo]')
    assert.equal((await read()).look.outfit, 'athlete')
    assert.equal((await read()).look.presentation, 1)
    assert.equal((await read()).look.hairColor, 4)
    await click('solo')
    await p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 50 })
    await frames(24, 250)
    await p.keyboard.down('w')
    await frames(5, 250)
    await p.keyboard.up('w')
    for (let i = 0; i < 72 && !(await p.locator('main h2').count()); i++) await frames(12, 250)
    await click('again')
    await frames(1, 250)
    assert.equal(await p.innerText('#counter'), '8 / 8 ALIVE')
    assert.equal((await read()).matches, 3)
    assert.deepEqual(errors, [])
  }
} finally {
  await b.close()
}
