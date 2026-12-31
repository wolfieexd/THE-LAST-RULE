import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
const url = (process.env.GAME_URL || 'http://127.0.0.1:4173/') + '?seed=14'
try {
  for (const kind of ['slow', 'webgl', 'asset', 'storage', 'corrupt', 'device']) {
    const p = await b.newPage({ viewport: { width: 1024, height: 640 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(kind, m.text().slice(0, 100))
    })
    await p.addInitScript((kind) => {
      if (location.protocol !== 'http:' || sessionStorage.getItem('injected')) return
      sessionStorage.setItem('injected', '1')
      if (kind === 'webgl') {
        const get = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (k, ...a) {
          return k === 'webgl2' ? null : get.call(this, k, ...a)
        }
      }
      if (kind === 'device')
        window.AudioContext = class {
          constructor() {
            throw Error('disabled device')
          }
        }
      if (kind === 'corrupt') {
        localStorage.setItem('last.survivor', '{oops')
        localStorage.setItem('last.settings', '[null]')
      }
      if (kind === 'storage') {
        localStorage.setItem(
          'last.survivor',
          JSON.stringify({ name: 'Old Name', xp: 800, credits: 100, look: { weapon: 'bogus' } }),
        )
        Storage.prototype.setItem = () => {
          throw new DOMException('full', 'QuotaExceededError')
        }
      }
    }, kind)
    if (kind === 'slow') {
      let resume
      const pending = new Promise((resolve) => {
        resume = resolve
      })
      await p.route('**/*.js', async (route) => {
        await pending
        await route.continue()
      })
      const loading = p.goto(url)
      await p.locator('#boot').waitFor({ state: 'attached' })
      assert.equal(await p.isVisible('#boot'), false)
      assert.doesNotMatch(await p.innerText('body'), /Loading the Yard|Reload game/i)
      resume()
      await loading
      await p.waitForSelector('[data-a=quick]')
      assert.equal(await p.isVisible('#boot'), false)
      assert.deepEqual(errors, [])
      console.log('PASS', kind)
      await p.close()
      continue
    }
    if (kind === 'asset') await p.route('**/*.js', (r) => r.abort())
    await p.goto(url)
    if (kind === 'webgl' || kind === 'asset') {
      assert.ok(await p.isVisible('#boot'))
      assert.match(await p.innerText('#boot'), kind === 'webgl' ? /WebGL 2/ : /reload/i)
      await p.screenshot({ path: 'out/deep-' + kind + '.jpg' })
    } else {
      const click = (a) => p.click('[data-a=' + a + ']')
      await click('character')
      await p.fill('#survivor', '<bad>')
      await click('saveLook')
      assert.ok(await p.innerText('#notice'))
      await p.fill('#survivor', 'Valid 23')
      await click('saveLook')
      if (kind === 'storage') {
        assert.match(await p.innerText('#storageNotice'), /session/)
        assert.equal(
          await p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')).name),
          'Old Name',
        )
      } else
        assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('last.survivor')).version), 1)
      await p.focus('[data-a=solo]')
      await p.keyboard.press('Enter')
      await p.waitForFunction(() => !!document.pointerLockElement)
      await p.keyboard.down('w')
      for (let i = 0; i < 3; i++) {
        await p.keyboard.press('Escape')
        await p.waitForSelector('main [data-a=pause]')
        await p.click('main [data-a=pause]')
        await p.waitForFunction(() => !!document.pointerLockElement)
      }
      await p.keyboard.up('w')
      await p.evaluate(() => window.dispatchEvent(new Event('blur')))
      await p.waitForSelector('main [data-a=pause]')
      assert.equal(await p.evaluate(() => !!document.pointerLockElement), false)
      await click('home')
      await p.reload()
      await p.waitForSelector('[data-a=solo]')
      await p.goto('about:blank')
      await p.goBack()
      await p.waitForSelector('[data-a=solo]')
      assert.equal(await p.evaluate(() => !!document.pointerLockElement), false)
    }
    assert.deepEqual(errors, [])
    console.log('PASS', kind)
    await p.close()
  }
} finally {
  await b.close()
}
