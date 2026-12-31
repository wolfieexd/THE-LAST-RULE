// Normal wall-clock session. Only browser input and visible HUD cues.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const click = (a) => p.click('[data-a=' + a + ']')
const wait = (ms) => p.waitForTimeout(ms)
const snap = (name) => p.screenshot({ path: 'out/live-' + name + '.jpg', quality: 93 })
try {
  await p.goto('http://127.0.0.1:4173/?seed=21')
  await click('quick')
  await p.waitForFunction(() => document.querySelector('#count').textContent === 'GO')
  const start = Date.now()
  await p.keyboard.down('w')
  await wait(720)
  await p.keyboard.down('d')
  await wait(320)
  await p.keyboard.press('Space')
  await wait(150)
  await p.keyboard.up('w')
  await p.keyboard.up('d')
  await p.mouse.down({ button: 'right' })
  await p.mouse.up({ button: 'right' })
  await wait(460)
  await p.mouse.down()
  await wait(840)
  await p.mouse.up()
  await snap('opening')
  await p.mouse.move(720, 400, { steps: 16 })
  await p.mouse.wheel(0, -180)
  let n = 0,
    watch = false,
    phase = ''
  while (Date.now() - start < 235000) {
    const hud = await p.evaluate(() => {
      const read = (id) => document.getElementById(id).textContent
      return {
        end: document.querySelector('main h2')?.textContent,
        title: read('title'),
        status: read('status'),
        tool: read('tool'),
        phase: document.querySelector('#hud').dataset.phase,
        dir: document.querySelector('#dir').hidden
          ? null
          : parseFloat(document.querySelector('#dir').style.transform.slice(7)),
        who: read('who'),
      }
    })
    if (hud.end) {
      console.log('Results', hud.end)
      break
    }
    if (phase !== hud.phase) {
      phase = hud.phase
      console.log('Transition', phase, hud.title, hud.who)
      await snap(phase)
    }
    if (/Watching|siren|knockout|Ring out|Over the edge/i.test(hud.status)) watch = true
    if (watch) {
      if (n++ % 12 === 0) await p.keyboard.press('Tab')
      await wait(950)
      continue
    }
    if (hud.tool.includes('[E]')) await p.keyboard.press('e')
    if (hud.status.includes('BREAK')) await p.keyboard.press('Space')
    const keys = []
    if (hud.dir !== null) {
      if (Math.abs(Math.sin(hud.dir)) > 0.4) keys.push(Math.sin(hud.dir) > 0 ? 'd' : 'a')
      if (Math.abs(Math.cos(hud.dir)) > 0.4) keys.push(Math.cos(hud.dir) > 0 ? 'w' : 's')
    } else if (n % 4 !== 0) keys.push(['w', 'a', 's', 'd'][Math.floor(n / 3) % 4])
    for (const k of keys) await p.keyboard.down(k)
    if (phase === 'ACTIVE_ZONE') {
      if (n % 5 === 0) await p.keyboard.press('k')
      else if (n % 7 === 0) await p.keyboard.press('Space')
      else if (n % 3 !== 0) await p.keyboard.down('j')
    }
    await wait(hud.dir === null ? 210 : 320)
    for (const k of [...keys, 'j']) await p.keyboard.up(k)
    if (n % 13 === 0) await p.keyboard.press('q')
    await wait(90)
    n++
  }
  await p.waitForSelector('[data-a=again]', { timeout: 10000 })
  await snap('results')
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')))
  const first = await save()
  console.log('Finished', Math.round((Date.now() - start) / 1000), 's', first.recent, first.xp, first.credits)
  assert.equal(first.matches, 1)
  assert.ok(first.xp >= 70)
  await click('again')
  await wait(600)
  assert.match(await p.innerText('#counter'), /8 \/ 8/)
  assert.match(await p.innerText('#who'), /100 HP/)
  await p.reload()
  await p.waitForSelector('[data-a=solo]')
  assert.deepEqual(await save(), first)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
