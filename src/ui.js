import { distances } from './camera.js'
import { lessons } from './practice.js'
import { protectedPhase, gameplay } from './gameplay.js'
import { ranking, weapons } from './progress.js'
import { esc, rewards } from './hub.js'
import { badges as colors } from './model.js'
import { alive, dist, clamp, TAU } from './combat.js'
import { canWrite, catalog, left, origin } from './sim.js'
/** @typedef {{fullscreen: HTMLButtonElement, code:HTMLInputElement, survivor:HTMLInputElement, world:HTMLCanvasElement, radar:HTMLCanvasElement, quality:HTMLSelectElement, intensity:HTMLInputElement,volume:HTMLInputElement}} Controls */
/** @template {string} K
 * @param {K} id
 */
export function $(id) {
  return /** @type {K extends keyof Controls ? Controls[K] : HTMLElement} */ (document.getElementById(id))
}
export const button = (a, label, cls = '') =>
  '<button class="' + cls + '" data-a="' + a + '">' + label + '</button>'
export const row = (a, b) => '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>'
export const main = document.querySelector('main')
export function modal(label, title, body, center = true) {
  main.innerHTML =
    '<div class="shade" style="' +
    (center ? 'background:#16130eab' : '') +
    '"></div><section class="panel ' +
    (center ? 'center' : '') +
    '"><small>' +
    label +
    '</small><h2>' +
    title +
    '</h2>' +
    body +
    '</section>'
}
export const help = () =>
  modal(
    'No Mercy   /   09',
    'Fight to survive',
    '<p>Be inside the yellow ring when the siren sounds. The dotted circle on your map shows where the ring will stop. Last one standing wins.</p>' +
      row('Spectate · next / previous', 'Tab / Shift + Tab') +
      row('Move · orbit camera', 'WASD · mouse + wheel') +
      row('Attack · varies by kit', 'Left click / J') +
      row('Grab · 27 stamina', 'Right click / K') +
      row('Aim the automatic shove', 'WASD during grab') +
      row('Dodge · 23 / Escape · 14', 'Space') +
      row('Pull lever · Pause', 'E · Esc') +
      '<p>Shove rivals through timber rails or off the deck. Rest between attacks to regain stamina. The center lever reverses the ring destination once per phase.</p>' +
      button('train', 'Combat tutorial', 'primary') +
      button('back', 'Back'),
  )
