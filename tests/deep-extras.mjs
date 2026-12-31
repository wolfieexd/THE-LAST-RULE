import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 120))
  })
  await p.addInitScript(() => {
    localStorage.setItem('last.settings', JSON.stringify({ quality: 0, pa: false }))
    let clock = 0,
      q = []
    const tones = []
    const original = AudioParam.prototype.setValueAtTime
    AudioParam.prototype.setValueAtTime = function (value, time) {
      if (value > 30) tones.push(value)
      return original.call(this, value, time)
    }
    window.tones = tones
    Object.defineProperty(performance, 'now', { value: () => clock })
    window.requestAnimationFrame = (f) => q.push(f)
    window.tick = (ms = 250) => {
      clock += ms
      q.splice(0).forEach((f) => f(clock))
      return document.querySelector('#world').dataset.orbit.split(',').map(Number)
    }
  })
  await p.goto('http://127.0.0.1:4173/?seed=7')
  await p.click('[data-a=quick]')
  await p.waitForFunction(() => document.pointerLockElement != null, null, { polling: 50 })
  const frame = () => p.evaluate(() => tick())
  await p.evaluate(() => {
    for (let i = 0; i < 12; i++) tick()
  })
  await p.keyboard.down('w')
  const sweep = async (direction, action) => {
    const v = await p.evaluate(
      ([direction, action]) => {
        const el = document.querySelector('#world'),
          base = +el.dataset.orbit.split(',')[0]
        let max = 0,
          dash = 0,
          combat = 0,
          last = 0
        for (let i = 1; i <= 45; i++) {
          const dx = Math.round((20944 * i) / 45) * direction
          el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: dx - last }))
          last = dx
          const pose = tick(1000 / 60)
          if (pose[15]) dash++
          if (el.dataset.cameraMode === 'COMBAT') combat++
          max = Math.max(max, Math.abs(pose[0] - base + dx * 0.0015))
        }
        return { direction, action, max, dash, combat }
      },
      [direction, action],
    )
    console.log(v)
    assert.ok(v.max < 0.00002)
    return v
  }
  await p.keyboard.press('Space')
  assert.ok((await sweep(1, 'move and dodge')).dash)
  await p.keyboard.down('j')
  assert.ok((await sweep(-1, 'move and fight')).combat)
  await p.keyboard.up('w')
  const watched = await p.evaluate(() => {
    for (let i = 0; i < 900; i++) {
      tick()
      if (document.querySelector('[data-a=again]')) return false
      if (document.querySelector('#watchInfo').innerText.toLowerCase().includes('spectating')) return true
    }
    return false
  })
  await p.keyboard.up('j')
  assert.ok(watched)
  const target = async () => p.innerText('#who')
  const first = await target()
  await p.keyboard.press('Tab')
  await frame()
  const next = await target()
  assert.notEqual(first.split('/')[0], next.split('/')[0])
  assert.ok(!/\/\s*0 HP/.test(next))
  await p.keyboard.press('Shift+Tab')
  await frame()
  assert.equal((await target()).split('/')[0], first.split('/')[0])
  console.log('Spectator switched', first, next)
  await p.screenshot({ path: 'out/deep-watch.jpg' })
  const sound = await p.evaluate(() => {
    for (let i = 0; i < 900 && !document.querySelector('[data-a=again]'); i++) tick()
    return {
      last: tones.slice(-3),
      tick: tones.includes(1380),
      swing: tones.includes(1450) || tones.includes(270),
      injury: tones.includes(7100),
      siren: tones.includes(258),
    }
  })
  console.log('Web Audio envelopes', sound)
  assert.ok(sound.tick && sound.swing && sound.injury && sound.siren)
  assert.deepEqual(sound.last, [592, 1341, 82])
  const result = await p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')))
  await p.evaluate(() => {
    const again = document.querySelector('[data-a=again]')
    again.click()
    again.click()
  })
  await frame()
  assert.equal(await p.innerText('#counter'), '8 / 8 ALIVE')
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')).matches),
    result.matches,
  )
  assert.deepEqual(errors, [])
  console.log('PASS single restart after repeated activation')
} finally {
  await b.close()
}
