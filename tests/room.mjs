import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('out', { recursive: true })
const browsers = [],
  errors = []
async function client() {
  const b = await chromium.launch({ channel: 'chrome' })
  browsers.push(b)
  const p = await b.newPage({ viewport: { width: 960, height: 600 } })
  await p.addInitScript(() =>
    localStorage.setItem('last.settings', JSON.stringify({ quality: 0, pa: false, volume: 0 })),
  )
  p.states = new Map()
  p.on('websocket', (ws) =>
    ws.on('framereceived', (frame) => {
      const m = JSON.parse(frame.payload)
      if (m.type === 'start') p.states.clear()
      if (m.type === 'state') {
        const g = m.game
        p.states.set(
          g.t,
          JSON.stringify([
            g.phase,
            g.rule.zones,
            g.stats,
            g.winner,
            g.p.map((f) => [f.x, f.z, f.hp, f.kills, f.bot]),
          ]),
        )
      }
    }),
  )
  p.packets = 0
  p.on('websocket', (ws) =>
    ws.on('framesent', (frame) => {
      if (JSON.parse(frame.payload).type === 'input') p.packets++
    }),
  )
  p.on('pageerror', (e) => errors.push(e.message))
  // Keep the two network clients lightweight. The server clock and inputs stay real.
  await p.addInitScript(() => {
    localStorage.setItem('last.settings', JSON.stringify({ quality: 0, pa: false, volume: 0 }))
    const raf = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => setTimeout(() => raf(fn), 48)
  })
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  await click(p, 'character')
  await p.fill('#survivor', browsers.length === 1 ? 'River' : 'Flint')
  await click(p, 'saveLook')
  await click(p, 'multi')
  return p
}
const click = (p, a) => p.click('[data-a=' + a + ']')
try {
  let a = await client(),
    d = await client()
  await click(a, 'create')
  await a.waitForSelector('[data-a=go]')
  const code = (await a.textContent('main h2')).trim().split(/\s+/).at(-1)
  assert.equal(code.length, 5)
  await d.fill('#code', code)
  await click(d, 'join')
  await a.waitForFunction(() => document.querySelector('main')?.textContent.includes('Flint'))
  await click(a, 'go')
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
  await a.screenshot({ path: 'out/room.jpg', quality: 93 })
  await d.keyboard.down('k')
  await a.waitForTimeout(570)
  await d.keyboard.up('k')
  await d.keyboard.press('Space')
  const viewer = await Promise.any(
    [a, d].map(async (p) => {
      await p.waitForSelector('#spectate:not([hidden])', { timeout: 150000 })
      return p
    }),
  )
  await viewer.waitForTimeout(550)
  const before = viewer.packets
  await viewer.keyboard.down('j')
  await viewer.keyboard.press('Tab')
  await viewer.waitForTimeout(550)
  await viewer.keyboard.up('j')
  assert.equal(viewer.packets, before)
  console.log('no spectator actions', before)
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
  await a.screenshot({ path: 'out/room-end.jpg', quality: 93 })
  let common = 0,
    combat = false,
    siren = false
  for (const [tick, state] of a.states)
    if (d.states.has(tick)) {
      assert.equal(state, d.states.get(tick))
      common++
      const [, , stats] = JSON.parse(state)
      combat ||= stats.punches > 0
      siren ||= stats.sirens > 0
    }
  assert.ok(common > 100 && combat && siren && a.states.has(-180))
  console.log(
    'Matching snapshots',
    common,
    combat,
    siren,
    'winner',
    JSON.parse([...a.states.values()].at(-1))[3],
  )
  await click(a, 'again')
  await all((p) => p.waitForSelector('#counter'))
  let next = await read()
  assert.notEqual(next[0], seeds[0])
  assert.equal(next[0], next[1])
  console.log('Rematch', next)
  await d.close()
  await a.waitForTimeout(1400)
  assert.equal(JSON.parse([...a.states.values()].at(-1))[4][1][4], true)
  console.log('Disconnected slot controlled by CPU')
  assert.deepEqual(errors, [])
} finally {
  await Promise.all(browsers.map((b) => b.close()))
}