function toggle(key, label, cfg) {
  return row(
    '<label for="' + key + '">' + label + '</label>',
    '<input type="checkbox" id="' + key + '" ' + (cfg[key] ? 'checked' : '') + '>',
  )
}
export function refreshCameraSettings(cfg) {
  $('sensitivityValue').textContent = (cfg.sensitivity / 100).toFixed(2) + '×'
}
export function settings(cfg) {
  modal(
    'Preferences',
    'Settings',
    '<div class="settingsScroll"><h3>Camera</h3>' +
      row(
        '<label for="sensitivity">Mouse Sensitivity <output id="sensitivityValue"></output></label>',
        '<input type="range" id="sensitivity" min="10" max="150" step="1" value="' + cfg.sensitivity + '">',
      ) +
      row(
        '<label for="distance">Camera Distance</label>',
        '<select id="distance">' +
          distances
            .map(
              (v, i) =>
                '<option value="' +
                v +
                '" ' +
                (v === cfg.distance ? 'selected' : '') +
                '>' +
                ['Near', 'Normal', 'Far'][i] +
                '</option>',
            )
            .join('') +
          '</select>',
      ) +
      toggle('invert', 'Invert Vertical Look', cfg) +
      toggle('shake', 'Camera Shake', cfg) +
      (matchMedia('(prefers-reduced-motion: reduce)').matches
        ? '<p>Reduced motion disables camera shake.</p>'
        : '') +
      button('resetCamera', 'Reset camera settings') +
      '<h3>Game &amp; sound</h3>' +
      row(
        'Graphics',
        '<select id="quality" aria-label="Graphics"><option>Low</option><option>Medium</option><option>High</option></select>',
      ) +
      row(
        'Effects volume',
        '<input aria-label="Effects volume" type="range" min="0" max="100" id="volume">',
      ) +
      toggle('assist', 'Melee aim assist', cfg) +
      toggle('blood', 'Blood effects', cfg) +
      row(
        'Blood intensity',
        '<input aria-label="Blood intensity" type="range" min="0" max="100" id="intensity">',
      ) +
      toggle('pa', 'Loudspeaker voice', cfg) +
      '</div>' +
      button('back', 'Done', 'primary'),
  )
  $('quality').selectedIndex = cfg.quality
  $('volume').value = cfg.volume
  $('intensity').value = cfg.intensity
  $('intensity').disabled = !cfg.blood
  refreshCameraSettings(cfg)
}
function highlights(g) {
  const all = g.highlights || []
  const notes = all.filter((e) => ['win', 'duel', 'rewrite', 'out', 'escape'].includes(e.type))
  const impact = all.filter((e) => e.type === 'shove' || e.type === 'edge').at(-1)
  if (impact) notes.push(impact)
  if (!notes.length) return ''
  return (
    '<details class="highlights"><summary>Match highlights · ' +
    notes.length +
    '</summary>' +
    notes
      .sort((a, b) => a.t - b.t)
      .map((e) => '<p><b>' + Math.floor(e.t / 60) + 's</b> ' + esc(e.text) + '</p>')
      .join('') +
    '</details>'
  )
}
export function results(g, id, place, online, host, profile, report, rank) {
  let p = g.p[id]
  modal(
    'The Host · Final result   /   ' + Math.ceil(g.t / 60) + 's',
    id === g.winner ? 'Victory' : 'Eliminated',
    '<p>' +
      (id === g.winner ? 'Last survivor' : esc(g.p[g.winner].name) + ' wins · ' + esc(p.cause)) +
      '<br>Survived ' +
      Math.ceil((p.death < 0 ? g.t : p.death) / 60) +
      's · Place ' +
      place +
      ' / 8 · ' +
      p.kills +
      (p.kills === 1 ? ' KO · ' : ' KOs · ') +
      p.dmg +
      ' damage · ' +
      p.rounds +
      (p.rounds === 1 ? ' round</p>' : ' rounds</p>') +
      rewards(profile, report, rank) +
      highlights(g) +
      ranking(g)
        .map(
          (q, i) =>
            '<div class="row" style="padding:.35rem;color:' +
            (q.i === id ? 'var(--ice)' : 'inherit') +
            '"><span>' +
            (i + 1) +
            '　' +
            esc(q.name) +
            (q.i === id ? ' · YOU' : q.bot ? ' · CPU' : '') +
            '</span><span>' +
            q.kills +
            (q.kills === 1 ? ' KO　 ' : ' KOs　 ') +
            Math.ceil((q.death < 0 ? g.t : q.death) / 60) +
            's</span></div>',
        )
        .join('') +
      (!online || host || g.ranked
        ? button('again', g.ranked ? 'Queue again' : 'Rematch', 'primary')
        : '<p>Waiting for the host</p>') +
      button('home', 'Survivor hub'),
    false,
  )
}
const set = (k, v) => {
  let el = $(k)
  if (el.textContent !== v) el.textContent = v
}
function radar(g, p, yaw) {
  let ctx = $('radar').getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 160, 160)
  ctx.clearRect(-160, -160, 320, 320)
  function disc(q, r, color, fill = true) {
    ctx.beginPath()
    ctx.arc(q.x * 8.65, q.z * 8.65, r, 0, TAU)
    ctx.fillStyle = ctx.strokeStyle = color
    ctx.lineWidth = 3
    fill ? ctx.fill() : ctx.stroke()
  }
  ctx.rotate(yaw)
  disc(origin, 151, '#231e16e3')
  disc(origin, 151, '#cfbea2', false)
  if (g.phase !== 'RECOVERY')
    for (let z of g.rule.zones) {
      disc(z, z.r * 8.65, '#cea55265')
      disc(z, z.r * 8.65, '#ffd069', false)
    }
  if (g.phase !== 'RECOVERY' && g.t < g.rule.lock) {
    ctx.setLineDash([6, 5])
    disc(g.rule.to, g.rule.to.r * 8.65, '#fff1bd', false)
    ctx.setLineDash([])
  }
  for (const b of g.walls)
    if (b.hp) {
      ctx.beginPath()
      ctx.moveTo(b.x * 8.65 - b.nz * 13, b.z * 8.65 + b.nx * 13)
      ctx.lineTo(b.x * 8.65 + b.nz * 13, b.z * 8.65 - b.nx * 13)
      ctx.strokeStyle = '#b08960'
      ctx.lineWidth = 5
      ctx.stroke()
    }
  if (canWrite(g)) disc(origin, 13, '#ffb93a', false)
  for (let q of alive(g)) {
    disc(q, q === p ? 11 : 8, q === p ? 'white' : '#' + colors[q.i].toString(16).padStart(6, '0'))
  }

  const zone = g.rule.zones[0]
  if (g.phase !== 'RECOVERY' && zone.r < 1.95) {
    disc(zone, zone.r * 8.65 + 1, '#20180a', false)
    disc(zone, zone.r * 8.65, '#ffcb21', false)
  }
  ctx.translate(p.x * 8.65, p.z * 8.65)
  ctx.rotate(-yaw)
  ctx.beginPath()
  ctx.moveTo(-8, -14)
  ctx.lineTo(0, -27)
  ctx.lineTo(8, -14)
  ctx.fillStyle = 'white'
  ctx.fill()
}

