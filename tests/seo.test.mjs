import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import config from '../vite.config.js'

async function render(site) {
  const previous = process.env.SITE_URL
  let options
  try {
    if (site === undefined) delete process.env.SITE_URL
    else process.env.SITE_URL = site
    options = config({ mode: 'production' })
  } finally {
    if (previous === undefined) delete process.env.SITE_URL
    else process.env.SITE_URL = previous
  }
  const { output } = await build({
    ...options,
    configFile: false,
    logLevel: 'error',
    build: { ...options.build, write: false },
  })
  const get = (name) => output.find((f) => f.fileName === name)?.source
  const html = get('index.html')
  const json = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1])
  assert.match(html.slice(0, 512), /<meta charset="utf-8"/)
  assert.ok(html.includes('<meta name="description" content="' + json.description + '">'))
  assert.match(html, /<title>The Last Rule: No Mercy \| Free 3D Survival Browser Game<\/title>/)
  assert.match(html, /<noscript>[\s\S]*How to survive the Yard/)
  assert.equal(json['@type'], 'VideoGame')
  assert.equal(json.playMode, 'SinglePlayer')
  assert.ok(html.includes('property="og:image" content="' + json.image + '"'))
  assert.ok(html.includes('name="twitter:image" content="' + json.image + '"'))
  return { html, json, robots: get('robots.txt'), sitemap: get('sitemap.xml') }
}

test('default production build identifies the public game on Vercel', async () => {
  const url = 'https://the-last-rule.vercel.app/'
  const { html, json, robots, sitemap } = await render()
  assert.equal(json.url, url)
  assert.equal(json.image, url + 'the-last-rule-no-mercy.jpg')
  assert.ok(html.includes('property="og:url" content="' + url + '"'))
  assert.ok(html.includes('rel="canonical" href="' + url + '"'))
  assert.ok(robots.includes('Sitemap: ' + url + 'sitemap.xml'))
  assert.ok(sitemap.includes('<loc>' + url + '</loc>'))
})
test('portable build omits invented deployment URLs', async () => {
  const { html, json, robots, sitemap } = await render('')
  assert.equal(json.url, undefined)
  assert.equal(json.image, './the-last-rule-no-mercy.jpg')
  assert.doesNotMatch(html, /canonical|og:url|localhost|127\.0\.0\.1/)
  assert.equal(robots, 'User-agent: *\nAllow: /\n')
  assert.equal(sitemap, undefined)
})
test('public build shares one canonical directory across search, cards and sitemap', async () => {
  const url = 'https://example.org/games/last-rule/'
  const { html, json, robots, sitemap } = await render(url.slice(0, -1))
  assert.equal(json.url, url)
  assert.equal(json.image, url + 'the-last-rule-no-mercy.jpg')
  assert.ok(html.includes('property="og:url" content="' + url + '"'))
  assert.ok(html.includes('rel="canonical" href="' + url + '"'))
  assert.ok(robots.includes('Sitemap: ' + url + 'sitemap.xml'))
  assert.ok(sitemap.includes('<loc>' + url + '</loc>'))
})
test('a local preview, login or query cannot become canonical', async () => {
  for (const site of [
    'http://localhost:4173',
    'https://127.0.0.1',
    'https://name@example.org',
    'https://example.org/?seed=42',
  ])
    await assert.rejects(render(site), /SITE_URL/)
})
