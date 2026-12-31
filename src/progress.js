export const weapons = {
  fists: {
    name: 'Bare fists',
    damage: 5,
    wind: 8,
    range: 2.43,
    stamina: 15,
    power: 12,
    cd: 28,
    info: 'Quick alternating jabs. Dodge sideways or stay beyond reach.',
  },
  club: {
    name: 'Wooden club',
    damage: 8,
    wind: 17,
    range: 2.88,
    stamina: 26,
    power: 18,
    cd: 49,
    info: 'Slow overhead swing. Dodge the windup and punish the recovery.',
  },
  shield: {
    name: 'Defensive shield',
    damage: 4,
    wind: 11,
    range: 2.22,
    stamina: 17,
    power: 15,
    cd: 34,
    info: 'Bash and brace. Facing a hit while ready spends 10 stamina to block most damage. Grabs and flanks beat it.',
  },
  baton: {
    name: 'Metal baton',
    damage: 4,
    wind: 6,
    range: 2.65,
    stamina: 14,
    power: 8,
    cd: 24,
    info: 'Fast cross-body strikes with light knockback. Close the gap with a grab.',
  },
}
/** @type {Record<string, [string,number,number,number,number,number]>} */
export const costumes = {
  rookie: ['Rookie', 0, 0, 4, 2, 1],
  street: ['Street Fighter', 0, 0, 1, 4, 1],
  worker: ['Scrapyard Worker', 0, 0, 0, 3, 0],
  athlete: ['Arena Athlete', 2, 35, 7, 2, 1],
  underground: ['Underground Contender', 3, 55, 5, 1, 2],
  veteran: ['Survival Veteran', 5, 80, 3, 3, 0],
  champion: ['Champion', 8, 120, 1, 4, 2],
  stealth: ['Stealth Runner', 4, 70, 6, 4, 2],
}
/** @typedef {[string, number, number, string?, string?]} CatalogRow */
/** @type {CatalogRow[]} */
const rows = [
  ...Object.entries(costumes)
    .filter(([, c]) => c[1])
    .map(([id, [name, lv, cost]]) => /** @type {CatalogRow} */ ([id, lv, cost, name, 'outfit'])),
  ['club', 2, 40],
  ['shield', 3, 75],
  ['baton', 5, 100],
  ['gloves', 2, 35, 'Rivet gloves', 'gloves'],
  ['vest', 3, 55, 'Pit crew vest', 'outfit'],
  ['goggles', 4, 65, 'Welding goggles', 'accessory'],
  ['coat', 6, 90, 'Marshal jacket', 'outfit'],
  ['wraps', 7, 110, 'Signal wraps', 'gloves'],
  ['mask', 8, 125, 'Dust mask', 'accessory'],
  ['warden', 10, 150, 'Warden harness', 'outfit'],
  ['visor', 12, 165, 'Brass visor', 'accessory'],
]
export const catalogItems = rows.map(([id, level, cost, name, slot]) => ({
  id,
  level,
  cost,
  name: name || weapons[id].name,
  slot: slot || 'weapon',
}))
export const item = (id) => catalogItems.find((a) => a.id === id)
export const options = {
  presentation: ['Masculine', 'Feminine', 'Neutral / androgynous'],
  eyes: ['Focused', 'Wide', 'Narrow', 'Angled'],
  hairColor: ['#30211b', '#160f0d', '#79422a', '#a98a54', '#a44629', '#a99d89', '#49333c'],
  headwear: ['None', 'Watch cap', 'Crew cap', 'Work helmet', 'Bandana'],
  shoes: ['Work boots', 'Sneakers', 'Tactical boots'],
  body: ['Standard', 'Stocky', 'Lean'],
  hair: ['Short', 'Crop', 'Ponytail', 'Swept', 'Braids'],
  face: ['Scar & stubble', 'Clean', 'Scar', 'Stubble'],
  skin: ['#633b29', '#834830', '#b97550', '#d59568', '#eebc94', '#f3d2b8'],
  color: ['#c25322', '#8d3027', '#bf9130', '#486660', '#3b617c', '#756080', '#44423d', '#d6ccae'],
  pants: ['#384039', '#352c2a', '#33404a', '#755d47', '#282629'],
}
export const starter = {
  presentation: 2,
  eyes: 0,
  hairColor: 0,
  headwear: 1,
  shoes: 0,
  body: 0,
  hair: 0,
  face: 0,
  skin: 2,
  color: 0,
  pants: 0,
  outfit: 'bomber',
  accessory: 'scarf',
  gloves: 'plain',
  weapon: 'fists',
}
export const basic = {
  outfit: ['bomber', 'workshirt', 'rookie', 'street', 'worker'],
  accessory: ['none', 'scarf', 'earpiece'],
  gloves: ['plain'],
  weapon: ['fists'],
}
export const cleanName = (v) => (typeof v === 'string' ? v.normalize('NFKC').trim().replace(/ +/g, ' ') : '')
export function nameError(input) {
  const s = cleanName(input)
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{1,15}$/u.test(s))
    return 'Use 2–16 letters or numbers. Spaces, hyphens and underscores are allowed.'
  const key = s
    .toLowerCase()
    .normalize('NFD')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z]/g, '')
  if (/fuck|shit|bitch|cunt|nigg[ae]|fagg|asshole|rape|naz[iy]|hitler|^admin$|^thehost$/.test(key))
    return 'Please choose a different name.'
  return ''
}
export function appearance(raw, owned = null) {
  let a = { ...starter }
  if (raw?.headwear === undefined && Number.isInteger(raw?.hair)) {
    a.headwear = raw.hair === 4 ? 2 : raw.hair === 0 ? 1 : 0
    if (raw.hair === 4) raw = { ...raw, hair: 1 }
  }
  for (let [k, list] of Object.entries(options))
    if (Number.isInteger(raw?.[k]) && list[raw[k]] !== undefined) a[k] = raw[k]
  for (let [k, ids] of Object.entries(basic)) {
    const v = raw?.[k]
    if (ids.includes(v) || (item(v)?.slot === k && (!owned || owned.includes(v)))) a[k] = v
  }
  return a
}
const number = (v) => (Number.isSafeInteger(v) && v >= 0 ? Math.min(v, 1e8) : 0)
export const challenges = [
  'Win with bare fists',
  'Survive a siren',
  'Win without taking damage',
  'Defend twice',
  'Earn two eliminations',
  'Beat your best survival time',
]
export function profile(raw = {}, legacy = {}) {
  raw = raw || {}
  const owned = catalogItems
    .filter(
      (i) =>
        Array.isArray(raw.owned) &&
        raw.owned.includes(i.id) &&
        level(number(raw.xp ?? legacy.xp)).lv >= i.level,
    )
    .map((i) => i.id)
  let p = {
    version: 1,
    previousVictor: !nameError(raw.previousVictor) ? cleanName(raw.previousVictor) : '',
    rival: !nameError(raw.rival) ? cleanName(raw.rival) : '',
    medals: challenges.map((_, i) => number(raw.medals?.[i])),
    name: !nameError(raw.name) ? cleanName(raw.name) : '',
    owned,
    look: appearance(raw.look, owned),
    recent: Array.isArray(raw.recent)
      ? raw.recent.filter((x) => Number.isInteger(x) && x > 0 && x <= 8).slice(-5)
      : [],
    receipts: Array.isArray(raw.receipts) ? raw.receipts.filter((k) => typeof k === 'string').slice(-32) : [],
    last: typeof raw.last === 'string' ? raw.last : '',
  }
  for (let k of [
    'streak',
    'rivalWins',
    'comebacks',
    'xp',
    'credits',
    'matches',
    'wins',
    'kills',
    'rounds',
    'entered',
    'best',
    'bestKO',
    'bestDamage',
    'podium',
    'defenses',
    'rewrites',
  ])
    p[k] = number(raw[k] ?? legacy[k])
  return p
}
export const curve = { base: 70, step: 18, max: 260 }
export function level(xp, c = curve) {
  let lv = 1,
    need = c.base
  while (xp >= need && need < c.max) {
    xp -= need
    lv++
    need = Math.min(c.max, need + c.step)
  }
  if (xp >= need) {
    lv += Math.floor(xp / need)
    xp %= need
  }
  return { lv, xp, need }
}
export function difficulty(p) {
  const { lv } = level(p.xp),
    form = p.recent.reduce((sum, n) => sum + 4.5 - n, 0) / Math.max(1, p.recent.length)
  return Math.max(0, Math.min(2, (lv < 3 ? 0 : lv < 8 ? 1 : 2) + (form > 1.4 ? 1 : form < -1.35 ? -1 : 0)))
}
export function buy(p, id) {
  let i = item(id)
  if (!i) return 'Unknown item'
  if (p.owned.includes(id)) return 'Already owned'
  if (level(p.xp).lv < i.level) return 'Requires level ' + i.level
  if (p.credits < i.cost) return 'Need ' + (i.cost - p.credits) + ' more credits'
  p.credits -= i.cost
  p.owned.push(id)
  return ''
}
export function dress(look, id) {
  const c = costumes[id]
  return c ? { ...look, outfit: id, color: c[3], pants: c[4], shoes: c[5] } : { ...look, outfit: id }
}
export function equip(p, id) {
  const slot = item(id)?.slot || Object.keys(basic).find((k) => basic[k].includes(id))
  if (!slot || (!basic[slot].includes(id) && (!p.owned.includes(id) || level(p.xp).lv < item(id).level)))
    return false
  if (slot === 'outfit') p.look = dress(p.look, id)
  else p.look[slot] = id
  return true
}
export const ranking = (g) =>
  [...g.p].sort(
    (a, b) => (b.hp ? Infinity : b.death) - (a.hp ? Infinity : a.death) || b.dmg - a.dmg || b.kills - a.kills,
  )
