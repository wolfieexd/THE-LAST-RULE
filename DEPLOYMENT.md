# Deployment

## Solo static build

Use Node.js 22.14 or newer. Run npm ci and npm run build. Serve the contents of dist or The-Last-Rule-web.zip from an HTTP(S) document root. Fonts and art are local. Opening the HTML via file:// is unsupported. No login or API key is required. A static host by itself does not provide rooms.

## Search and link previews

The production build defaults to [the public game](https://the-last-rule.vercel.app/). To target another host, set `SITE_URL` to the final HTTPS directory including any hosting subpath in the build environment. To build without a canonical URL or sitemap, set `SITE_URL` to an empty string. For local builds you can put it in an ignored `.env.production.local` file. For Docker pass `--build-arg SITE_URL` from the configured environment.

Run `npm run build` again when the public address changes. This sets the canonical URL, absolute social image URLs, VideoGame URL and sitemap.xml. Serve the whole output directory. For subpath hosting, add the full sitemap URL to the domain's root robots.txt as well. Check the published HTML, preview JPEG and sitemap before submitting the sitemap to search engines.

## Optional WebSocket rooms

To enable the preserved multiplayer UI, use `npm.cmd run build -- --mode multiplayer` before starting the Node host. The default static build excludes matchmaking and rooms.

Use npm start after the build. This serves the frontend and /match upgrades on the same port. Set HOST to 0.0.0.0 on the intended server, and set PORT to the service port. The default bind is loopback on 4173. GET /health returns ok. For a separate static site, set VITE_ROOM_URL to the full wss:// address including /match before building.

The included Dockerfile packages the static build, production dependencies and shared simulation. A local example follows.

```sh
docker build --build-arg GAME_MODE=multiplayer -t the-last-rule .
docker run --rm -v last-rule-ratings:/app/data -p 127.0.0.1:4173:4173 the-last-rule
```

Keep a single running instance for the in-memory room map. Use an HTTPS reverse proxy supporting WebSocket upgrade, apply rate and connection limits at the edge, and set an idle timeout longer than a match. A room code is an invitation that grants guest access. Restarting the service clears active rooms and queues. Ranked guest records persist separately in data/ratings.sqlite. Set GAME_DATA to choose another writable directory. Back up this directory when moving servers. Keep it outside the static web root. Node 22.14 ships the SQLite module with an experimental warning. The supplied archives exclude runtime credentials and databases.

Ranked visitors receive an anonymous bearer credential. The browser keeps it locally, and the server stores a digest. Use TLS for any remote server. Anonymous guests can create new identities by clearing site data. Public leagues would need identity recovery, moderation and abuse controls.

The server chooses one unsigned 32-bit seed for all clients per start. It validates room membership, hosting authority, movement axes and action flags. The 60 Hz server simulates all contacts, survival checks, rewrites and eliminations. Snapshots are emitted at 20 Hz. The client blends remote positions and briefly extrapolates the local camera target. Input expires after 350 ms. Over 95 messages per second closes the connection, and individual payloads are capped at 1,024 bytes.

## Before public release

Test the HTTPS URL in a clean signed-out browser. Check a solo match and rematch. For the optional network edition, join the same code on another device, verify clocks, exercise the Rewriter, compare standings and rematch. Test disconnects, latency and proxy limits. The included verification was local. This package has no public deployment or hosted uptime guarantee.
