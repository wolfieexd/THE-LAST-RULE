import { firefox } from 'playwright'
const b = await firefox.launch()
try {
  let p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  await p.goto('http://127.0.0.1:4173/?seed=5')
  for (const q of [0, 1, 2]) {
    await p.click('[data-a=settings]')
    await p.selectOption('#quality', { index: q })
    await p.click('[data-a=back]')
    await p.click('.launch .primary')
    await p.keyboard.down('w')
    await p.waitForTimeout(3810)
    await p.keyboard.up('w')
    let r = await p.evaluate(async () => {
      const a = performance.now()
      let prev = a,
        times = []
      while (prev < a + 5200) {
        let now = await new Promise((f) => requestAnimationFrame(f))
        if (now > prev) times.push(now - prev)
        prev = now
      }
      return [
        +((times.length * 1000) / (prev - a)).toFixed(1),
        +times.sort((a, b) => a - b)[Math.floor(times.length * 0.95)].toFixed(1),
      ]
    })
    console.log('Firefox', q, r)
    await p.keyboard.press('Escape')
    await p.click('[data-a=home]')
  }
} finally {
  await b.close()
}
