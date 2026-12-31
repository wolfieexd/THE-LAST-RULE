// Usage: node tests/endurance-report.mjs out/endurance-<timestamp>
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const dir = process.argv[2]
const log = (await readFile(join(dir, 'events.jsonl'), 'utf8'))
  .trim()
  .split(/\r?\n/)
  .map((l) => JSON.parse(l))
const run = log[0],
  end = log.at(-1)
const rows = log.filter((r) => r.type === 'match'),
  pulses = log.filter((r) => r.type === 'pulse')
const num = (x) => (Number.isFinite(x) ? +x.toFixed(3) : null)
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
const median = (arr) => {
  const a = arr.slice().sort((a, b) => a - b)
  return (a[Math.floor(a.length / 2)] + a[Math.ceil(a.length / 2) - 1]) / 2
}
function spread(arr) {
  const a = arr.filter(Number.isFinite)
  return {
    samples: a.length,
    min: num(Math.min(...a)),
    max: num(Math.max(...a)),
    median: num(median(a)),
    mean: num(mean(a)),
  }
}
function frames(rows, tags = ['play', 'watch', 'break']) {
  const h = new Map()
  let n = 0,
    ms = 0,
    worst = 0,
    over50 = 0,
    over100 = 0
  for (const row of rows)
    for (const tag of tags) {
      const g = row.groups[tag]
      if (!g) continue
      n += g.n
      ms += g.ms
      over50 += g.over50
      over100 += g.over100
      worst = Math.max(worst, g.worst)
      for (const [k, v] of Object.entries(g.hist)) h.set(Number(k), (h.get(Number(k)) || 0) + v)
    }
  const entries = Array.from(h).sort(([a], [b]) => a - b)
  const pct = (q) => {
    let c = 0
    for (const [k, v] of entries) {
      c += v
      if (c >= n * q) return k / 10
    }
    return null
  }
  return {
    n,
    seconds: num(ms / 1000),
    fps: num((n * 1000) / ms),
    p50: pct(0.5),
    p95: pct(0.95),
    p99: pct(0.99),
    worst: num(worst),
    over50,
    over100,
    percentOver50: num((100 * over50) / n),
  }
}
function proc(r, tag, key = 'private') {
  if (!Array.isArray(r.proc)) return NaN
  const list = r.proc.filter((p) => !tag || p.type === tag)
  return list.length ? list.reduce((s, p) => s + p[key], 0) : NaN
}
const field = {
  gcHeap: (r) => r.after.used,
  preHeap: (r) => r.before.used,
  backing: (r) => r.after.backing,
  embedder: (r) => r.after.embedder,
  nodes: (r) => r.dom.nodes,
  listeners: (r) => r.dom.jsEventListeners,
  docs: (r) => r.dom.documents,
  geo: (r) => +r.render.match(/(\d+) geo/)?.[1],
  textures: (r) => +r.render.match(/(\d+) tex/)?.[1],
  private: (r) => proc(r),
  renderer: (r) => proc(r, 'renderer'),
  gpu: (r) => proc(r, 'GPU'),
  browser: (r) => proc(r, 'browser'),
  workingSetSum: (r) => proc(r, null, 'working'),
}
const windowStats = (a) => ({
  range: [a.at(0)?.match, a.at(-1)?.match],
  all: frames(a),
  play: frames(a, ['play']),
  watch: frames(a, ['watch']),
  break: frames(a, ['break']),
  ...Object.fromEntries(Object.entries(field).map(([k, f]) => [k, spread(a.map(f))])),
})
const report = {
  start: run,
  latest: end.utc,
  complete: end.type === 'complete' && end.activeSec >= run.target,
  wallSeconds: num((Date.parse(end.utc) - Date.parse(run.utc)) / 1000),
  matches: rows.length,
  distinctSeeds: new Set(rows.map((r) => r.seed)).size,
  matchSeconds: spread(rows.map((r) => r.seconds)),
  gaps: rows.flatMap((r) => r.gaps),
  pauses: rows.reduce((s, r) => s + r.pauses, 0),
  lost: rows.reduce((s, r) => s + r.lost, 0),
  errors: end.errors,
  events: end.events,
  failure: end.error,
  lastRewards: [rows.at(-1)?.xp, rows.at(-1)?.credits],
  naturalHeap: spread(pulses.map((r) => r.heap.used)),
  all: windowStats(rows),
  first: windowStats(rows.slice(0, 10)),
  warm: windowStats(rows.slice(10, 20)),
  last: windowStats(rows.slice(-10)),
  blocks: Array.from({ length: Math.floor(rows.length / 10) }, (_, i) =>
    windowStats(rows.slice(i * 10, (i + 1) * 10)),
  ),
  slowest: rows
    .map((r) => ({ match: r.match, ...frames([r]) }))
    .sort((a, b) => a.fps - b.fps)
    .slice(0, 5),
}
await writeFile(join(dir, 'summary.json'), JSON.stringify(report, null, 2))
console.log(
  JSON.stringify({
    complete: report.complete,
    matches: rows.length,
    latest: report.latest,
    frames: report.all.all,
    gaps: report.gaps.length,
    pauses: report.pauses,
    first: lastMetrics(report.first),
    warm: lastMetrics(report.warm),
    last: lastMetrics(report.last),
    errors: report.errors,
    failure: report.failure,
  }),
)
function lastMetrics(a) {
  return [
    a.all.fps,
    a.gcHeap.median,
    a.private.median,
    a.gpu.median,
    a.renderer.median,
    a.nodes.median,
    a.listeners.median,
    a.geo.median,
    a.textures.median,
  ]
}
