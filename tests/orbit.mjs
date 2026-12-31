import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const before = process.argv.includes('--baseline')
try {
  const base = 'http://127.0.0.1:4173/'
  await p.route(base + 'embed', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<style>*{margin:0;border:0}</style><iframe name="arena" src="/?seed=5" sandbox="allow-scripts allow-same-origin" width="1280" height="800"></iframe>',
    }),
  )
  await p.addInitScript(() => {
    let q = [],
      now = 0
    window.requestAnimationFrame = (f) => q.push(f)
    Object.defineProperty(performance, 'now', { value: () => now })
    window.advance = (n, ms) => {
      while (n--) {
        now += ms
        q.splice(0).forEach((f) => f(now))
      }
    }
  })
  await p.goto(base + 'embed')
  const f = p.frame({ name: 'arena' })
  const advance = (n, ms = 100) => f.evaluate(([n, ms]) => window.advance(n, ms), [n, ms])
  const camera = () => f.evaluate(() => document.querySelector('#world').dataset.orbit.split(',').map(Number))
  const pose = async () => {
    const bytes = await p.screenshot({ clip: { x: 510, y: 405, width: 122, height: 132 } })
    return p.evaluate(async (png) => {
      const src = new Image()
      src.src = 'data:image/png;base64,' + png
      await src.decode()
      const ctx = new OffscreenCanvas(src.width, src.height).getContext('2d')
      ctx.drawImage(src, 0, 0)
      return Array.from(ctx.getImageData(0, 0, src.width, src.height).data)
    }, bytes.toString('base64'))
  }
  const shot = async (tag) => {
    await p.waitForTimeout(220)
    await p.screenshot({ path: 'out/' + (before ? 'before-' : 'fixed-') + tag + '.jpg', quality: 96 })
  }
  await f.click('[data-a=character]')
  await f.fill('#survivor', 'River')
  await f.click('[data-a=saveLook]')
  await f.click('[data-a=solo]')
  const fallback = async () => {
    await f.waitForSelector('[data-a=keyboardOnly]')
    assert.match(await f.innerText('main'), /mouse capture/i)
    await f.click('[data-a=keyboardOnly]')
  }
  await fallback()
  await advance(30)
  assert.equal(await f.evaluate(() => !!document.pointerLockElement), false)
  await p.keyboard.down('w')
  await advance(6)
  await p.keyboard.up('w')
  await shot('first-run')
  const fresh = await pose()
  await p.keyboard.down('j')
  await advance(64)
  await p.keyboard.up('j')
  await p.keyboard.press('k')
  await advance(19)
  await p.keyboard.press('Space')
  await advance(93)
  for (let n = 0; n < 80 && !/Watching/i.test(await f.innerText('#status')); n++) await advance(3, 200)
  console.log('after elimination', await f.innerText('#status'))
  assert.match(await f.innerText('#status'), /Watching/i)
  const watching = async () => (await f.innerText('#status')).split(' · ')[0]
  const firstView = await watching()
  async function switchTarget(dir) {
    const box = await f.locator('#spectate [data-a=' + dir + ']').boundingBox()
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await advance(1, 17)
    return watching()
  }
  assert.notEqual(await switchTarget('next'), firstView)
  assert.equal(await switchTarget('prev'), firstView)
  await p.screenshot({ path: 'out/watch.jpg' })
  console.log('Spectator Next and Prev passed', firstView)
  await p.keyboard.press('Enter')
  await fallback()
  await advance(30)
  await shot('respawn')
  await p.keyboard.down('w')
  await advance(6)
  await p.keyboard.up('w')
  await shot('rematch')
  const respawn = await pose()
  // Compare the same stride at the same location. Permit small differences
  // from breathing, lighting and dust. A sideways shin changes hundreds of pixels.
  let changed = 0
  for (let i = 0; i < fresh.length; i += 4)
    if (
      Math.abs(fresh[i] - respawn[i]) +
        Math.abs(fresh[i + 1] - respawn[i + 1]) +
        Math.abs(fresh[i + 2] - respawn[i + 2]) >
      115
    )
      changed++
  console.log('rematch changed pixels', changed, 'of', fresh.length / 4)
  if (!before) assert.ok(changed < 650, 'Rematch pose differs from the first run')

  await p.mouse.move(490, 366)
  await advance(1)
  const start = await camera()
  await p.mouse.move(770, 420, { steps: 8 })
  await advance(3)
  const moved = await camera()
  assert.deepEqual(moved.slice(0, 2), start.slice(0, 2))
  await p.keyboard.down('f')
  await advance(4, 100)
  await p.keyboard.up('f')
  const turned = await camera()
  assert.ok(Math.abs(turned[0] - moved[0] + 0.96) < 0.0001)
  await p.keyboard.press('Escape')
  await f.click('main [data-a=pause]')
  await fallback()
  await advance(1)
  assert.equal((await camera())[0], turned[0])
  assert.deepEqual(errors, [])
  console.log('PASS sandbox denial, keyboard-only fallback, no absolute orbit, spectator, rematch')
} finally {
  await b.close()
}
