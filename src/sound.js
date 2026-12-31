let ac,
  bus,
  noise,
  disabled = false
export function audio(level) {
  if (!window.AudioContext || disabled) return
  try {
    if (!ac) {
      ac = new AudioContext()
      bus = ac.createGain()
      bus.connect(ac.destination)
      noise = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate)
      let v = noise.getChannelData(0)
      for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1
    }
    bus.gain.value = level * 0.007
    if (ac.state === 'suspended') ac.resume().catch(() => {})
  } catch {
    // A disabled device must never block the initiating play or menu action.
    disabled = true
    ac?.close?.().catch(() => {})
    ac = null
  }
}
function sound(from, to, len, vol, rough = false, offset = 0) {
  if (!ac) return
  let t = ac.currentTime + offset,
    n = rough ? ac.createBufferSource() : ac.createOscillator(),
    s = ac.createGain(),
    f = ac.createBiquadFilter()
  if (rough) {
    n.buffer = noise
    f.type = 'lowpass'
  } else {
    n.type = 'triangle'
    f.type = 'allpass'
  }
  let freq = rough ? f.frequency : n.frequency
  freq.setValueAtTime(from, t)
  freq.exponentialRampToValueAtTime(to, t + len)
  s.gain.setValueAtTime(0.001, t)
  s.gain.linearRampToValueAtTime(vol, t + 0.009)
  s.gain.exponentialRampToValueAtTime(0.001, t + len)
  n.connect(f).connect(s).connect(bus)
  n.start(t)
  n.stop(t + len + 0.02)
}
export function fx(type, gain = 1) {
  const hit = (f, t, l, v, r = false, off = 0) => sound(f, t, l, v * gain, r, off)
  switch (type) {
    case 'grab':
    case 'break':
      hit(1240, 137, 0.14, 0.47, true)
      hit(194, 76, 0.13, 0.32)
      hit(2547, 550, 0.106, 0.36, true, 0.028)
      break
    case 'wood':
      hit(2400, 108, 0.22, 0.8, true)
      hit(900, 218, 0.22, 0.7, true, 0.07)
      hit(110, 67, 0.19, 0.45, false, 0.1)
      break
    case 'shove':
    case 'edge':
      hit(91, 38, 0.24, 0.67)
      hit(1080, 122, 0.19, 0.63, true)
      hit(152, 61, 0.125, 0.42, false, 0.04)
      break
    case 'gate':
      hit(196, 46, 0.33, 0.48, true)
      break
    case 'lanes':
    case 'escape':
    case 'resume':
      hit(245, 96, 0.18, 0.42)
      hit(1290, 580, 0.17, 0.46, true)
      break
    case 'club':
      hit(100, 39, 0.32, 0.94)
      hit(901, 78, 0.27, 0.8, true)
      hit(178, 64, 0.14, 0.57, false, 0.063)
      break
    case 'baton':
      hit(1840, 513, 0.087, 0.37)
      hit(3980, 237, 0.11, 0.58, true)
      hit(133, 61, 0.16, 0.57)
      break
    case 'block':
    case 'shield':
      hit(880, 180, 0.165, 0.41)
      hit(2870, 774, 0.24, 0.64, true)
      hit(258, 73, 0.192, 0.59, false, 0.034)
      break
    case 'hit':
      hit(144, 49, 0.17, 0.92)
      hit(2100, 140, 0.166, 0.73, true)
      hit(7100, 340, 0.082, 0.48, true, 0.033)
      hit(212, 66, 0.108, 0.22, false, 0.06)
      break
    case 'reach':
    case 'dash':
    case 'swing':
      hit(270, 1450, 0.245, 0.38, true)
      hit(550, 122, 0.18, 0.31, true, 0.103)
      break
    case 'out':
      hit(633, 83, 0.38, 0.54, true, 0.24)
      hit(104, 39, 0.23, 0.68, false, 0.285)
      hit(1491, 176, 0.27, 0.36, true, 0.38)
      break
    case 'rewrite':
    case 'lock':
    case 'win':
    case 'rule':
    case 'overtime':
    case 'siren':
      hit(592, 181, 0.47, 0.42, true)
      hit(1341, 242, 0.09, 0.49, true, 0.19)
      hit(82, 45, 0.26, 0.45, false, 0.29)
      if (ac && type === 'siren') {
        const tone = ac.createOscillator(),
          gainNode = ac.createGain(),
          filter = ac.createBiquadFilter(),
          now = ac.currentTime
        tone.type = 'sawtooth'
        filter.type = 'bandpass'
        filter.frequency.value = 795
        filter.Q.value = 1.8
        tone.frequency.setValueAtTime(258, now)
        tone.frequency.linearRampToValueAtTime(424, now + 0.43)
        tone.frequency.linearRampToValueAtTime(362, now + 0.89)
        gainNode.gain.setValueAtTime(0.001, now)
        gainNode.gain.linearRampToValueAtTime(0.23 * gain, now + 0.19)
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 1.04)
        tone.connect(filter).connect(gainNode).connect(bus)
        tone.start(now)
        tone.stop(now + 1.06)
      }
      break
    case 'tick':
      hit(1380, 546, 0.09, 0.39, true)
      hit(245, 173, 0.15, 0.28)
      break
    case 'step':
      hit(720, 146, 0.12, 0.32, true)
      hit(97, 55, 0.128, 0.16)
      break
    case 'click':
      hit(1580, 415, 0.089, 0.27, true)
      hit(347, 141, 0.072, 0.13)
  }
}
// The public address system uses an installed English voice only. The same call is captioned.
let current = null
export function silence() {
  if (current) {
    window.speechSynthesis.cancel()
    current = null
  }
}
export function announce(msg, cfg) {
  if (!cfg.pa || !cfg.volume || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return
  let voice = window.speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith('en'))
  if (!voice) return
  silence()
  let line = new SpeechSynthesisUtterance(msg.replace(/[·/]/g, '. '))
  line.voice = voice
  line.rate = 0.99
  line.volume = cfg.volume * 0.008
  line.pitch = 0.77
  current = line
  line.onend = line.onerror = () => {
    if (current === line) current = null
  }
  window.speechSynthesis.speak(line)
}
