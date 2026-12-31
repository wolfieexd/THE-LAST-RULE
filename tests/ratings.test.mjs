import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdtemp, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WebSocket } from 'ws'

test(
  'server rejects forged guest stats, normalizes kits and persists rated outcomes across restarts',
  { timeout: 20000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'last-rule-'))
    let child
    const clients = []
    async function start() {
      child = spawn(process.execPath, ['server.mjs'], {
        env: { ...process.env, PORT: '45174', GAME_DATA: dir },
        windowsHide: true,
      })
      await once(child.stdout, 'data')
    }
    async function stop() {
      for (const c of clients) c.terminate()
      if (child?.exitCode === null && !child.killed) {
        const done = once(child, 'exit')
        child.kill()
        await done
      }
    }
    async function connect(data) {
      const s = new WebSocket('ws://127.0.0.1:45174/match')
      clients.push(s)
      await once(s, 'open')
      const next = once(s, 'message')
      s.send(
        JSON.stringify({
          type: 'rank',
          name: 'Falcon',
          rating: 9999,
          wins: 88,
          look: { weapon: 'unlisted' },
          ...data,
        }),
      )
      return { s, packet: JSON.parse((await next)[0]) }
    }
    try {
      await start()
      assert.equal((await connect({ name: '<invalid>' })).packet.type, 'error')
      const a = await connect({})
      assert.equal(a.packet.rating, 1000)
      assert.equal(a.packet.wins, 0)
      assert.equal((await connect({ token: a.packet.token })).packet.type, 'error')
      const ready = new Promise((ok) =>
        a.s.on('message', (v) => {
          const m = JSON.parse(v)
          if (m.type === 'state') ok(m.game)
        }),
      )
      const opponent = await connect({ name: 'Fox', look: { weapon: 'shield' } })
      const g = await ready
      assert.ok(g.ranked)
      assert.equal(g.p[0].weapon, 'fists')
      assert.equal(g.p[1].weapon, 'shield')
      assert.ok(g.p.every((f) => f.hp === 100 && f.stamina === 100))
      const departed = new Promise((resolve) =>
          opponent.s.on('message', (msg) => {
            if (JSON.parse(msg).type === 'host') resolve()
          }),
        ),
        closed = once(a.s, 'close')
      a.s.close()
      await departed
      await closed
      await stop()
      await start()
      const again = await connect({ token: a.packet.token })
      assert.equal(again.packet.rating, 984)
      assert.equal(again.packet.played, 1)
      assert.equal(again.packet.wins, 0)
    } finally {
      await stop()
      await unlink(join(dir, 'ratings.sqlite')).catch(() => {})
      await unlink(join(dir, 'ratings.sqlite-journal')).catch(() => {})
      await rmdir(dir)
    }
  },
)
