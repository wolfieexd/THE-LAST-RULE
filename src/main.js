import { multiplayer } from './edition.js'
import './style.css'
import { practice, drill, lessons } from './practice.js'
import './hub.css'
import {
  profile,
  level,
  difficulty,
  settle,
  ranking,
  buy,
  equip,
  item,
  nameError,
  cleanName,
  options,
  roomLook,
  dress,
  starter,
} from './progress.js'
import { ownsOutfit, hub, shop, info, loadout, editor, esc } from './hub.js'
import { protectedPhase } from './gameplay.js'
import {
  relative,
  createLook,
  cameraPreferences,
  createRenderPose,
  defaultPitch,
  distances,
} from './camera.js'
import { create, step, left } from './sim.js'
import { alive, clamp, dist, assistTarget } from './combat.js'
import { renderer } from './view.js'
import { $, button, main, modal, help, settings, refreshCameraSettings, hud, results } from './ui.js'
import { audio, fx, announce, silence } from './sound.js'
function read(key) {
  try {
    const data = JSON.parse(localStorage.getItem('last.' + key))
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  } catch {
    return {}
  }
}
function save(key, value) {
  try {
    localStorage.setItem('last.' + key, JSON.stringify(value))
  } catch {
    if (!$('storageNotice')) {
      const warning = document.createElement('div')
      warning.id = 'storageNotice'
      warning.textContent = 'Local storage unavailable. Changes last for this session only.'
      document.body.append(warning)
    }
  }
}
const preferences = read('settings')
const cfg = {
  blood: preferences.blood !== false,
  pa: preferences.pa !== false,
  assist: preferences.assist !== false,
  ...cameraPreferences(preferences),
  quality: [0, 1, 2].includes(preferences.quality) ? preferences.quality : 1,
  volume: Number.isFinite(preferences.volume) ? clamp(preferences.volume, 0, 100) : 64,
  intensity: Number.isFinite(preferences.intensity) ? clamp(preferences.intensity, 0, 100) : 42,
}
if (preferences.cameraVersion !== cfg.cameraVersion) save('settings', cfg)
const savedProfile = read('survivor')
let survivor = profile(savedProfile, read('stats')),
  rank = multiplayer
    ? Object.fromEntries(Object.entries(read('rated')).filter(([, v]) => Number.isSafeInteger(v)))
    : null,
  wallet = null
const orbit = { fit: 1, watching: false, paused: false, spin: 0 }
let pending = '',
  draft,
  selected = 'club',
  loan,
  confirming = false,
  report,
  matchKey,
  rotating = false
function persist() {
  // Never overwrite a newer save with fields this build cannot interpret.
  if (savedProfile.version > survivor.version) {
    $('screenNotice').textContent = 'Newer save detected. Changes are session only.'
    return
  }
  save('survivor', survivor)
}
function preview(look = survivor.look) {
  Object.assign(g.p[0], { look: { ...look }, weapon: look.weapon, name: survivor.name || 'Echo' })
}
const canvas = $('world')
const look = createLook()
const renderPose = createRenderPose()
let wheelPixels = 0,
  lastWheel = -Infinity
let request = null,
  captureError = ''
const ownsPointer = () => document.pointerLockElement === canvas
const active = () => mode === 'play' && !paused && !spectating
function resetMouse() {
  look.reset(yaw, tilt, ownsPointer())
}
function release() {
  request = null
  canvas.dataset.look = 'free'
  resetMouse()
  if (ownsPointer()) document.exitPointerLock()
}
function captureFailed(token) {
  if (!token || request !== token || ownsPointer()) return
  request = null
  canvas.dataset.look = 'free'
  if (mode !== 'play' || spectating) return
  if (!paused) pause()
  captureError = canvas.requestPointerLock
    ? 'Mouse capture was blocked.'
    : 'Mouse capture is unavailable here.'
  showPause()
}
// Browsers may report the same outcome by promise and DOM event.
// A late result must never dismiss an unrelated menu or resume a paused game.
function syncPointer() {
  if (!ownsPointer()) {
    const lost = canvas.dataset.look === 'locked'
    canvas.dataset.look = 'free'
    resetMouse()
    if (lost && active()) pause()
    return
  }
  if (!request) {
    if (!active() || canvas.dataset.look !== 'locked') release()
    return
  }
  const { resume } = request
  request = null
  if (mode !== 'play' || spectating || document.hidden || paused !== resume || panel) {
    release()
    return
  }
  canvas.dataset.look = 'locked'
  captureError = ''
  if (resume) resumePlay()
  else {
    last = performance.now()
    resetMouse()
  }
}
async function capture(resume = false) {
  if (mode !== 'play' || spectating || request || paused !== resume || panel) return
  const token = { resume }
  request = token
  if (ownsPointer()) return syncPointer()
  if (!canvas.requestPointerLock) return captureFailed(token)
  try {
    // Called in the Play, Resume or canvas gesture, before the first await.
    await canvas.requestPointerLock()
    if (request === token && ownsPointer()) syncPointer()
  } catch {
    captureFailed(token)
  }
}
document.addEventListener('pointerlockchange', syncPointer)
document.addEventListener('pointerlockerror', () => captureFailed(request))
let g = create(),
  me = 0,
  id = 0,
  mode = 'home',
  panel = '',
  online = null,
  paused = false,
  spectating = false