export function hud(g, id, me, yaw, online) {
  const p = g.p[id],
    r = g.rule,
    z = r.zones[0],
    sec = left(g),
    watch = id !== me || !p.hp,
    resting = g.phase === 'RECOVERY',
    waiting = protectedPhase(g),
    locked = !waiting && g.t >= r.lock
  if ($('hud').dataset.phase !== g.phase) $('hud').dataset.phase = g.phase
  $('hud').dataset.remaining = String(waiting ? g.phaseEnd - g.t : r.end - g.t)
  if (waiting) {
    const count = alive(g).length
    const outs = g.eliminated.map((i) => g.p[i].name).join(' · ')
    set(
      'round',
      resting
        ? 'RECOVERY  /  ' + count + ' SURVIVORS'
        : catalog[r.kind].name.toUpperCase() + '  /  GET READY',
    )
    set('title', (resting ? 'NEXT ROUND IN ' : 'FIGHT IN ') + Math.ceil(sec) + '…')
    set(
      'brief',
      resting
        ? outs
          ? 'Out  /  ' + outs
          : 'Everyone survived'
        : 'Move into the yellow ring. Combat starts at zero.',
    )
    $('time').style.width =
      92 * clamp(sec / (resting ? gameplay.recoverySeconds : gameplay.warningSeconds), 0, 1) + '%'
  } else {
    set('title', catalog[r.kind].name)
    set(
      'brief',
      r.recheck
        ? 'Last check. Closest to the center wins if all miss.'
        : r.extra && r.kind === 'crush'
          ? 'Stay inside. Closest two advance.'
          : 'Inside the yellow ring at the siren or you’re out.',
    )
    set(
      'round',
      (r.extra ? 'Overtime' : 'Phase 0' + { yard: 1, crush: 2, final: 3 }[r.kind]) +
        '  /  ' +
        (locked ? 'Ring locked' : 'Ring shrinking'),
    )
    $('time').style.width = 92 * clamp(sec / r.sec, 0, 1) + '%'
  }
  set('counter', alive(g).length + ' / 8  ALIVE')
  set('timer', Math.ceil(sec) + 's')
  $('timer').style.color = sec <= 5 ? '#ff8456' : 'var(--gold)'
  set('who', p.name + '  /  ' + p.hp + ' HP    ·    ' + Math.floor(p.stamina) + ' STAMINA')
  $('meter').querySelector('.stamina').querySelector('i').style.width = p.stamina + '%'
  $('meter').querySelector('.life').querySelector('i').style.width = p.hp + '%'
  set(
    'skills',
    waiting
      ? p.weapon.toUpperCase() + '  /  COMBAT DISABLED'
      : p.stun
        ? p.weapon.toUpperCase() + '  /  STAGGERED'
        : p.stamina < weapons[p.weapon].stamina
          ? p.weapon.toUpperCase() + '  /  REST TO RECOVER'
          : (p.cd
              ? p.weapon.toUpperCase() + ' · RECOVER'
              : p.weapon === 'shield' && !p.brace
                ? 'SHIELD · BRACE'
                : p.weapon === 'fists'
                  ? 'FISTS · READY'
                  : p.weapon.toUpperCase()) +
            '  /  DODGE ' +
            (p.dcd ? (p.dcd / 60).toFixed(1) + 's' : p.stamina < 23 ? 'TIRED' : 'READY'),
  )
  let danger = !resting && !p.safe
  set(
    'status',
    watch
      ? !p.hp
        ? p.cause
        : 'OUT · Watching ' + p.name
      : resting
        ? 'REPOSITION'
        : p.held >= 0
          ? p.stamina >= 14
            ? 'SPACE · BREAK FREE'
            : 'GRABBED · EXHAUSTED'
          : p.grip >= 0
            ? 'WASD · AIM SHOVE'
            : p.safe
              ? '✓ INSIDE'
              : 'GET IN  /  ' +
                (dist(z, p) - z.r < 2
                  ? Math.max(0.1, dist(z, p) - z.r).toFixed(1)
                  : Math.ceil(dist(z, p) - z.r)) +
                ' m',
  )
  $('status').style.color = watch ? 'white' : danger || p.held >= 0 ? '#ff9567' : '#ffdc7c'
  set(
    'tool',
    watch || waiting
      ? ''
      : canWrite(g)
        ? (dist(p, origin) <= 2.55
            ? '[E] REDIRECT RING'
            : Math.ceil(dist(p, origin)) + ' m TO CENTER LEVER') +
          '  ·  ' +
          Math.ceil((r.close - g.t) / 60) +
          's'
        : r.writer >= 0 && g.t - r.changed < 225
          ? 'RING REDIRECTED BY ' + g.p[r.writer].name.toUpperCase()
          : locked
            ? (danger ? 'OUTSIDE  ·  ' : '') + 'SIREN IN ' + Math.ceil(sec) + 's'
            : '',
  )
  const hideDirection = resting || p.safe || watch
  if ($('dir').hidden !== hideDirection) $('dir').hidden = hideDirection
  $('dir').style.transform = 'rotate(' + (yaw + Math.atan2(z.x - p.x, p.z - z.z)) + 'rad)'
  $('hud').classList.toggle('hurt', p.hit > 0)
  $('hud').classList.toggle('lastcall', locked && danger && !watch)
  $('status').style.setProperty('--hold', ((p.held >= 0 ? g.p[p.held].hold : p.hold) * 100) / 31 + '%')
  set(
    'hint',
    watch
      ? ''
      : waiting
        ? 'WASD Move  /  Mouse Orbit'
        : 'WASD Move  /  LMB Attack  /  RMB Grab  /  Space Dodge  /  E Lever',
  )
  set('count', g.t <= 0 ? Math.max(1, Math.ceil(-g.t / 60)) : g.t < 35 ? 'GO' : '')
  if (g.practice) {
    const n = g.practice.lesson,
      timed = n === 5
    const [name, task] = lessons[n]
    set('round', 'Combat tutorial  /  ' + (n + 1) + ' of ' + lessons.length)
    set('title', name)
    set('brief', task)
    set('counter', 'TRAINING')
    set('timer', timed ? Math.ceil(sec) + 's' : '—')
    $('time').style.width = (timed ? sec / 8 : (n + 1) / lessons.length) * 92 + '%'
    set('tool', timed ? 'BE INSIDE AT ZERO' : '')
    set('hint', 'T  /  Exit tutorial')
    if (!timed) {
      $('dir').hidden = true
      set('status', n === 3 && p.grip >= 0 ? 'WASD · AIM SHOVE' : 'PRACTICE  /  NO XP')
      $('hud').classList.remove('lastcall')
    }
  }
  const box = $('spectate')
  if (box.hidden === watch) box.hidden = !watch
  if (watch) {
    const victim = g.p[me]
    const by = victim.killer >= 0 ? ' · ' + g.p[victim.killer].name : ''
    set(
      'watchInfo',
      id === me
        ? 'Eliminated · ' + victim.cause + by
        : (r.kind === 'final' ? 'Final duel  /  ' : 'Spectating  /  ') +
            p.name +
            (p.bot ? ' · ' + (p.personality || 'CPU') : '') +
            (p.atk ? ' · Attacking' : p.grip >= 0 ? ' · Holding' : p.dash ? ' · Dodging' : ''),
    )
    $('watchAgain').hidden = online
    set(
      'status',
      id === me
        ? 'Tab · Skip recap'
        : 'Watching ' + p.name + ' · ' + (resting ? 'Recovery' : p.safe ? 'Inside' : 'Outside'),
    )
    if (id !== me && g.t - victim.death < 360) set('tool', 'Out · ' + victim.cause + by)
  }
  radar(g, p, yaw)
}
