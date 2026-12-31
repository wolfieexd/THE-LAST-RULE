import { chromium, firefox } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('out', { recursive: true })
const url = process.env.GAME_URL || 'http://127.0.0.1:4173/'
for (let [i, channel] of (process.env.CHROME_ONLY ? ['chrome'] : ['chrome', 'msedge', 'firefox']).entries()) {
  let b = channel === 'firefox' ? await firefox.launch() : await chromium.launch({ channel })
  try {
    let p = await b.newPage({ viewport: { width: 1366, height: 768 } }),
      errors = []
    p.setDefaultTimeout(30000)
    p.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 240))
    })
    const click = (a) => p.click('[data-a=' + a + ']')
    const shot = async (n) => {
      await p.waitForTimeout(430)
      return p.screenshot({ path: 'out/' + n + '.jpg', quality: 95 })
    }
    await p.goto(url)
    await click('settings')
    await p.selectOption('#quality', { index: i })
    await p.fill('#volume', '23')
    await click('back')
    await p.reload()
    await click('settings')
    assert.equal(await p.inputValue('#volume'), '23')
    assert.equal(await p.locator('#quality').evaluate((el) => el.selectedIndex), i)
    await click('back')
    await click('help')
    await click('back')
    await p.click('.launch .primary')
    await p.waitForTimeout(3400)
    await p.keyboard.press('Escape')
    let then = await p.innerText('#timer')
    await p.waitForTimeout(1100)
    assert.equal(then, await p.innerText('#timer'))
    await p.click('main [data-a=pause]')
    await p.keyboard.down('w')
    await p.waitForTimeout(640)
    await p.keyboard.up('w')
    await p.keyboard.press('Space')
    await p.keyboard.down('j')
    const result = await p.evaluate(async () => {
      let start = performance.now(),
        prev = start,
        times = []
      while (prev < start + 5200) {
        let next = await new Promise((resolve) => requestAnimationFrame(resolve))
        if (next > prev) times.push(next - prev)
        prev = next
      }
      return [
        +((1000 * times.length) / (prev - start)).toFixed(1),
        +times.sort((x, y) => x - y)[Math.floor(times.length * 0.95)].toFixed(1),
      ]
    })
    console.log(channel, 'preset', i, 'FPS, p95 ms', result)
    await shot(channel)
    await p.keyboard.up('j')
    await p.addInitScript(() => {
      const pending = []
      let now = 1
      window.requestAnimationFrame = (f) => pending.push(f)
      Object.defineProperty(performance, 'now', { value: () => now })
      window.advance = (n) => {
        while (n--) {
          now += 250
          pending.splice(0).forEach((f) => f(now))
        }
      }
    })
    await p.goto(url + '?seed=2654435761')
    let run = (n) => p.evaluate((n) => window.advance(n), n)
    await p.click('.launch .primary')
    await run(12)
    let seed = await p.getAttribute('#hud', 'data-seed')
    assert.equal(seed, '2654435761')
    await p.keyboard.down('w')
    await run(5)
    await p.keyboard.up('w')
    let seen = new Set(),
      watched = false,
      steps = 0
    while (steps++ < 160 && !(await p.locator('main h2').count())) {
      let name = await p.innerText('#title')
      if (!seen.has(name)) {
        if (!i) await shot('mercy-' + name.split(' ').at(-1))
        seen.add(name)
      }
      if ((await p.innerText('#status')).includes('Watching') && !watched) {
        await p.keyboard.press('Tab')
        watched = true
      }
      if (steps % 3 === 0) await p.keyboard.press('e')
      if (steps % 5 === 2) await p.keyboard.down('k')
      if (steps % 5 === 3) await p.keyboard.up('k')
      if (steps % 6 === 1) await p.keyboard.down('j')
      if (steps % 6 === 2) await p.keyboard.up('j')
      await run(5)
    }
    await p.waitForSelector('[data-a=again]')
    console.log(channel, await p.innerText('main h2'), [...seen], { watched })
    assert.ok(seen.has('The Last Stand') || seen.has('THE LAST STAND'))
    assert.equal(await p.locator('.panel .row').count(), 8)
    if (!i) await shot('mercy-result')
    await click('again')
    await run(1)
    assert.equal(await p.innerText('#counter'), '8 / 8 ALIVE')
    assert.match(await p.innerText('#who'), /100 HP/)
    await run(790)
    await p.waitForSelector('[data-a=again]')
    await click('home')
    await p.waitForSelector('[data-a=solo]')
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
}
