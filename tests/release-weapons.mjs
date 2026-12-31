import { pathToFileURL } from 'node:url'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { create, step } from '../src/sim.js'
import { weapons } from '../src/progress.js'
export async function runKits(file, seeds) {
  const ids = Object.keys(weapons)
  const kits = Object.fromEntries(
    ids.map((id) => [
      id,
      { starts: 0, wins: 0, kills: 0, damage: 0, defenses: 0, swings: 0, hits: 0, blocked: 0 },
    ]),
  )
  const matches = []
  for (let i = 1; i <= seeds; i++) {
    for (let turn = 0; turn < 4; turn++) {
      const seed = Math.imul(i, 2246822519) >>> 0
      const g = create(seed, 0, 1)
      for (const p of g.p) p.weapon = ids[(p.i + turn) % 4]
      while (g.t < 240 * 60 && g.winner < 0) {
        const previous = g.seq
        step(g)
        for (let i = g.fx.length - 1; i >= 0 && g.fx[i].id > previous; i--) {
          const e = g.fx[i]
          if (e.type === 'hit') kits[g.p[e.target].weapon].hits++
          if (e.type === 'block') kits[g.p[e.target].weapon].blocked++
        }
      }
      assert.ok(g.winner >= 0)
      for (const p of g.p) {
        const n = kits[p.weapon]
        n.starts++
        n.swings += p.serial
        n.wins += Number(p.i === g.winner)
        n.kills += p.kills
        n.damage += p.dmg
        n.defenses += p.defenses
      }
      matches.push({ seed, turn, seconds: g.t / 60, winner: g.p[g.winner].weapon })
    }
  }
  await mkdir('out', { recursive: true })
  await writeFile(file, JSON.stringify({ kits, matches }, null, 2))
  console.log(kits)
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await runKits('out/release-weapons.json', 20)
