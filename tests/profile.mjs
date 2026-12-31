import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } })
  const issues = []
  p.on('pageerror', (e) => issues.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.url())
  })
  p.on('requestfailed', (r) => issues.push(r.url()))
  const click = (a) => p.click('[data-a=' + a + ']')
  await p.goto('http://127.0.0.1:4173/?seed=1')
  await click('character')
  await p.fill('#survivor', 'River')
  await click('saveLook')
  await p.keyboard.press('F3')
  for (const quality of [1, 0, 2, 1]) {
    await click('settings')
    await p.selectOption('#quality', { index: quality })

    await click('back')
    await click('solo')
    await p.keyboard.down('w')
    await p.waitForTimeout(3800)
    await p.keyboard.up('w')
    await p.keyboard.down('j')
    const m = await p.evaluate(async () => {
      const canvas = document.querySelector('#world'),
        gl = canvas.getContext('webgl2')
      let t = performance.now(),
        last = t,
        a = []
      while (last - t < 4200) {
        let now = await new Promise(requestAnimationFrame)
        if (now > last) a.push(now - last)
        last = now
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        fps: +((a.length * 1000) / (last - t)).toFixed(1),
        p95: +a.sort((x, y) => x - y)[Math.floor(a.length * 0.95)].toFixed(1),
        render: document.querySelector('#stats').textContent,
        heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576),
        width: canvas.width,
        gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        lost: gl.isContextLost(),
      }
    })
    await p.keyboard.up('j')
    assert.equal(m.lost, false)
    console.log(quality, JSON.stringify(m))
    await p.keyboard.press('Escape')
    await click('home')
  }
  assert.deepEqual(issues, [])
} finally {
  await b.close()
}
