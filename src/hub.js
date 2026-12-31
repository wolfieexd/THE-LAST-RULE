import { multiplayer } from './edition.js'
import {
  costumes,
  challenges,
  basic,
  options,
  level,
  difficulty,
  weapons,
  item,
  catalogItems,
  starter,
} from './progress.js'
import { main, button as btn, modal, row } from './ui.js'
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const icons = {
  character: 'M4 21v-3c0-6 16-6 16 0v3 M12 3a4 4 0 1 0 .001 8A4 4 0 0 0 12 3Z',
  loadout: 'M3 8h18v12H3z M8 8V4h8v4 M3 13h18 M8 12v3m8-3v3',
  store: 'M3 9l2-5h14l2 5v3H3z M5 12v8h14v-8 M10 20v-5h4v5',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20 M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14 M12 17v.2',
  profile: 'M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z',
  settings: 'M3 6h6m4 0h8M3 12h10m4 0h4M3 18h3m4 0h11M9 4h4v4H9zm4 6h4v4h-4zm-7 6h4v4H6z',
  coin: 'M7 3h10l5 9-5 9H7l-5-9zM15 9H9v6h6',
  turn: 'M8 8l-3 3 3 3 M5 11c14-6 23 6 5 6',
}
const icon = (k) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[k] + '"/></svg>'
const nav = {
  character: 'Character',
  loadout: 'Loadout',
  store: 'Store',
  profile: 'Profile',
  settings: 'Settings',
  help: 'How to Play',
}
const cash = (n) => '<strong class="wallet">' + icon('coin') + n + ' CR</strong>'
const xpBar = (p) => {
  const l = level(p.xp)
  return (
    '<div class="advance"><span>LV ' +
    l.lv +
    '</span><div><div class="line"><b>' +
    esc(p.name || 'New survivor') +
    '</b><small>' +
    l.xp +
    ' / ' +
    l.need +
    ' XP</small></div><div class="xp"><i style="width:' +
    (100 * l.xp) / l.need +
    '%"></i></div></div></div>'
  )
}
function rotate() {
  const control = (key, symbol, label) =>
    '<button type="button" data-a="' +
    key +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    symbol +
    '</button>'
  return (
    '<div class="rotate">' +
    control('left', '‹', 'Rotate left') +
    '<span>' +
    icon('turn') +
    ' Drag · wheel to zoom</span>' +
    control('right', '›', 'Rotate right') +
    control('zoomOut', '−', 'Zoom out') +
    control('zoomIn', '+', 'Zoom in') +
    '</div>'
  )
}
export function hub(p) {
  main.innerHTML =
    '<div class="shade"></div><header class="top hubTop"><div class="brand">Compound &nbsp;/&nbsp; 09</div><div class="profile">' +
    xpBar(p) +
    cash(p.credits) +
    '</div></header>' +
    '<section class="base intro"><h1>THE LAST<b>RULE</b><em>NO MERCY</em></h1><p>Eight enter. <span class="gold">One leaves.</span></p>' +
    '<div class="launch">' +
    btn(
      p.name ? 'solo' : 'quick',
      '<span>Quick Play<small>Survive against 7 AI opponents.</small></span><span aria-hidden="true">››</span>',
      'primary',
    ) +
    (multiplayer ? btn('ranked', 'Ranked') + btn('multi', 'Private room') : '') +
    '</div><nav>' +
    Object.entries(nav)
      .map(([k, v]) => btn(k, icon(k) + v))
      .join('') +
    '</nav></section>' +
    '<div class="heroTag"><small>' +
    ['Rookie', 'Contender', 'Veteran'][difficulty(p)] +
    ' bots &nbsp; / &nbsp; ' +
    weapons[p.look.weapon].name +
    '</small><h3>' +
    esc(p.name || 'Survivor 01') +
    '</h3></div>' +
    '<footer class="footer"><span>INSIDE THE RING AT THE SIREN OR YOU’RE OUT</span></footer>'
}
function side(label, title, body, preview = true) {
  modal(label, title, body, false)
  main.querySelector('.panel').classList.add('locker')
  if (preview) main.insertAdjacentHTML('beforeend', rotate())
}
const pretty = (v) =>
  costumes[v]?.[0] ||
  item(v)?.name ||
  { workshirt: 'Work shirt', plain: 'Leather', fists: 'Bare fists' }[v] ||
  v[0].toUpperCase() + v.slice(1)
