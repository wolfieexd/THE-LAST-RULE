import { DatabaseSync } from 'node:sqlite'
import { randomBytes, createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import {
  profile,
  buy,
  equip,
  item,
  starter,
  settle,
  roomLook,
  cleanName,
  nameError,
  ranking,
  awardFor,
} from './src/progress.js'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, sep, extname } from 'node:path'
import { randomInt } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { create, step } from './src/sim.js'
import { axis, names } from './src/combat.js'
const root = resolve('dist'),
  types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain',
    '.xml': 'application/xml; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.woff': 'font/woff',
  }
const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (path === '/health') {
      res.end('ok')
      return
    }
    let file = resolve(root, path === '/' ? 'index.html' : '.' + path)
    if (!file.startsWith(root + sep) || !types[extname(file)]) throw Error()
    let body = await readFile(file)
    res.setHeader('Content-Type', types[extname(file)])
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})
const rooms = new Map(),
  wss = new WebSocketServer({ server, path: '/match', maxPayload: 1024 })
const send = (s, o) => {
  if (s.readyState === 1 && s.bufferedAmount < 160000) s.send(typeof o === 'string' ? o : JSON.stringify(o))
}
// Rated guests present an opaque server-issued credential. The database holds only its digest.
const sessions = new Set(),
  waiting = new Set()