let yaw = 0,
  tilt = defaultPitch,
  acc = 0,
  last = performance.now(),
  frame = last,
  t = 0,
  count = 0,
  show = false,
  keys = {},
  edges = {},
  stamp = 0
let latest = 0,
  voiceUntil = 0,
  feedUntil = 0,
  hitUntil = 0,
  lastTick = 99
const scratch = document.createElement('canvas')
scratch.width = 450
scratch.height = 240
const ink = scratch.getContext('2d')
ink.fillRect(0, 0, 450, 240)
for (let i = 0; i < 6400; i++) {
  ink.globalAlpha = Math.random() * 0.85
  ink.globalCompositeOperation = 'destination-out'
  ink.fillRect(Math.random() * 450, Math.random() * 240, Math.random() * 2.45, Math.random() * 1.6)
}
document.documentElement.style.setProperty('--distress', 'url(' + scratch.toDataURL() + ')')
function graphicsFailure() {
  release()
  mode = 'unavailable'
  $('hud').hidden = true
  $('labels').hidden = true
  $('fullscreen').hidden = true
  main.innerHTML = ''
  const message = $('boot')
  message.hidden = false
  message.querySelector('p').textContent =
    'WebGL 2 is unavailable. Enable hardware acceleration or try another desktop browser.'
}
let view
try {
  view = renderer(canvas)
} catch (error) {
  console.warn('Renderer initialization failed', error)
  graphicsFailure()
}
canvas.addEventListener('webglcontextlost', graphicsFailure)
function resize() {
  view?.size(cfg.quality)
}
resize()
addEventListener('resize', resize)
const screenButton = $('fullscreen')
const screenNotice = $('screenNotice')
let noticeTimeout
function syncFullscreen() {
  const active = !!document.fullscreenElement
  const label = active ? 'Exit fullscreen' : 'Enter fullscreen'
  screenButton.classList.toggle('expanded', active)
  screenButton.title = label + ' (Alt + Enter)'
  screenButton.setAttribute('aria-label', label)
  screenButton.querySelector('span').textContent = active ? 'Exit fullscreen' : 'Fullscreen'
  screenNotice.textContent = ''
}
async function toggleFullscreen() {
  if (screenButton.disabled) return
  screenButton.disabled = true
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    screenNotice.textContent = 'Fullscreen blocked. Open the game in a browser tab and try again.'
    clearTimeout(noticeTimeout)
    noticeTimeout = setTimeout(() => {
      screenNotice.textContent = ''
    }, 4500)
  } finally {
    screenButton.disabled = false
  }
}
screenButton.addEventListener('click', toggleFullscreen)
document.addEventListener('fullscreenchange', () => {
  syncFullscreen()
  resetMouse()
  resize()
})
syncFullscreen()
function clear() {
  keys = {}
  edges = {}
  resetMouse()
  rotating = false
  if (!paused) acc = 0
}
function home() {
  silence()
  leave()
  mode = 'home'
  panel = ''
  paused = false
  g = create(77)
  id = me = 0
  clear()
  $('hud').hidden = true
  release()
  pending = ''
  orbit.spin = 0
  orbit.fit = 1
  orbit.watching = spectating = false
  preview()
  hub(survivor)
}
function start(game, index = 0) {
  silence()
  g = game
  id = me = index
  mode = 'play'
  panel = ''
  paused = spectating = orbit.watching = false
  $('spectate').hidden = true
  main.innerHTML = ''
  yaw = (me * Math.PI) / 4
  tilt = defaultPitch
  matchKey = g.matchId || crypto.randomUUID?.() || String(Date.now())
  report = null
  wheelPixels = 0
  request = null
  captureError = ''
  clear()
  // Replace the last match or tutorial HUD before the first visible frame.
  hud(g, id, me, yaw, !!online)
  $('hud').hidden = false
  latest = 0
  stamp = 0
  view.reset()
  renderPose.snapshot(g)
  voiceUntil = feedUntil = hitUntil = 0
  lastTick = 99
  last = performance.now()
  for (let k of ['voice', 'feed', 'hit']) $(k).textContent = ''
  $('hud').dataset.seed = String(g.seed)
  // Socket starts have no initiating user gesture. Wait for a canvas click.
  if (!online) capture()
}
function solo() {
  leave()
  let seed = new URLSearchParams(location.search).get('seed')
  const game = create(
    seed !== null ? Number(seed) >>> 0 : crypto.getRandomValues(new Uint32Array(1))[0],
    1,
    difficulty(survivor),
  )
  Object.assign(game.p[0], { name: survivor.name, look: { ...survivor.look }, weapon: survivor.look.weapon })
  if (game.tier === 1)
    for (const p of game.p) if (p.bot && p.i % 3 === 0) p.weapon = p.i === 3 ? 'club' : 'shield'
  start(game)
}
function setPaused(value) {
  paused = value
  last = performance.now()
  const remainder = acc
  clear()
  acc = remainder
  panel = ''
  showPause()
}
function pause() {
  if (mode !== 'play' || paused) return
  captureError = ''
  release()
  setPaused(true)
}
function resumePlay() {
  if (mode !== 'play' || !paused) return
  captureError = ''
  setPaused(false)
}
function showPause() {
  if (paused)
    modal(
      online ? 'Match continues' : 'Solo match',
      online ? 'Room menu' : 'Paused',
      (captureError && !spectating
        ? '<p role="alert">' +
          captureError +
          ' For unlimited mouse look, open the game in a desktop browser tab and allow pointer lock. Keyboard controls use Q / F to turn and J / K to attack or grab.</p>'
        : '') +
        button('pause', captureError && !spectating ? 'Retry mouse capture' : 'Resume', 'primary') +
        (captureError && !spectating ? button('keyboardOnly', 'Continue with keyboard') : '') +
        button('settings', 'Settings') +
        (g.practice ? button('quick', 'Quick Play') : !online ? button('solo', 'Restart') : '') +
        button('home', 'Leave match') +
        '<p>WASD move · Left click attack · Right click grab · Space dodge or escape · E lever · Mouse orbit · Wheel zoom · Alt + Enter fullscreen</p>',
    )
  else main.innerHTML = ''
}
function cycle(dir = 1) {
  const live = alive(g)
  if (dir < 0) live.reverse()
  id = (live.find((q) => dir * (q.i - id) > 0) || live[0])?.i ?? 0
  resetMouse()
}
function victory() {
  announce(g.p[g.winner].name + ' wins.', cfg)
  mode = 'results'
  paused = false
  clear()
  $('hud').hidden = true
  let place = ranking(g).indexOf(g.p[me]) + 1
  release()
  report = settle(survivor, g, me, matchKey)
  persist()
  results(g, me, place, !!online, online?.host, survivor, report, online?.score)
}
function say(msg, duration = 145) {
  announce(msg, cfg)
  $('voice').textContent = 'THE HOST   /   ' + msg
  voiceUntil = g.t + duration
}
function feedback() {
  for (let f of g.fx)
    if (f.id > latest) {
      latest = f.id
      if (g.t - f.t > 100) continue
      let local = f.i === id || f.target === id
      view.burst(f, local, g, cfg)
      if (f.type === 'out' && f.i !== id && voiceUntil < g.t) announce(g.p[f.i].name + ' is out.', cfg)
      const sound = f.type === 'hit' && g.p[f.target]?.weapon !== 'fists' ? g.p[f.target].weapon : f.type
      fx(sound, local || f.i < 0 ? 1 : 0.24)
      if (f.type === 'resume') say(g.rule.kind === 'final' ? 'Last stand. Fight!' : 'Fight!', 65)
      if (f.type === 'rule' && g.t > 0) {
        say(f.text + ' · ' + (g.rule.kind === 'final' ? 'One leaves.' : 'Smaller ring.'))
        $('rule').classList.remove('intro')
        void $('rule').offsetHeight
        $('rule').classList.add('intro')
      }
      if (f.type === 'escape' && f.i === me) say('Just inside · last second save', 120)
      if (['lanes', 'lock', 'overtime', 'rewrite'].includes(f.type)) say(f.text, 180)
      if (f.type === 'out' || (local && f.type === 'wood')) {
        $('feed').textContent = (f.type === 'out' ? 'HOST  /  ' : '') + f.text
        feedUntil = g.t + 140
      }
      if (f.type === 'rewrite') {
        $('hud').classList.remove('flash')
        void $('hud').offsetHeight
        $('hud').classList.add('flash')
      }
      if (local && ['hit', 'shove', 'break', 'edge', 'block'].includes(f.type)) {
        $('hit').textContent =
          f.type === 'block'
            ? 'BRACED'
            : f.type === 'break'
              ? 'BREAK'
              : f.type === 'edge'
                ? 'EDGE'
                : f.type === 'shove'
                  ? 'SHOVE'
                  : (f.i === id ? '−' : '+') + f.text
        $('hit').style.color = f.i === id && f.type !== 'break' ? '#ff8967' : 'white'
        hitUntil = g.t + 23
      }
    }
  if (g.t < 0 && lastTick === 99) {
    const rival = survivor.rival
    say(
      rival && g.p.some((p) => p.name === rival && p.i !== me)
        ? rival + ' returns · hold the ring at the siren.'
        : 'Stay inside the yellow ring at the siren.',
      165,
    )
  }
  let sec = g.t < 0 ? Math.ceil(-g.t / 60) : Math.ceil(left(g))
  if (g.phase !== 'RECOVERY' && sec !== lastTick && sec <= 5 && sec > 0) {
    fx('tick', sec <= 2 ? 1.2 : 0.85)
    if (g.t > 0 && sec === 3 && !protectedPhase(g)) say('Three seconds.', 95)
  }
  lastTick = sec
  if (g.t > voiceUntil) $('voice').textContent = ''
  if (g.t > feedUntil) $('feed').textContent = ''
  if (g.t > hitUntil) $('hit').textContent = ''
  if (g.winner !== -1) {
    victory()
    return
  }
  if (!g.p[me].hp && !spectating) {
    spectating = true
    keys = {}
    edges = {}
    orbit.watching = true
    release()
    const victim = g.p[me]
    say('Eliminated · ' + victim.cause + (victim.killer >= 0 ? ' by ' + g.p[victim.killer].name : ''), 150)
  }
  if (!g.p[id].hp && (id !== me || g.t - g.p[id].death >= 82)) cycle()
  if (g.practice && g.practice.lesson === lessons.length) {
    mode = 'trainingComplete'
    clear()
    $('hud').hidden = true
    release()
    modal(
      'Combat tutorial',
      'Ready for the Yard',
      '<p>Stay inside at the siren. Protect your position and be the last survivor.</p>' +
        button('quick', 'Quick Play', 'primary') +
        button('home', 'Survivor Hub'),
    )
    return
  }
  hud(g, id, me, yaw, !!online)
}

