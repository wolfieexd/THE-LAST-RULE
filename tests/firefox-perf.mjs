import { firefox } from 'playwright'
import assert from 'node:assert/strict'
const b = await firefox.launch()
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    localStorage.setItem('last.settings', JSON.stringify({ quality: 1, pa: false }))
    let raf = window.requestAnimationFrame.bind(window)
    window.work = []
    window.requestAnimationFrame = (cb) =>
      raf((t) => {
        const before = performance.now()
        cb(t)
        window.work.push(performance.now() - before)
      })
  })
  await p.goto((process.env.GAME_URL || 'http://127.0.0.1:4173/') + '?seed=7')
  console.log('Firefox', b.version())
  await p.keyboard.press('F3')
  for (let i = 0; i < 3; i++) {
    await p.click('.launch .primary')
    await p.waitForFunction(() => !!document.pointerLockElement)
    await p.waitForFunction(() => !document.getElementById('count').textContent)
    await p.keyboard.down('w')
    await p.waitForTimeout(700)
    await p.keyboard.up('w')
    await p.keyboard.down('j')
    const result = await p.evaluate(async () => {
      const frames = [],
        raf = () => new Promise((r) => requestAnimationFrame(r))
      let start = await raf(),
        t = start
      window.work = []
      while (t - start < 4300) {
        const v = await raf()
        frames.push(v - t)
        t = v
      }
      const pct = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)]
      const canvas = document.getElementById('world')
      return {
        fps: +((frames.length * 1000) / (t - start)).toFixed(2),
        median: pct(frames, 0.5),
        p95: pct(frames, 0.95),
        workP95: pct(
          window.work.filter((t) => t > 0),
          0.95,
        ),
        buffer: [canvas.width, canvas.height],
        stats: document.getElementById('stats').innerText,
      }
    })
    await p.keyboard.up('j')
    console.log(JSON.stringify(result))
    await p.keyboard.press('Escape')
    await p.click('main [data-a=home]')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