export function awardFor(f, win) {
  const active = f.active >= 60 || f.dmg > 0 || f.defenses > 0 || f.writes > 0
  const breakdown = active
    ? {
        Completed: 70,
        Survival: Math.min(f.rounds, 3) * 20,
        Victory: win * 45,
        Eliminations: Math.min(f.kills, 7) * 13,
        Defense: Math.min(f.defenses, 4) * 6,
        'Ring control': Math.min(f.objectives, 3) * 10,
        Rewriter: Math.min(f.writes, 3) * 14,
      }
    : {}
  const xp = Object.values(breakdown).reduce((a, b) => a + b, 0),
    credits = active ? 40 + Math.floor((xp - 70) / 4) : 0
  return { xp, credits, breakdown }
}
export function settle(p, g, id, key) {
  const f = g.p[id]
  if (!key || g.practice || p.last === key || p.receipts.includes(key) || g.winner < 0 || !f || f.bot)
    return null
  const place = ranking(g).indexOf(f) + 1,
    win = Number(g.winner === id),
    before = level(p.xp)
  const { xp, credits, breakdown } = g.awards?.[id] ?? awardFor(f, win)
  const time = Math.ceil((f.death < 0 ? g.t : f.death) / 60)
  const earned = []
  const checks = [
    win && f.weapon === 'fists',
    f.checks > 0,
    win && f.taken === 0,
    f.defenses >= 2,
    f.kills >= 2,
    p.best > 0 && time > p.best,
  ]
  if (xp)
    checks.forEach((yes, i) => {
      if (yes) {
        p.medals[i]++
        earned.push(challenges[i])
      }
    })
  const rivalWin = !!p.rival && g.p.some((q) => q !== f && q.name === p.rival && q.killer === id)
  const comeback = !!win && p.recent.length > 0 && p.recent.at(-1) > 1
  p.streak = win ? p.streak + 1 : 0
  p.rivalWins += Number(rivalWin)
  p.comebacks += Number(comeback)
  p.previousVictor = g.p[g.winner].name
  if (f.killer >= 0) p.rival = g.p[f.killer].name
  p.xp += xp
  p.credits += credits
  p.matches++
  p.wins += win
  p.kills += f.kills
  p.podium += Number(place <= 3)
  p.best = Math.max(p.best, Math.ceil((f.death < 0 ? g.t : f.death) / 60))
  p.bestKO = Math.max(p.bestKO, f.kills)
  p.bestDamage = Math.max(p.bestDamage, f.dmg)
  p.rounds += f.rounds
  p.entered += f.rounds + 1 - win
  p.defenses += f.defenses
  p.rewrites += f.writes
  p.recent = [...p.recent, place].slice(-5)
  p.last = key
  p.receipts = [...p.receipts, key].slice(-32)
  const after = level(p.xp)
  return {
    earned,
    comeback,
    rivalWin,
    place,
    before,
    after,
    xp,
    credits,
    breakdown,
    unlocked: catalogItems.filter((i) => i.level > before.lv && i.level <= after.lv),
  }
}
// Share the same cosmetic selection for the online preview and the room roster.
// Only the server's locker can select purchased slots. Ranked offers weapon loans.
export function roomLook(raw, wallet, ranked = false) {
  let look = appearance(raw, [])
  for (const slot of Object.keys(basic)) {
    const id = wallet.look[slot]
    if (id === starter[slot] || !wallet.owned.includes(id) || item(id)?.slot !== slot) continue
    if (slot === 'outfit') look = dress(look, id)
    else look[slot] = id
  }
  if (ranked) look.weapon = appearance(raw).weapon
  return look
}