function controls() {
  if (paused || spectating) return {}
  let p = g.p[me],
    x = +!!(keys.KeyD || keys.ArrowRight) - +!!(keys.KeyA || keys.ArrowLeft),
    z = +!!(keys.KeyS || keys.ArrowDown) - +!!(keys.KeyW || keys.ArrowUp)
  let [X, Z] = relative(x, z, yaw),
    ax = X,
    az = Z
  let u = {
    x: X,
    z: Z,
    light: !!(keys.KeyJ || keys.Mouse0 || edges.KeyJ || edges.Mouse0),
    grab: !!(edges.Mouse2 || edges.KeyK),
    dash: !!(edges.Space || edges.ShiftLeft || edges.ShiftRight),
    use: !!edges.KeyE,
  }
  // At rest the simulation retains its last heading. A deliberate attack
  // can face a target independently of the movement vector.
  if (u.light || u.grab || p.buffer || p.attempt || (u.dash && !X && !Z)) {
    ax = -Math.sin(yaw)
    az = -Math.cos(yaw)
  }
  if (cfg.assist && (u.light || u.grab)) {
    const q = assistTarget(g, p, ax, az, u.grab)
    if (q) {
      let d = dist(q, p) || 1
      ax = (q.x - p.x) / d
      az = (q.z - p.z) / d
    }
  }
  edges = {}
  return { ...u, ax, az }
}
function act(a) {
  audio(cfg.volume)
  fx('click')
  if (a === 'left' || a === 'right') {
    orbit.spin += a === 'left' ? -0.67 : 0.67
    return
  }
  if (a === 'prev' || a === 'next') {
    if (spectating && !paused) cycle(a === 'prev' ? -1 : 1)
    return
  }
  if (a === 'exitWatch') {
    home()
    return
  }
  if (a === 'restartWatch') {
    if (!online) solo()
    return
  }
  if (a === 'zoomIn' || a === 'zoomOut') {
    orbit.fit = clamp(orbit.fit + (a === 'zoomIn' ? -0.13 : 0.13), 0.59, 1.26)
    return
  }
  if (multiplayer && a === 'wallet' && online?.shopping) {
    act('item-' + selected)
    return
  }
  if (multiplayer && a === 'wallet') {
    leave()
    panel = 'wallet'
    networkAction(a)
    return
  }
  if (a === 'train') {
    leave()
    start(practice(survivor.look, survivor.name))
    return
  }
  if (a === 'quick') {
    if (!survivor.name) {
      survivor.name =
        'Guest ' + String(crypto.getRandomValues(new Uint16Array(1))[0] % 10000).padStart(4, '0')
      persist()
    }
    solo()
    return
  }
  if (!survivor.name && ['solo', 'multi', 'ranked'].includes(a)) {
    pending = a
    a = 'character'
  }
  if (a === 'character') {
    if (online?.shopping) leave()
    panel = a
    draft = { ...survivor.look }
    preview(draft)
    editor(survivor, pending)
    return
  }
  if (a === 'saveLook') {
    if (!ownsOutfit(survivor, draft.outfit)) {
      const select = main.querySelector('[data-look=outfit]')
      if (select instanceof HTMLSelectElement) select.focus()
      return
    }
    const error = nameError($('survivor').value)
    if (error) {
      $('notice').textContent = error
      return
    }
    survivor.name = cleanName($('survivor').value)
    survivor.look = draft
    persist()
    const go = pending
    home()
    if (go) act(go)
    return
  }
  if (multiplayer && a === 'again' && online?.ranked) {
    home()
    a = 'ranked'
  }
  if (a === 'loadout' || (multiplayer && a === 'ranked') || a.startsWith('equip-')) {
    if (a.startsWith('equip-')) {
      const id = a.slice(6)
      if (panel === 'ranked') loan = id
      else if (equip(survivor, id)) persist()
    } else {
      panel = a
      loan = survivor.look.weapon
    }
    const rated = multiplayer && panel === 'ranked',
      chosen = rated ? loan : survivor.look.weapon
    preview({ ...survivor.look, weapon: chosen })
    loadout(survivor, rated, chosen)
    return
  }
  if (
    a === 'store' ||
    a === 'confirm' ||
    a.startsWith('item-') ||
    a.startsWith('buy-') ||
    a.startsWith('wear-')
  ) {
    if (a === 'store' && online) leave()
    const remote = multiplayer && !!online?.shopping
    const owner = remote ? wallet : survivor
    panel = remote ? 'wallet' : 'store'
    if (a.startsWith('item-')) selected = a.slice(5)
    const it = item(selected)
    if (!it) return
    let note = ''
    if (remote && ((a === 'buy-' + selected && confirming) || a === 'wear-' + selected)) {
      online.ws.send(JSON.stringify({ type: a.split('-')[0], id: selected }))
      confirming = false
      return
    }
    if (a === 'buy-' + selected && confirming) {
      note = buy(survivor, selected) || it.name + ' added to your locker.'
      persist()
    }
    const remove = owner.look[it.slot] === selected && a === 'wear-' + selected
    if (a === 'wear-' + selected && equip(survivor, remove ? starter[it.slot] : selected)) {
      note = it.name + (remove ? ' unequipped.' : ' equipped.')
      persist()
    }
    confirming = a === 'confirm'
    const base = owner.look
    preview(
      remove || base[it.slot] === selected
        ? base
        : it.slot === 'outfit'
          ? dress(base, selected)
          : { ...base, [it.slot]: selected },
    )
    shop(owner, selected, confirming, note, remote)
    return
  }
  if (a === 'profile') {
    panel = a
    preview()
    info(survivor, rank)
    return
  }
  if (a === 'resetCamera') {
    Object.assign(cfg, cameraPreferences())
    save('settings', cfg)
    settings(cfg)
    return
  }
  if (a === 'back' && paused && panel === 'settings') {
    panel = ''
    showPause()
    return
  }
  if (a === 'solo' || (a === 'again' && !online)) solo()
  else if (a === 'home' || a === 'back') home()
  else if (a === 'settings') {
    if (paused) release()
    panel = a
    settings(cfg)
  } else if (a === 'help') {
    panel = a
    help()
  } else if (a === 'pause') {
    if (!paused) pause()
    else if (spectating) resumePlay()
    else capture(true)
  } else if (a === 'keyboardOnly' && captureError) {
    release()
    resumePlay()
  } else if (multiplayer) networkAction(a)
}
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return
  if (e.target instanceof HTMLButtonElement && e.target.dataset.color && panel === 'character') {
    const { color, value } = e.target.dataset
    draft[color] = +value
    preview(draft)
    for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', String(b === e.target))
    return
  }
  let a = e.target.closest('button')?.dataset.a
  if (a) act(a)
})
document.addEventListener('input', (e) => {
  if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) return
  if (panel === 'character' && e.target.id === 'survivor') $('notice').textContent = ''
  if (panel === 'character' && e.target.dataset.look) {
    const k = e.target.dataset.look
    if (k === 'outfit') {
      draft = dress(draft, e.target.value)
      const owned = ownsOutfit(survivor, draft.outfit)
      $('costumeNote').classList.toggle('previewOnly', !owned)
      $('costumeNote').textContent = owned
        ? 'All builds and costumes use the same combat stats.'
        : 'Store preview only. Choose an owned costume to save.'
      const saveButton = main.querySelector('[data-a=saveLook]')
      if (saveButton instanceof HTMLButtonElement) saveButton.hidden = !owned
      for (const b of main.querySelectorAll('[data-color]'))
        if (b instanceof HTMLButtonElement)
          b.setAttribute('aria-pressed', String(draft[b.dataset.color] === +b.dataset.value))
      const shoes = main.querySelector('[data-look=shoes]')
      if (shoes instanceof HTMLSelectElement) shoes.value = String(draft.shoes)
    } else draft[k] = options[k] ? +e.target.value : e.target.value
    preview(draft)
    return
  }
  if (panel !== 'settings') return
  let o = e.target
  cfg[o.id] =
    o instanceof HTMLInputElement && o.type === 'checkbox'
      ? o.checked
      : o instanceof HTMLSelectElement && o.id === 'quality'
        ? o.selectedIndex
        : +o.value
  refreshCameraSettings(cfg)
  save('settings', cfg)
  $('intensity').disabled = !cfg.blood
  if (!cfg.pa || !cfg.volume) silence()
  if (o.id === 'quality') resize()
  audio(cfg.volume)
})
addEventListener('keydown', (e) => {
  if (mode === 'unavailable') return
  if (e.altKey && (e.code === 'Enter' || e.code === 'NumpadEnter')) {
    e.preventDefault()
    if (!e.repeat) toggleFullscreen()
    return
  }
  if (e.code !== 'Escape' && e.target instanceof HTMLSelectElement) return
  if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return
  if (
    e.target instanceof HTMLElement &&
    e.target.tagName === 'SUMMARY' &&
    (e.code === 'Enter' || e.code === 'Space')
  )
    return
  if (e.target instanceof HTMLInputElement && e.code !== 'Escape') {
    if (e.code === 'Enter' && panel === 'character') act('saveLook')
    return
  }
  let k = e.code
  if (k === 'KeyT' && mode === 'play' && g.practice) {
    home()
    return
  }
  if (k === 'F3') {
    frame = performance.now()
    count = 0
    e.preventDefault()
    show = !show
    $('stats').hidden = !show
  }
  if (k === 'Tab' && mode === 'play' && !paused) {
    e.preventDefault()
    if (spectating && !paused && !e.repeat) cycle(e.shiftKey ? -1 : 1)
  }
  if (k === 'Escape' && !e.repeat) {
    if (paused && panel === 'settings') act('back')
    else if (mode === 'play') {
      if (!paused) pause()
      else if (request) release()
    } else if (panel) home()
  }
  if (
    k === 'Enter' &&
    !e.repeat &&
    !online &&
    ((mode === 'home' && !panel) || spectating || mode === 'results')
  ) {
    e.preventDefault()
    act(survivor.name ? 'solo' : 'quick')
    return
  }
  if (mode !== 'play' || paused) return
  // OS key repeat after a pause is not a new movement gesture.
  if (e.repeat && !keys[k]) return
  if (spectating && (k === 'ArrowLeft' || k === 'ArrowRight')) {
    if (!e.repeat) cycle(k === 'ArrowLeft' ? -1 : 1)
    return
  }
  if (!spectating && !e.repeat) edges[k] = true
  keys[k] = true
  if (k === 'Space') e.preventDefault()
})
addEventListener('keyup', (e) => (keys[e.code] = false))
function loseFocus() {
  if (mode === 'play' && !paused) pause()
  else release()
  rotating = false
}
addEventListener('blur', loseFocus)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) loseFocus()
  else resetMouse()
})
addEventListener('focus', resetMouse)
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.addEventListener('pointerdown', (e) => {
  if (mode === 'home' && (!online || online.shopping)) {
    rotating = true
    canvas.setPointerCapture(e.pointerId)
  } else if (mode === 'play' && !paused) {
    if (spectating) return
    if (!ownsPointer()) {
      capture()
      return
    }
    if (e.button === 1) e.preventDefault()
    keys['Mouse' + e.button] = edges['Mouse' + e.button] = true
  }
})
addEventListener('pointerup', (e) => {
  rotating = false
  keys['Mouse' + e.button] = false
})
addEventListener('pointercancel', () => {
  rotating = false
  resetMouse()
  keys.Mouse0 = keys.Mouse2 = false
})
// The sole gameplay mouse stream. Never derive look from cursor position.
addEventListener(
  'mousemove',
  (e) => {
    if (rotating && mode === 'home') orbit.spin += e.movementX * 0.012
    else if (active() && ownsPointer()) look.move(e.movementX, e.movementY, cfg)
  },
  true,
)
$('world').addEventListener(
  'wheel',
  (e) => {
    if (mode === 'home' && main.querySelector('.rotate')) {
      e.preventDefault()
      orbit.fit = clamp(orbit.fit + e.deltaY * (e.deltaMode ? 0.05 : 0.001), 0.59, 1.26)
      return
    }
    if (mode === 'play' && !paused) {
      e.preventDefault()
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1)
      if (e.timeStamp - lastWheel > 170 || pixels * wheelPixels < 0) wheelPixels = 0
      lastWheel = e.timeStamp
      wheelPixels += pixels
      if (Math.abs(wheelPixels) < 45) return
      const direction = Math.sign(wheelPixels)
      const steps = Math.max(1, Math.floor(Math.abs(wheelPixels) / 120))
      wheelPixels = 0
      cfg.distance =
        distances[clamp(distances.indexOf(cfg.distance) + direction * steps, 0, distances.length - 1)]
      save('settings', cfg)
    }
  },
  { passive: false },
)
function frameLoop(now) {
  if (mode === 'unavailable') return
  const dt = Math.max(0, Math.min(0.25, (now - last) / 1000))
  last = Math.max(now, last)
  if (!paused || online) t += dt
  // An outstanding browser permission prompt must not spend a solo countdown.
  if (mode === 'play' && ((!paused && !request) || online)) {
    if (!paused) {
      const keyboard = +!!keys.KeyQ - +!!keys.KeyF
      ;[yaw, tilt] = look.advance(dt, keyboard)
    }
    if (online) networkFrame(now)
    else {
      acc += dt
      while (acc + 1e-10 >= 1 / 60) {
        renderPose.snapshot(g)
        if (g.practice) drill(g, controls(), yaw)
        else step(g, [controls()])
        acc = Math.max(0, acc - 1 / 60)
      }
    }
    feedback()
  }
  if (mode === 'play' && !paused && !spectating && !g.practice && !protectedPhase(g)) {
    const p = g.p[me]
    if (p.grip >= 0) $('hint').textContent = 'Turn toward the edge with WASD · Shove releases automatically'
    else if (p.held >= 0) $('hint').textContent = 'Space · Break the hold for 14 stamina'
    else if (survivor.matches < 3 && p.stamina < 15)
      $('hint').textContent = 'Release attack to recover stamina · Keep 14 to break a grab'
    else if (!ownsPointer() && !request) $('hint').textContent = 'Click arena for mouse look · Q / F to turn'
  }
  if (mode === 'play' && !paused && g.p[id].hp) {
    const value = Math.floor(g.p[id].step / 1.38)
    if (stamp !== value && g.p[id].y === 0) fx('step', 0.57)
    stamp = value
  }
  orbit.paused = paused
  const display = mode === 'play' && !online ? renderPose.sample(g, acc * 60) : g
  view.render(display, id, t, paused && !online ? 0 : dt, yaw, tilt, mode, cfg, orbit)
  if (show && now - frame >= 800) {
    $('stats').textContent =
      Math.round((count * 1000) / (now - frame)) +
      ' FPS  /  ' +
      view.gl.info.render.calls +
      ' calls  /  ' +
      view.gl.info.render.triangles +
      ' tris / ' +
      view.gl.info.memory.geometries +
      ' geo / ' +
      view.gl.info.memory.textures +
      ' tex'
    frame = now
    count = 0
  }
  count++
  requestAnimationFrame(frameLoop)
}
function leave() {
  const prev = online
  online = null
  prev?.ws.close()
}
function networkAction(a) {
  if (a === 'multi') {
    leave()
    panel = 'room'
    modal(
      'Multiplayer · Guests',
      'Private room',
      '<p>Invite friends with a five-character code. Bots fill vacant slots when the host starts.</p>' +
        button('create', 'Create room', 'primary') +
        '<p>Or join an existing room</p><div class="row"><input id="code" maxlength="5" placeholder="CODE" aria-label="Room code" style="text-transform:uppercase">' +
        button('join', 'Join') +
        '</div>' +
        button('back', 'Back'),
    )
    return
  }
  if (a === 'go' || a === 'again') {
    if (online?.ws.readyState === 1) online.ws.send(JSON.stringify({ type: 'start' }))
    return
  }
  let code = $('code')?.value.trim().toUpperCase()
  if (a === 'join' && code.length !== 5) {
    $('code').focus()
    return
  }
  let url =
    import.meta.env.VITE_ROOM_URL ||
    (location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/match'
  let ws = new WebSocket(url)
  const net = (online = {
    ws,
    shopping: a === 'wallet',
    ranked: a === 'rank',
    last: -1,
    host: false,
    ready: false,
    score: null,
    state: null,
    prev: null,
    id: 0,
    received: 0,
  })
  const fail = (msg) => {
    if (online !== net) return
    home()
    panel = 'room'
    modal(
      net.shopping ? 'Equipment store' : 'Private match',
      net.shopping ? 'Online locker unavailable' : 'Room unavailable',
      '<p>' +
        esc(msg) +
        '</p>' +
        button(net.shopping ? 'wallet' : 'multi', 'Try again', 'primary') +
        button('back', 'Back'),
    )
  }
  modal(net.shopping ? 'Online locker' : 'Private match', 'Connecting', button('back', 'Cancel'))
  ws.onclose = () => fail('Connection closed. Private matches require a running room server.')
  ws.onopen = () =>
    ws.send(
      JSON.stringify({
        type: a,
        code,
        name: survivor.name,
        look: { ...survivor.look, weapon: net.ranked ? loan : survivor.look.weapon },
        token: read('credential').token,
      }),
    )
  ws.onmessage = (e) => {
    if (online !== net) return
    let m = JSON.parse(e.data)
    if (m.type === 'locker') {
      if (m.token) save('credential', { token: m.token })
      if (net.shopping) {
        wallet = m.wallet
        wallet.look = roomLook(survivor.look, wallet)
        if (!item(selected)) selected = 'club'
        const it = item(selected)
        preview(
          m.note
            ? wallet.look
            : it.slot === 'outfit'
              ? dress(wallet.look, selected)
              : { ...wallet.look, [it.slot]: selected },
        )
        shop(wallet, selected, false, m.note || '', true)
      }
      return
    }
    if (m.type === 'account' || m.type === 'rating') {
      rank = { rating: m.rating, played: m.played, wins: m.wins, kos: m.kos }
      save('rated', rank)
      if (m.type === 'account') {
        save('credential', { token: m.token })
        modal(
          'Ranked   /   ' + m.rating + ' rating',
          'Finding rivals',
          '<p>Waiting for another survivor. The bracket expands after 25 seconds. Leaving an active ranked match counts as a loss.</p>' +
            button('back', 'Cancel'),
        )
      } else net.score = m
      return
    }
    if (m.type === 'error') {
      fail(m.text)
      return
    }
    if (m.type === 'lobby') {
      net.host = m.host
      me = m.id
      modal(
        'Lobby   /   ' + m.names.length + ' guests',
        'Room ' + m.code,
        '<p>' +
          m.names.map((n, i) => esc(n) + (i === me ? ' (you)' : '') + (i === 0 ? ' ★' : '')).join('　·　') +
          '</p><p>' +
          (8 - m.names.length) +
          ' CPU slots · Share this code with friends.</p>' +
          (m.host ? button('go', 'Start match', 'primary') : '<p>Waiting for host</p>') +
          button('back', 'Leave'),
      )
    }
    if (m.type === 'host') {
      net.host = m.host
      if (mode === 'results')
        results(g, me, ranking(g).indexOf(g.p[me]) + 1, true, m.host, survivor, report, net.score)
    }
    if (m.type === 'start') {
      net.last = -1
      net.state = null
      net.prev = null
      net.id = m.id
      net.host = m.host
      net.ready = false
    }
    if (m.type === 'state') {
      let next = m.game
      net.received = performance.now()
      if (!net.ready) {
        net.ready = true
        net.prev = null
        start(next, net.id)
      } else {
        net.prev = net.state
        if (next.winner >= 0) net.prev = null
      }
      net.state = next
      g = next
      if (next.winner >= 0 && mode === 'play') feedback()
    }
  }
}
function networkFrame(now) {
  const n = online
  if (
    !spectating &&
    n.state?.p[me].hp &&
    n.ws.readyState === 1 &&
    (now - n.last >= 25 || Object.keys(edges).length)
  ) {
    n.ws.send(JSON.stringify({ type: 'input', ...controls() }))
    n.last = now
  }
  if (n.prev) {
    let alpha = clamp((now - n.received) / 50, 0, 1)
    g = {
      ...n.state,
      p: n.state.p.map((p, i) => {
        let prev = n.prev.p[i]
        // Interpolate the displayed actor and tracking target together.
        // A short local lead keeps the snapshot delay below one network tick.
        const k = p.hp ? alpha : 1
        const lead = i === me && p.hp ? 0.032 : 0
        return {
          ...p,
          x: prev.x + (p.x - prev.x) * k + (prev.vx + (p.vx - prev.vx) * k) * lead,
          z: prev.z + (p.z - prev.z) * k + (prev.vz + (p.vz - prev.vz) * k) * lead,
          y: prev.y + (p.y - prev.y) * k,
        }
      }),
    }
  }
}
if (view) {
  home()
  $('boot').hidden = true
  requestAnimationFrame(frameLoop)
}
