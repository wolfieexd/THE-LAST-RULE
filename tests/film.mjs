// Normal wall clock. Keyboard and mouse input only.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('out', { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
const size = { width: 1366, height: 768 },
  errors = []
const p = await b.newPage({ viewport: size, recordVideo: { dir: 'out', size } })
p.on('pageerror', (e) => errors.push(e.message))
const video = p.video(),
  wait = (n) => p.waitForTimeout(n)
const click = (a) => p.click('[data-a=' + a + ']')
const input = async (k, ms) => {
  await p.keyboard.down(k)
  await wait(ms)
  await p.keyboard.up(k)
}
async function shot(name) {
  await p.screenshot({ path: 'out/mercy-film-' + name + '.jpg', quality: 96 })
}
try {
  await p.goto('http://127.0.0.1:4173/?seed=3')
  await p.waitForSelector('[data-a=character]')
  await wait(1050)
  await click('character')
  if (await p.locator('#survivor').count()) {
    await wait(560)
    await p.fill('#survivor', 'River')
    await p.selectOption('[data-look=hair]', '3')
    await p.selectOption('[data-look=accessory]', 'earpiece')
    await wait(480)
    await p.click('[data-color=color][data-value="3"]')
    await p.mouse.move(956, 342)
    await p.mouse.down()
    await p.mouse.move(1046, 342, { steps: 22 })
    await p.mouse.up()
    await wait(720)
    await p.click('[data-a=saveLook]')
    await click('solo')
  }

  await p.waitForFunction(() => document.getElementById('count').textContent === 'GO')
  await p.keyboard.down('d')
  await input('w', 585)
  await p.mouse.down({ button: 'right' })
  await p.mouse.up({ button: 'right' })
  await wait(340)
  await p.keyboard.up('d')
  await wait(130)
  await shot('grab')
  await wait(340)
  await shot('shove')
  await input('w', 695)
  await input('j', 1020)
  await p.keyboard.press('e')
  await p.keyboard.down('d')
  await p.keyboard.press('Shift')
  await wait(487)
  await p.keyboard.up('d')
  await input('q', 465)
  await p.keyboard.press('Space')
  await input('w', 729)
  await input('k', 648)
  await input('k', 589)
  await input('j', 980)
  await p.mouse.wheel(0, -175)
  await p.mouse.down({ button: 'middle' })
  await input('q', 220)
  await p.mouse.up({ button: 'middle' })
  await shot('yard')
  await input('a', 735)
  await input('j', 2026)
  await wait(610)
  assert.deepEqual(errors, [])
  console.log(
    'PA voices',
    await p.evaluate(
      () =>
        window.speechSynthesis?.getVoices().filter((v) => v.localService && v.lang.startsWith('en')).length,
    ),
  )
  console.log('HP and status', await p.innerText('#who'), await p.innerText('#status'))
} finally {
  await p.close()
  await video.saveAs('out/Survivor-Hub.webm')
  await video.delete()
  await b.close()
}
