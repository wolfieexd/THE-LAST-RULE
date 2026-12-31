import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { create, step } from '../src/sim.js'
import { mkdir, writeFile } from 'node:fs/promises'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1152, height: 720 } })
  const errors = []
  p.on('websocket', () => errors.push('Unexpected socket'))
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    let q = [],
      now = 0
    window.requestAnimationFrame = (f) => q.push(f)
    Object.defineProperty(performance, 'now', { value: () => now })
    window.route = (path) => {
      const held = new Set(),
        stages = new Set()
      let watched = false,
        fought = false,
        survived = false
      for (const [x, z, j] of path) {
        const keys = { KeyD: x > 0, KeyA: x < 0, KeyW: z < 0, KeyS: z > 0, KeyJ: j }
        for (const [code, active] of Object.entries(keys))
          if (!!active !== held.has(code)) {
            window.dispatchEvent(new KeyboardEvent(active ? 'keydown' : 'keyup', { code }))
            if (active) held.add(code)
            else held.delete(code)
          }
        now += 250
        q.splice(0).forEach((f) => f(now))
        const phase = document.getElementById('hud').dataset.phase
        const mode = document.getElementById('world').dataset.cameraMode
        const name = document.getElementById('title').textContent
        if (phase === 'ACTIVE_ZONE') stages.add(name)
        if (phase === 'RECOVERY' && mode !== 'SPECTATOR') survived = true
        if (mode === 'COMBAT' && j) fought = true
        if (mode === 'SPECTATOR') watched = true
        if (document.querySelector('[data-a=again]')) break
      }
      return { stages: [...stages], survived, fought, watched }
    }
  })
  await p.goto((process.env.GAME_URL || 'http://127.0.0.1:4173/') + '?seed=14')
  await p.click('[data-a=quick]')
  await p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 50 })
  const g = create(14, 1, 0),
    path = []
  while (g.t < 2640) {
    const p = g.p[0],
      z = g.rule.zones[0],
      x = Math.abs(z.x - p.x) > 1 ? Math.sign(z.x - p.x) : 0,
      v = Math.abs(z.z - p.z) > 1 ? Math.sign(z.z - p.z) : 0
    path.push([x, v, false])
    for (let n = 0; n < 15; n++) step(g, [{ x, z: v }])
  }
  for (let i = 0; i < 780; i++) path.push([0, 0, i > 45])
  const seen = await p.evaluate((data) => window.route(data), path)
  const career = () => p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')))
  const a = await career()
  console.log(seen, a.name, a.xp, a.credits, a.matches)
  assert.ok(seen.fought && seen.watched && seen.survived && seen.stages.includes('The Last Stand'))
  assert.equal(a.matches, 1)
  assert.ok(a.xp > 0 && a.credits > 0)
  assert.equal(await p.locator('main .row').count(), 8)
  assert.match(await p.innerText('main'), /1 round\b/)
  await p.screenshot({ path: 'out/competition-quick-result.jpg', quality: 92 })
  assert.equal(await p.evaluate(() => !!document.pointerLockElement), false)
  await p.focus('[data-a=home]')
  await p.keyboard.press('Enter')
  await p.click('[data-a=character]')
  await p.fill('#survivor', 'Ash')
  await p.selectOption('[data-look=presentation]', '1')
  await p.selectOption('[data-look=outfit]', 'worker')
  await p.click('[data-a=saveLook]')
  await p.click('[data-a=store]')
  await p.click('[data-a=item-club]')
  await p.click('[data-a=confirm]')
  await p.click('[data-a=buy-club]')
  await p.click('[data-a=loadout]')
  await p.click('[data-a=equip-club]')
  await p.click('[data-a=home]')
  await p.click('[data-a=profile]')
  assert.match(await p.innerText('.career'), /1\s*matches/i)
  assert.match(await p.innerText('main'), new RegExp(a.xp + ' total XP', 'i'))
  await p.click('[data-a=home]')
  await p.reload()
  const saved = await career()
  assert.equal(saved.name, 'Ash')
  assert.equal(saved.look.outfit, 'worker')
  assert.equal(saved.look.presentation, 1)
  assert.equal(saved.look.weapon, 'club')
  assert.equal(saved.credits, a.credits - 40)
  await p.click('[data-a=solo]')
  await p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 50 })
  await p.evaluate(() => window.route([[0, 0, false]]))
  assert.equal(await p.innerText('#counter'), '8 / 8 ALIVE')
  assert.equal((await career()).matches, 1)
  await p.reload()
  assert.equal((await career()).credits, a.credits - 40)
  assert.deepEqual(errors, [])
  await writeFile(
    'out/competition-quick.json',
    JSON.stringify({ seen, xp: a.xp, credits: a.credits, results: 8, rematch: 8, errors }, null, 2),
  )
} finally {
  await b.close()
}