const choices = (p, k) => basic[k].concat(p.owned.filter((id) => item(id)?.slot === k))
export const ownsOutfit = (p, id) => basic.outfit.includes(id) || p.owned.includes(id)
export function editor(p, next) {
  const fields = {
    presentation: 'Presentation',
    body: 'Build',
    outfit: 'Costume',
    color: 'Top color',
    pants: 'Trousers',
    face: 'Face',
    eyes: 'Eye style',
    headwear: 'Headwear',
    hairColor: 'Hair color',
    shoes: 'Footwear',
    hair: 'Hair',
    skin: 'Skin tone',
    accessory: 'Accessory',
    gloves: 'Gloves',
  }
  side(
    'Survivor ID   /   01',
    'Character',
    '<div class="editorFields"><label class="field">Name <input id="survivor" autocomplete="off" placeholder="2–16 characters" maxlength="24" value="' +
      esc(p.name) +
      '"></label><div id="notice" role="alert"></div>' +
      Object.entries(fields)
        .map(([k, label]) => {
          const opts =
            k === 'outfit'
              ? basic.outfit.concat(catalogItems.filter((i) => i.slot === 'outfit').map((i) => i.id))
              : options[k] || choices(p, k)
          return (
            '<div class="field"><span>' +
            label +
            '</span>' +
            (opts[0].startsWith('#')
              ? '<div class="swatches">' +
                opts
                  .map(
                    (v, i) =>
                      '<button aria-label="' +
                      label +
                      ' ' +
                      (i + 1) +
                      '" data-color="' +
                      k +
                      '" data-value="' +
                      i +
                      '" style="background:' +
                      v +
                      '" aria-pressed="' +
                      (p.look[k] === i) +
                      '"></button>',
                  )
                  .join('') +
                '</div>'
              : '<select aria-label="' +
                label +
                '" data-look="' +
                k +
                '">' +
                opts
                  .map(
                    (v, i) =>
                      '<option value="' +
                      (options[k] ? i : v) +
                      '" ' +
                      (p.look[k] === (options[k] ? i : v) ? 'selected' : '') +
                      '>' +
                      (options[k] ? v : pretty(v)) +
                      (k === 'outfit' && !ownsOutfit(p, v)
                        ? ' · Lv ' + item(v).level + ' / ' + item(v).cost + ' CR'
                        : '') +
                      '</option>',
                  )
                  .join('') +
                '</select>') +
            '</div>'
          )
        })
        .join('') +
      '</div><p id="costumeNote" role="status">All builds and costumes use the same combat stats.</p>' +
      btn('saveLook', next ? 'Save & continue' : 'Save survivor', 'primary') +
      btn('home', 'Cancel'),
  )
}
export function gearInfo(id) {
  const w = weapons[id]
  if (!w) return '<p>Cosmetic only. Keeps your combat stats unchanged.</p>'
  return (
    '<div class="spec">' +
    [
      ['Damage', w.damage],
      ['Reach', w.range + ' m'],
      ['Stamina', w.stamina],
      ['Recovery', (w.cd / 60).toFixed(2) + ' s'],
    ]
      .map(([k, v]) => '<span><small>' + k + '</small><b>' + v + '</b></span>')
      .join('') +
    '</div><p>' +
    w.info +
    '</p>'
  )
}
export function loadout(p, ranked, selected) {
  const ids = ranked ? Object.keys(weapons) : choices(p, 'weapon')
  side(
    ranked ? 'Competitive  /  Equal access' : 'Equipment  /  Owned',
    ranked ? 'Ranked kit' : 'Loadout',
    '<div class="list">' +
      ids
        .map((k) =>
          btn(
            'equip-' + k,
            weapons[k].name + '<i>' + (k === selected ? '✓' : ranked ? 'Loan' : 'Equip') + '</i>',
            k === selected ? 'selected' : '',
          ),
        )
        .join('') +
      '</div>' +
      gearInfo(selected) +
      (ranked
        ? '<p>All kits available. Match with another player within 150 rating points, widening to 300 after 25 seconds. Bots fill open slots.</p>' +
          btn('rank', 'Find match', 'primary')
        : btn('store', 'Store', 'primary')) +
      btn('home', 'Back'),
  )
}
export function shop(p, id, confirm = false, notice = '', remote = false) {
  const online = multiplayer && remote
  const l = level(p.xp),
    i = item(id)
  let owned = p.owned.includes(id),
    locked = l.lv < i.level,
    short = p.credits < i.cost
  const action = owned
    ? btn('wear-' + id, p.look[i.slot] === id ? 'Unequip' : 'Equip', 'primary')
    : locked
      ? '<p>Reach level ' + i.level + ' to buy.</p>'
      : short
        ? '<p>Earn ' + (i.cost - p.credits) + ' more credits.</p>'
        : confirm
          ? btn('buy-' + id, 'Confirm · ' + i.cost + ' CR', 'primary') + btn('item-' + id, 'Cancel')
          : btn('confirm', 'Buy · ' + i.cost + ' CR', 'primary')
  side(
    (online ? 'Online' : 'Equipment') +
      '   /   ' +
      p.credits +
      ' CR   /   Lv ' +
      l.lv +
      ' · ' +
      l.xp +
      ' / ' +
      l.need +
      ' XP',
    online ? 'Online locker' : 'Store',
    (multiplayer && !confirm
      ? '<div class="switcher">' +
        btn('store', 'Solo', online ? '' : 'selected') +
        btn('wallet', 'Online', online ? 'selected' : '') +
        '</div>'
      : '') +
      (confirm
        ? '<p>Spend ' + i.cost + ' of your ' + p.credits + ' credits on ' + i.name + '?</p>'
        : '<div class="shelf">' +
          catalogItems
            .map((a) =>
              btn(
                'item-' + a.id,
                a.name +
                  '<small>' +
                  (p.look[a.slot] === a.id
                    ? 'Equipped'
                    : p.owned.includes(a.id)
                      ? 'Owned'
                      : (l.lv < a.level ? 'Locked · Lv ' + a.level + ' / ' : 'Available · ') +
                        a.cost +
                        ' CR') +
                  '</small>',
                id === a.id ? 'selected' : '',
              ),
            )
            .join('') +
          '</div>') +
      '<h3>' +
      i.name +
      '</h3>' +
      gearInfo(i.id) +
      '<div class="notice" role="status">' +
      esc(notice) +
      '</div>' +
      action +
      (!confirm
        ? (online
            ? '<p>Earn online credits in rooms or ranked. Online gear is equipped separately.</p>'
            : btn('loadout', 'Loadout')) + btn('home', 'Back')
        : ''),
  )
}
export function info(p, rank) {
  const l = level(p.xp)
  const records = [
    [
      'Rounds survived',
      p.rounds + ' / ' + p.entered + ' · ' + Math.round((100 * p.rounds) / Math.max(1, p.entered)) + '%',
    ],
    ['Longest survival', p.best + ' s'],
    ['Top 3 finishes', p.podium],
    ['Best KOs · Damage', p.bestKO + ' / ' + p.bestDamage],
    ['Defenses', p.defenses],
    ['Win streak · Rivals beaten · Comebacks', [p.streak, p.rivalWins, p.comebacks].join(' / ')],
    ['Previous winner', esc(p.previousVictor || '—')],
    ['Last rival', esc(p.rival || '—')],
    ['Equipped', pretty(p.look.weapon)],
    ['Owned weapons', choices(p, 'weapon').map(pretty).join(', ')],
    ['Outfit', [p.look.outfit, p.look.accessory, p.look.gloves].map(pretty).join(' · ')],
  ]
  if (multiplayer)
    records.push(
      ['Ranked rating', rank.rating ?? 'Unrated'],
      ['Ranked matches · Wins · KOs', [rank.played || 0, rank.wins || 0, rank.kos || 0].join(' / ')],
    )
  const levels = [...new Set(catalogItems.map((i) => i.level))].sort((a, b) => a - b)
  side(
    'Survivor record   /   ' + p.credits + ' CR',
    'Profile',
    xpBar(p) +
      '<p>' +
      p.xp +
      ' total XP · ' +
      (l.need - l.xp) +
      ' XP to level ' +
      (l.lv + 1) +
      '</p>' +
      '<div class="career">' +
      [
        ['Matches', p.matches],
        ['Wins', p.wins],
        ['Eliminations', p.kills],
      ]
        .map(([k, v]) => '<span><b>' + v + '</b>' + k + '</span>')
        .join('') +
      '</div>' +
      '<div class="records" tabindex="0" aria-label="Survival records, achievements and unlocks">' +
      records.map(([k, v]) => row(k, v)).join('') +
      '<h3>Achievements</h3><p>Skill challenges · times completed</p>' +
      challenges.map((label, i) => row(label, p.medals[i] + ' ×')).join('') +
      '<h3>Store unlocks</h3>' +
      levels
        .map((n) =>
          row(
            (n <= l.lv ? '✓ ' : '') + 'Level ' + n,
            catalogItems
              .filter((i) => i.level === n)
              .map((i) => i.name)
              .join(' · '),
          ),
        )
        .join('') +
      '</div>' +
      btn('home', 'Back'),
    false,
  )
}
export function rewards(p, r, rank) {
  if (!r) return ''
  return (
    '<section class="earn"><div class="line"><b>+' +
    r.xp +
    ' XP</b>' +
    cash('+' + r.credits) +
    '</div>' +
    xpBar(p) +
    (r.after.lv > r.before.lv
      ? '<div class="notice">Level up · LV ' +
        r.after.lv +
        (r.unlocked.length ? ' · Available in store — ' + r.unlocked.map((i) => i.name).join(' · ') : '') +
        '</div>'
      : '') +
    (r.earned?.length ? '<div class="notice">Challenges · ' + r.earned.join(' · ') + '</div>' : '') +
    (r.rivalWin ? '<div>Rival defeated</div>' : '') +
    (r.comeback ? '<div>Comeback victory</div>' : '') +
    (rank ? '<div>Rating ' + rank.rating + ' (' + (rank.delta > 0 ? '+' : '') + rank.delta + ')</div>' : '') +
    (r.xp
      ? '<details><summary>XP breakdown</summary>' +
        Object.entries(r.breakdown)
          .filter(([, n]) => n)
          .map(([k, n]) => k + ' +' + n)
          .join(' · ') +
        '</details>'
      : '<small>Inactive match · no rewards</small>') +
    '</section>'
  )
}
