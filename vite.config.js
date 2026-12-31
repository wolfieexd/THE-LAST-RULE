import { loadEnv } from 'vite'

const name = 'The Last Rule: No Mercy'
const description =
  'Play The Last Rule: No Mercy free in your browser. Fight seven AI rivals, shove them out of the shrinking ring and get inside before the siren.'
const cover = 'the-last-rule-no-mercy.jpg'
const alt = 'The Last Rule: No Mercy title screen with contestant 01 in the industrial yard'

function publicUrl(value) {
  if (!value) return
  const url = new URL(value)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    /(^|\.)(localhost|local)$|^127\.|^0\.0\.0\.0$|^\[::1\]$/i.test(url.hostname)
  )
    throw Error('SITE_URL must be a public HTTPS directory URL without credentials, query or fragment.')
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  return url.href
}

export default ({ mode }) => {
  // Static crawlers must see final metadata without running the WebGL client.
  const configured = loadEnv(mode, process.cwd(), 'SITE_URL').SITE_URL
  const url = publicUrl(configured ?? (mode === 'production' ? 'https://the-last-rule.vercel.app/' : undefined))
  const image = url ? new URL(cover, url).href : './' + cover
  const game = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name,
    description,
    url,
    image,
    inLanguage: 'en',
    genre: ['Action', 'Survival', 'Brawler'],
    gamePlatform: 'Web browser',
    applicationCategory: 'GameApplication',
    operatingSystem: 'Any desktop OS with a WebGL 2 browser',
    playMode: mode === 'multiplayer' ? ['SinglePlayer', 'MultiPlayer'] : 'SinglePlayer',
    isAccessibleForFree: true,
  }
  return {
    base: './',
    build: { chunkSizeWarningLimit: 700 },
    plugins: [
      {
        name: 'game-search-metadata',
        transformIndexHtml() {
          const tags = [
            ['description', description],
            ['robots', 'index, follow, max-image-preview:large'],
            ['og:type', 'website'],
            ['og:title', name],
            ['og:description', description],
            ['og:image', image],
            ['og:image:width', '1366'],
            ['og:image:height', '768'],
            ['og:image:alt', alt],
            ['twitter:card', 'summary_large_image'],
            ['twitter:title', name],
            ['twitter:description', description],
            ['twitter:image', image],
            ['twitter:image:alt', alt],
          ]
          if (url) tags.push(['og:url', url])
          return [
            ...tags.map(([key, content]) => ({
              tag: 'meta',
              attrs: { [key.startsWith('og:') ? 'property' : 'name']: key, content },
            })),
            ...(url ? [{ tag: 'link', attrs: { rel: 'canonical', href: url } }] : []),
            {
              tag: 'script',
              attrs: { type: 'application/ld+json' },
              children: JSON.stringify(game).replaceAll('<', '\\u003c'),
            },
          ].map((tag) => ({ ...tag, injectTo: 'head' }))
        },
        generateBundle() {
          const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source })
          emit('robots.txt', 'User-agent: *\nAllow: /\n' + (url ? 'Sitemap: ' + url + 'sitemap.xml\n' : ''))
          if (url)
            emit(
              'sitemap.xml',
              '<?xml version="1.0" encoding="UTF-8"?>\n' +
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' +
                url.replaceAll('&', '&amp;') +
                '</loc></url>\n</urlset>\n',
            )
        },
      },
    ],
  }
}
