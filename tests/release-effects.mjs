import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
const reports = [],
  issues = []
try {
  for (const blood of [true, false]) {
    const p = await b.newPage({ viewport: { width: 1152, height: 720 }, reducedMotion: 'reduce' })
    p.on('pageerror', (e) => issues.push(e.message))
    p.on('requestfailed', (r) => issues.push(r.url()))
    const assets = []
    p.on('response', (r) => {
      if (r.status() >= 400) issues.push(r.url())
      assets.push([r.status(), new URL(r.url()).pathname])
    })
    await p.addInitScript(() => {
      let q = [],
        now = 0
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (to, ...args) {
        if (to === this.context.destination) {
          const analyser = this.context.createAnalyser()
          analyser.fftSize = 8192
          connect.call(this, analyser)
          window.audioProbe = analyser
          window.master = this
        }
        return connect.call(this, to, ...args)
      }
      const raw = performance.now.bind(performance)
      window.audioPeak = async () => {
        const arr = new Float32Array(audioProbe.fftSize)
        let start = raw(),
          peak = 0
        while (raw() - start < 380) {
          audioProbe.getFloatTimeDomainData(arr)
          for (const v of arr) peak = Math.max(peak, Math.abs(v))
          await new Promise((r) => setTimeout(r, 12))
        }
        return peak
      }
      window.requestAnimationFrame = (f) => q.push(f)
      Object.defineProperty(performance, 'now', { value: () => now })
      window.tick = (n) => {
        const c = document.getElementById('world')
        let drops = 0,
          marks = 0
        while (n--) {
          now += 100
          q.splice(0).forEach((f) => f(now))
          marks = Math.max(marks, +c.dataset.decals)
          drops = Math.max(drops, +c.dataset.droplets)
        }
        return { drops, marks }
      }
    })
    const click = (a) => p.click('[data-a=' + a + ']')
    const start = Date.now()
    await p.goto('http://127.0.0.1:4173/?seed=7')
    await p.waitForSelector('[data-a=quick]')
    const ready = Date.now() - start
    await click('settings')
    assert.match(await p.innerText('main'), /reduced motion/i)
    const missing = await p.evaluate(() =>
      [...document.querySelectorAll('main input,main select,main button')]
        .filter((e) => !e.labels?.length && !e.getAttribute('aria-label') && !e.textContent.trim())
        .map((e) => e.id),
    )
    assert.deepEqual(missing, [])

    await p.uncheck('#pa')
    await p.selectOption('#quality', { index: 0 })
    await p.setChecked('#blood', blood)
    assert.equal(await p.isDisabled('#intensity'), !blood)
    if (blood) await p.fill('#intensity', '80')
    await p.fill('#volume', blood ? '64' : '0')
    await click('back')
    await click('quick')
    const tick = (n) => p.evaluate((n) => window.tick(n), n)
    await tick(1)
    assert.ok((await p.innerText('#voice')).length)
    await p.waitForTimeout(220)
    await tick(10)
    const peak = await p.evaluate(() => window.audioPeak())
    const sound = await p.evaluate(() => [audioProbe.context.state, master.gain.value])
    if (blood) assert.ok(peak > 0)
    else assert.equal(peak, 0)
    await tick(19)
    await p.keyboard.down('w')
    await tick(10)
    await p.keyboard.up('w')
    await p.keyboard.down('j')
    const fx = await tick(140)
    await p.keyboard.up('j')
    console.log({ blood, fx, sound, peak, missing, ready })
    reports.push({ blood, fx, sound, peak, missing, ready, assets })
    assert.ok(assets.every((a) => a[0] === 200))
    assert.equal(fx.drops > 0, blood)
    assert.equal(fx.marks > 0, blood)
    await p.close()
  }
  assert.deepEqual(issues, [])
  await writeFile('out/release-effects.json', JSON.stringify({ reports, issues }, null, 2))
} finally {
  await b.close()
}
