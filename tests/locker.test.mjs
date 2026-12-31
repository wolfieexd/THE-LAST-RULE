import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdtemp, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WebSocket } from 'ws'

test(
  'online wallet ignores forged balances, charges once and filters private loadouts',
  { timeout: 20000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'last-rule-'))
    let child
    const clients = []
    async function start() {
      child = spawn(process.execPath, ['server.mjs'], {
        env: { ...process.env, PORT: '45175', GAME_DATA: dir },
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
      const s = new WebSocket('ws://127.0.0.1:45175/match')
      clients.push(s)
      await once(s, 'open')
      const next = once(s, 'message')
      s.send(
        JSON.stringify({
          type: 'wallet',
          xp: 7777,
          credits: 99999,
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
      const a = await connect({})
      assert.equal(a.packet.wallet.xp, 0)
      const token = a.packet.token
      async function act(s, type, id) {
        const response = once(s, 'message')
        s.send(JSON.stringify({ type, id, xp: 5000, credits: 9999, owned: [id] }))
        return JSON.parse((await response)[0]).wallet
      }
      assert.equal((await act(a.s, 'buy', 'athlete')).owned.includes('athlete'), false)
      assert.equal((await act(a.s, 'wear', 'champion')).look.outfit, 'bomber')
      await stop()
      const db = new DatabaseSync(join(dir, 'ratings.sqlite'))
      try {
        db.prepare('UPDATE lockers SET body=?').run(
          JSON.stringify({ ...a.packet.wallet, xp: 100, credits: 40 }),
        )
      } finally {
        db.close()
      }
      await start()
      const b = await connect({ token })
      assert.equal((await act(b.s, 'buy', 'athlete')).credits, 5)
      assert.equal((await act(b.s, 'buy', 'athlete')).credits, 5)
      assert.equal((await act(b.s, 'wear', 'athlete')).look.outfit, 'athlete')
      await stop()
      await start()
      const c = await connect({ token, type: 'create', look: { weapon: 'club', outfit: 'champion' } })
      assert.equal(c.packet.wallet.credits, 5)
      const state = new Promise((resolve) =>
        c.s.on('message', (raw) => {
          const o = JSON.parse(raw)
          if (o.type === 'state') resolve(o.game)
        }),
      )
      c.s.send(JSON.stringify({ type: 'start' }))
      const f = (await state).p[0]
      assert.equal(f.weapon, 'fists')
      assert.equal(f.look.outfit, 'athlete')
    } finally {
      await stop()
      await unlink(join(dir, 'ratings.sqlite')).catch(() => {})
      await rmdir(dir)
    }
  },
)
