// Compare two local production builds without changing simulator or renderer code.
// Use a fixed route and fixed simulation increments but wait for real browser frames.
import { firefox } from 'playwright'
import assert from 'node:assert/strict'
import { writeFile, access } from 'node:fs/promises'
import { resolve } from 'node:path'
const baseline = process.env.BASELINE_DIR || 'out/deep-repeat-build'
await access(resolve(baseline, 'index.html'))
const browser = await firefox.launch()
const rows = [],
  errors = []
let reference
try {
  for (const variant of Array(3).fill(['old', 'new', 'new', 'old']).flat()) {
    const dir = variant === 'old' ? baseline : 'dist'
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('http://127.0.0.1:4173/**', (route) => {
      const name = new URL(route.request().url()).pathname
      if (name !== '/' && !/^\/assets\/[\w.-]+$/.test(name)) return route.fulfill({ status: 204 })
      return route.fulfill({ path: resolve(dir, name === '/' ? 'index.html' : name.slice(1)) })
    })
    await p.addInitScript(() => {
      localStorage.setItem('last.settings', JSON.stringify({ quality: 1, pa: false }))
      const clock = performance.now.bind(performance)
      const proto = WebGL2RenderingContext.prototype
      let bufferBytes = 0
      const upload = proto.bufferData
      proto.bufferData = function (target, data, ...args) {
        if (target === this.ARRAY_BUFFER || target === this.ELEMENT_ARRAY_BUFFER)
          bufferBytes += typeof data === 'number' ? data : data?.byteLength || 0
        return upload.call(this, target, data, ...args)
      }
      const raf = window.requestAnimationFrame.bind(window)
      let t = 0,
        q = [],
        state = 79
      Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
      window.requestAnimationFrame = (f) => q.push(f)
      Object.defineProperty(performance, 'now', { value: () => t })
      window.drive = async () => {
        const next = () => new Promise((r) => raf(r))
        function draw(ms) {
          t += ms
          q.splice(0).forEach((f) => f(t))
        }
        for (let i = 0; i < 12; i++) draw(250)
        const key = (code, down) =>
          window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }))
        key('KeyW', true)
        for (let i = 0; i < 28; i++) {
          await next()
          draw(25)
        }
        key('KeyW', false)
        key('KeyJ', true)
        let start = await next(),
          last = start
        const frames = [],
          work = []
        for (let i = 0; i < 160; i++) {
          const before = clock()
          draw(25)
          work.push(clock() - before)
          const now = await next()
          frames.push(now - last)
          last = now
        }
        draw(25)
        const canvas = document.querySelector('#world')
        return {
          bufferBytes,
          meanWorkMs: work.reduce((a, b) => a + b) / work.length,
          fps: (frames.length * 1000) / (last - start),
          p95: frames.sort((a, b) => a - b)[152],
          size: [canvas.width, canvas.height],
          remaining: document.querySelector('#hud').dataset.remaining,
          stats: document.querySelector('#stats').innerText,
          image: canvas.toDataURL(),
        }
      }
    })
    await p.goto('http://127.0.0.1:4173/?seed=7')
    await p.keyboard.press('F3')
    await p.click('[data-a=quick]')
    await p.waitForFunction(() => !!document.pointerLockElement, null, { polling: 50 })
    const { image, ...sample } = await p.evaluate(() => window.drive())
    reference ??= image
    const diff = await p.evaluate(
      async ([old, current]) => {
        const pixels = async (src) => {
          const img = new Image()
          img.src = src
          await img.decode()
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          const ctx = c.getContext('2d')
          ctx.drawImage(img, 0, 0)
          return ctx.getImageData(0, 0, c.width, c.height).data
        }
        const a = await pixels(old),
          b = await pixels(current)
        let changed = 0,
          over8 = 0,
          total = 0
        for (let i = 0; i < a.length; i += 4) {
          const d = Math.max(
            Math.abs(a[i] - b[i]),
            Math.abs(a[i + 1] - b[i + 1]),
            Math.abs(a[i + 2] - b[i + 2]),
          )
          changed += Number(d > 0)
          over8 += Number(d > 8)
          total += d
        }
        return { changed, over8, meanMaxChannel: total / (a.length / 4) }
      },
      [reference, image],
    )
    if (!rows.some((r) => r.variant === variant))
      await writeFile('out/ff-' + variant + '.png', Buffer.from(image.split(',')[1], 'base64'))
    rows.push({ variant, ...sample, diff })
    console.log(JSON.stringify(rows.at(-1)))
    await p.close()
    await writeFile(
      'out/ff-repeat.json',
      JSON.stringify({ browser: browser.version(), rows, errors }, null, 2),
    )
    assert.deepEqual(errors, [])
    assert.deepEqual(sample.size, [1366, 768])
    assert.equal(sample.remaining, rows[0].remaining)
  }
} finally {
  await browser.close()
}
