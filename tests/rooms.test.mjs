import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { WebSocket } from 'ws'
test('room host, eight slots, bounded input, damage authority, identical snapshots and disconnect', async () => {
  let server = spawn(process.execPath, ['server.mjs'], {
      env: { ...process.env, PORT: '45173' },
      windowsHide: true,
    }),
    clients = []
  try {
    await new Promise((ok, no) => {
      server.stdout.once('data', ok)
      server.once('exit', () => no(Error('Server failed')))
    })
    async function join(msg) {
      let s = new WebSocket('ws://127.0.0.1:45173/match'),
        messages = []
      s.on('message', (v) => messages.push(JSON.parse(v)))
      clients.push(s)
      await new Promise((ok) => s.once('open', ok))
      function send(m) {
        s.send(JSON.stringify(m))
      }
      async function find(f) {
        for (let i = 0; i < 320; i++) {
          let hit = messages.find(f)
          if (hit) return hit
          await new Promise((ok) => setTimeout(ok, 15))
        }
        throw Error('Missing frame')
      }
      send(msg)
      return { s, send, find, messages }
    }
    let a = await join({ type: 'create' }),
      code = (await a.find((o) => o.type === 'lobby')).code
    let guests = []
    for (let i = 1; i < 8; i++) {
      let c = await join({ type: 'join', code })
      guests.push(c)
      assert.equal((await c.find((o) => o.type === 'lobby')).id, i)
    }
    let full = await join({ type: 'join', code })
    await full.find((o) => o.type === 'error')
    let b = guests[0]
    b.send({ type: 'start' })
    await new Promise((ok) => setTimeout(ok, 90))
    assert.equal(
      a.messages.some((o) => o.type === 'state'),
      false,
    )
    a.send({ type: 'start', winner: 0, seed: 9 })
    const match = await a.find((o) => o.type === 'state')
    assert.equal(match.game.winner, -1)
    const first = await b.find((o) => o.type === 'state')
    assert.deepEqual(first, match)
    await a.find((o) => o.type === 'state' && o.game.t >= 0)
    for (let i = 0; i < 5; i++)
      a.send({
        type: 'input',
        x: 999,
        z: -999,
        ax: 'none',
        winner: 0,
        light: true,
        kills: 50,
        damage: 200,
        target: 1,
        dash: true,
        cd: 0,
        hp: 1000,
      })
    let frame = (await a.find((o) => o.type === 'state' && o.game.t >= 18)).game
    assert.equal(frame.winner, -1)
    assert.ok(frame.p.every((p) => p.stamina <= 100 && p.hp === 100 && p.kills === 0))
    assert.ok(frame.p[0].dcd > 40 && Math.hypot(frame.p[0].x, frame.p[0].z - 10) < 6)
    a.s.close()
    await b.find((o) => o.type === 'host' && o.host)
    await b.find((o) => o.type === 'state' && o.game.p[0].bot)
  } finally {
    clients.forEach((s) => s.terminate())
    server.kill()
  }
})