let db
function persistLocker(s) {
  db.prepare('INSERT OR REPLACE INTO lockers (id, body) VALUES (?,?)').run(
    s.account.id,
    JSON.stringify(s.wallet),
  )
}
function account(s, token, ranked = true) {
  if (!db) {
    const dir = process.env.GAME_DATA || 'data'
    mkdirSync(dir, { recursive: true })
    db = new DatabaseSync(resolve(dir, 'ratings.sqlite'))
    db.exec(
      'CREATE TABLE IF NOT EXISTS ratings (id TEXT PRIMARY KEY, rating INTEGER DEFAULT 1000, played INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, kos INTEGER DEFAULT 0)',
    )
  }
  db.exec('CREATE TABLE IF NOT EXISTS lockers (id TEXT PRIMARY KEY, body TEXT NOT NULL)')
  const digest = (v) => createHash('sha256').update(v).digest('hex')
  const find = (v) => db.prepare('SELECT * FROM ratings WHERE id=?').get(digest(v))
  let a = typeof token === 'string' && token.length === 64 && find(token)
  if (!a) {
    token = randomBytes(32).toString('hex')
    db.prepare('INSERT INTO ratings (id) VALUES (?)').run(digest(token))
    a = find(token)
  }
  if (sessions.has(a.id)) return false
  s.account = a
  sessions.add(a.id)
  const saved = db.prepare('SELECT body FROM lockers WHERE id=?').get(a.id)
  s.wallet = profile(saved ? JSON.parse(saved.body) : {})
  send(s, {
    type: ranked ? 'account' : 'locker',
    token,
    wallet: s.wallet,
    rating: a.rating,
    played: a.played,
    wins: a.wins,
    kos: a.kos,
  })
  return true
}
function record(s, delta, win, kos) {
  const a = s.account
  if (!a || s.scored) return
  s.scored = true
  const next = Math.max(100, a.rating + delta)
  db.prepare('UPDATE ratings SET rating=?,played=played+1,wins=wins+?,kos=kos+? WHERE id=?').run(
    next,
    win,
    kos,
    a.id,
  )
  send(s, {
    type: 'rating',
    delta: next - a.rating,
    rating: next,
    played: a.played + 1,
    wins: a.wins + win,
    kos: a.kos + kos,
  })
}
function finish(r) {
  const order = ranking(r.game)
  for (const s of r.members) {
    const f = r.game.p[s.index],
      pos = order.indexOf(f)
    let points = 0
    for (const a of r.roster)
      if (a.index !== s.index) {
        const expected = 1 / (1 + 10 ** ((a.rating - s.account.rating) / 400))
        points += (a.gone || pos < order.indexOf(r.game.p[a.index]) ? 1 : 0) - expected
      }
    record(s, Math.round((32 * points) / (r.roster.length - 1)), Number(pos === 0), f.kills)
  }
}
setInterval(() => {
  const now = Date.now()
  for (const host of waiting) {
    const members = [host]
    for (const s of waiting) {
      if (s === host) continue
      const spread = now - host.queued > 25000 ? 300 : 150
      if (members.every((a) => Math.abs(a.account.rating - s.account.rating) <= spread)) members.push(s)
      if (members.length === 8) break
    }
    if (members.length < 2 || (members.length < 8 && now - host.queued < 4000)) continue
    const r = {
      code: 'rank-' + randomBytes(8).toString('hex'),
      members,
      ranked: true,
      game: null,
      roster: members.map((s, index) => ({ index, rating: s.account.rating })),
    }
    rooms.set(r.code, r)
    for (const s of members) {
      waiting.delete(s)
      s.room = r
    }
    begin(r)
  }
}, 500)
function lobby(r) {
  for (let s of r.members)
    send(s, {
      type: 'lobby',
      code: r.code,
      host: r.members[0] === s,
      names: r.members.map((q) => q.name || names[q.index]),
      id: s.index,
    })
}
function publish(r) {
  let g = r.game
  const state = JSON.stringify({
    type: 'state',
    game: {
      ...g,
      highlights: g.winner >= 0 ? g.highlights : undefined,
      p: g.p.map(({ intent, ...p }) => p),
      fx: g.fx.filter((f) => g.t - f.t < 24),
    },
  })
  for (let s of r.members) send(s, state)
}
function begin(r) {
  r.game = create(randomInt(2 ** 32), r.members.length)
  r.game.matchId = randomBytes(16).toString('hex')
  r.game.ranked = !!r.ranked
  for (const f of r.game.p) if (f.bot) f.weapon = ['fists', 'club', 'shield', 'baton'][f.i % 4]
  r.members.forEach((s, i) => {
    const p = r.game.p[i]
    p.name = s.name || names[i]
    p.look = s.look
    p.weapon = s.look.weapon
    s.index = i
    s.input = {}
    send(s, { type: 'start', id: i, host: i === 0 })
  })
  publish(r)
}
wss.on('connection', (s) => {
  let start = 0,
    count = 0
  s.on('error', () => s.terminate())
  s.on('close', () => {
    waiting.delete(s)
    if (s.account) sessions.delete(s.account.id)
    const r = s.room
    if (r?.ranked && r.game.winner < 0) {
      r.roster[s.index].gone = true
      record(s, -16, 0, 0)
    }
    if (!r) return
    r.members = r.members.filter((q) => q !== s)
    if (!r.members.length) {
      rooms.delete(r.code)
      return
    }
    if (r.game) {
      r.game.p[s.index].bot = true
      for (let q of r.members) send(q, { type: 'host', host: r.members[0] === q })
    } else {
      r.members.forEach((q, i) => (q.index = i))
      lobby(r)
    }
  })
  s.on('message', (raw) => {
    const now = performance.now()
    if (now - start > 1000) {
      start = now
      count = 0
    }
    if (++count > 95) {
      s.close(1008)
      return
    }
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      return
    }
    if (!data || typeof data !== 'object') return
    const fail = (text) => send(s, { type: 'error', text })
    let r = s.room
    if (waiting.has(s)) return
    if (s.shopping) {
      const it = item(data.id)
      if (!it || !['buy', 'wear'].includes(data.type)) return
      let note = ''
      if (data.type === 'buy') note = buy(s.wallet, it.id) || it.name + ' purchased'
      else {
        const id = s.wallet.look[it.slot] === it.id ? starter[it.slot] : it.id
        note = equip(s.wallet, id) ? 'Online loadout updated' : 'Item unavailable'
      }
      persistLocker(s)
      send(s, { type: 'locker', wallet: s.wallet, note })
      return
    }
    if (!r) {
      if (data.type === 'wallet') {
        if (!account(s, data.token, false)) return fail('Profile already in use')
        s.shopping = true
        return
      }
      if (data.name !== undefined && nameError(data.name)) return fail('Invalid survivor name')
      s.name = cleanName(data.name)

      if (data.type === 'rank') {
        if (!account(s, data.token)) return fail('Already queued on this profile')
        s.look = roomLook(data.look, s.wallet, true)
        s.queued = Date.now()
        waiting.add(s)
        return
      }
      if (data.type === 'create') {
        let code
        do
          code = randomInt(36 ** 5)
            .toString(36)
            .toUpperCase()
            .padStart(5, '0')
        while (rooms.has(code))
        r = { code, members: [], game: null }
        rooms.set(code, r)
      } else if (data.type === 'join' && typeof data.code === 'string') r = rooms.get(data.code.toUpperCase())
      if (!r) return fail('Room not found')
      if (r.ranked || r.game || r.members.length >= 8) return fail('Room is full or playing')
      if (!account(s, data.token, false)) {
        if (!r.members.length) rooms.delete(r.code)
        return fail('Profile already in use')
      }
      s.look = roomLook(data.look, s.wallet)
      s.index = r.members.length
      s.room = r
      r.members.push(s)
      lobby(r)
      return
    }
    if (data.type === 'start' && !r.ranked && s === r.members[0] && (!r.game || r.game.winner >= 0)) {
      begin(r)
      return
    }
    if (data.type !== 'input' || !r.game || r.game.winner >= 0 || !r.game.p[s.index]?.hp) return
    const u = {}
    for (let key of ['x', 'z', 'ax', 'az']) u[key] = axis(data[key])
    for (let key of ['light', 'grab', 'dash', 'use'])
      u[key] = data[key] === true || (!!s.input?.[key] && ['dash', 'grab', 'use'].includes(key))
    s.input = u
    s.last = now
  })
})
let then = performance.now(),
  acc = 0
setInterval(() => {
  const now = performance.now()
  acc += Math.min(now - then, 250)
  then = now
  while (acc >= 1000 / 60) {
    acc -= 1000 / 60
    for (const r of rooms.values()) {
      if (!r.game || r.game.winner >= 0) continue
      let actions = []
      for (let s of r.members) if (now - s.last < 350) actions[s.index] = s.input
      step(r.game, actions)
      if (r.game.winner >= 0) {
        r.game.awards = r.game.p.map((f) => (f.bot ? null : awardFor(f, Number(f.i === r.game.winner))))
        for (const s of r.members) {
          settle(s.wallet, r.game, s.index, r.game.matchId)
          persistLocker(s)
        }
        if (r.ranked) finish(r)
      }
      for (let s of r.members) s.input.dash = s.input.grab = s.input.use = false
      if (r.game.t % 3 === 0 || r.game.winner !== -1) publish(r)
    }
  }
}, 6)
const port = Number(process.env.PORT || 4173),
  host = process.env.HOST || '127.0.0.1'
server.listen(port, host, () => console.log('The Last Rule · http://' + host + ':' + port))
