// 도둑잡기의 소리. 음원 파일 없이 브라우저가 그 자리에서 만든다(WebAudio).
// 브라우저는 사용자가 화면을 누르기 전에는 소리를 막으므로, 누르는 순간 unlock()을 불러 준다.

export type SoundMode = 'all' | 'sfx' | 'off'
const KEY = 'thief_sound'
const ORDER: SoundMode[] = ['all', 'sfx', 'off']

let ctx: AudioContext | null = null
let sfx: GainNode
let music: GainNode
let noiseBuffer: AudioBuffer

const listeners = new Set<() => void>()
export function subscribeSound(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function soundMode(): SoundMode {
  try {
    const saved = localStorage.getItem(KEY) as SoundMode
    return ORDER.includes(saved) ? saved : 'all'
  } catch {
    return 'all'
  }
}

/** 모두 켬 → 음악만 끔 → 모두 끔 */
export function nextSoundMode(): SoundMode {
  const mode = ORDER[(ORDER.indexOf(soundMode()) + 1) % ORDER.length]
  try { localStorage.setItem(KEY, mode) } catch { /* 저장이 막힌 브라우저에서는 이번 방문에만 켜진 채로 둔다 */ }
  applyMode()
  listeners.forEach((notify) => notify())
  return mode
}

function applyMode() {
  if (!ctx) return
  const mode = soundMode()
  sfx.gain.setTargetAtTime(mode === 'off' ? 0 : 1.3, ctx.currentTime, 0.02)
  music.gain.setTargetAtTime(mode === 'all' ? 0.1 : 0, ctx.currentTime, 0.15)
}

export function unlock() {
  if (typeof AudioContext === 'undefined') return
  if (!ctx) {
    ctx = new AudioContext()
    build(ctx)
    applyMode()
  }
  if (ctx.state !== 'running') void ctx.resume() // 아이폰은 전화가 오면 'interrupted'가 된다
}

function build(context: BaseAudioContext) {
  // 소리가 겹쳐도 찢어지지 않게 마지막에 한 번 눌러 준다
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.connect(context.destination)
  sfx = context.createGain()
  sfx.connect(limiter)
  music = context.createGain()
  music.connect(limiter)
  noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate)
  const data = noiseBuffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
}

// ─── 재료 ───

interface Tone { f: number; to?: number; at?: number; dur: number; type?: OscillatorType; vol?: number; attack?: number; cut?: number }

function tone(out: AudioNode, t0: number, { f, to = f, at = 0, dur, type = 'sine', vol = 0.3, attack = 0.005, cut }: Tone) {
  const c = out.context
  const t = t0 + at
  const osc = c.createOscillator()
  const amp = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f, t)
  if (to !== f) osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  amp.gain.setValueAtTime(0.0001, t)
  amp.gain.exponentialRampToValueAtTime(vol, t + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  if (cut) {
    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = cut
    osc.connect(filter).connect(amp)
  } else {
    osc.connect(amp)
  }
  amp.connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

interface Hiss { f: number; to?: number; at?: number; dur: number; q?: number; vol?: number; attack?: number }

/** 잡음을 걸러 만든 소리: 카드 스치는 소리, 북, 손가락 튕기기 */
function hiss(out: AudioNode, t0: number, { f, to = f, at = 0, dur, q = 1, vol = 0.3, attack = 0.004 }: Hiss) {
  const c = out.context
  const t = t0 + at
  const src = c.createBufferSource()
  const filter = c.createBiquadFilter()
  const amp = c.createGain()
  src.buffer = noiseBuffer
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(f, t)
  if (to !== f) filter.frequency.exponentialRampToValueAtTime(to, t + dur)
  amp.gain.setValueAtTime(0.0001, t)
  amp.gain.exponentialRampToValueAtTime(vol, t + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(filter).connect(amp).connect(out)
  src.start(t, Math.random() * 0.5)
  src.stop(t + dur + 0.05)
}

/** 0이 가운데 라(A4)인 반음 번호 */
const note = (n: number) => 440 * 2 ** (n / 12)

/** 맑은 종소리 */
const bell = (out: AudioNode, t: number, n: number, at = 0, vol = 0.22, dur = 0.7) => {
  tone(out, t, { f: note(n), at, dur, vol })
  tone(out, t, { f: note(n) * 2.76, at, dur: dur * 0.45, vol: vol * 0.3 })
}

const SOUNDS = {
  tap: (o, t) => tone(o, t, { f: 620, to: 480, dur: 0.07, vol: 0.28 }),
  /** 카드를 짚는다 */
  aim: (o, t) => { hiss(o, t, { f: 3200, dur: 0.06, vol: 0.6, q: 2 }); tone(o, t, { f: 880, to: 1100, dur: 0.09, vol: 0.24 }) },
  /** 카드를 뽑는다 */
  draw: (o, t) => hiss(o, t, { f: 500, to: 3800, dur: 0.26, vol: 1.3, q: 1.4, attack: 0.06 }),
  flip: (o, t) => { hiss(o, t, { f: 1800, dur: 0.06, vol: 1.3, q: 1.5 }); hiss(o, t, { f: 900, at: 0.06, dur: 0.08, vol: 1.2, q: 1.5 }) },
  keep: (o, t) => { hiss(o, t, { f: 1400, to: 500, dur: 0.18, vol: 0.8 }); tone(o, t, { f: 300, to: 210, at: 0.05, dur: 0.2, vol: 0.26, type: 'triangle' }) },
  pair: (o, t) => { bell(o, t, 10); bell(o, t, 15, 0.09); bell(o, t, 22, 0.18, 0.14) },
  item: (o, t) => [3, 7, 10, 15].forEach((n, i) => tone(o, t, { f: note(n), at: i * 0.055, dur: 0.18, type: 'square', vol: 0.16, cut: 2600 })),
  /** 빵도둑을 뽑았다 */
  thief: (o, t) => {
    ;[-24, -23, -18].forEach((n) => tone(o, t, { f: note(n), dur: 0.9, type: 'sawtooth', vol: 0.2, cut: 900, attack: 0.02 }))
    ;[3, 2, 1, 0].forEach((n, i) => tone(o, t, { f: note(n), at: 0.1 + i * 0.13, dur: 0.2, type: 'triangle', vol: 0.2 }))
  },
  /** 빵도둑을 떠넘겼다 */
  relief: (o, t) => { tone(o, t, { f: 420, to: 1500, dur: 0.34, vol: 0.2 }); bell(o, t, 19, 0.34, 0.16, 0.4) },
  escape: (o, t) => [[-2, 0], [3, 0.12], [7, 0.24], [10, 0.36], [7, 0.52], [10, 0.64]].forEach(([n, at]) => {
    tone(o, t, { f: note(n), at, dur: 0.24, type: 'square', vol: 0.11, cut: 3000 })
    tone(o, t, { f: note(n - 12), at, dur: 0.24, type: 'triangle', vol: 0.16 })
  }),
  lose: (o, t) => [[-7, -8, 0, 0.34], [-8, -9, 0.38, 0.34], [-9, -10, 0.76, 0.34], [-10, -14, 1.14, 1]].forEach(([a, b, at, dur]) =>
    tone(o, t, { f: note(a), to: note(b), at, dur, type: 'sawtooth', vol: 0.2, cut: 1100, attack: 0.04 })),
  siren: (o, t) => [0, 1, 2, 3].forEach((i) => tone(o, t, { f: i % 2 ? 880 : 620, to: i % 2 ? 620 : 880, at: i * 0.2, dur: 0.21, type: 'triangle', vol: 0.24, attack: 0.02 })),
  drum: (o, t) => {
    for (let i = 0; i < 34; i++) hiss(o, t, { f: 240, at: i * 0.045, dur: 0.07, vol: 0.4 + i * 0.045, q: 0.8 })
  },
  hit: (o, t) => { hiss(o, t, { f: 5200, dur: 0.9, vol: 0.4, q: 0.6 }); tone(o, t, { f: 130, to: 50, dur: 0.3, vol: 0.5 }); [3, 7, 10].forEach((n) => tone(o, t, { f: note(n), at: 0.04, dur: 0.7, type: 'sawtooth', vol: 0.1, cut: 2400 })) },
  miss: (o, t) => [0, 0.22].forEach((at) => tone(o, t, { f: 150, to: 128, at, dur: 0.19, type: 'square', vol: 0.2, cut: 900 })),
  phone: (o, t) => [0, 0.42].forEach((start) => { for (let i = 0; i < 8; i++) tone(o, t, { f: i % 2 ? 1480 : 1180, at: start + i * 0.036, dur: 0.05, vol: 0.18 }) }),
  /** 가게 문에 달린 종: 내 차례 */
  door: (o, t) => { bell(o, t, 19, 0, 0.24, 0.5); bell(o, t, 14, 0.13, 0.24, 0.8) },
  tick: (o, t) => { hiss(o, t, { f: 2600, dur: 0.04, vol: 1.2, q: 4 }); tone(o, t, { f: 1000, dur: 0.05, vol: 0.3 }) },
  pop: (o, t) => tone(o, t, { f: 340, to: 760, dur: 0.09, vol: 0.26 }),
  splat: (o, t) => { hiss(o, t, { f: 900, to: 260, dur: 0.18, vol: 1.3, q: 0.8 }); tone(o, t, { f: 210, to: 90, dur: 0.15, vol: 0.4 }) },
  spin: (o, t) => [0, 0.13, 0.26].forEach((at) => hiss(o, t, { f: 420, to: 1700, at, dur: 0.17, vol: 0.9, attack: 0.06 })),
  gong: (o, t) => { [-29, -22, -17.4].forEach((n) => tone(o, t, { f: note(n), dur: 1.8, vol: 0.3, type: 'triangle' })); hiss(o, t, { f: 420, dur: 0.5, vol: 0.4, q: 0.5 }) },
  /** 마감을 알리는 괘종시계 */
  chime: (o, t) => [0, 0.62, 1.24].forEach((at) => { bell(o, t, -5, at, 0.3, 1.1); bell(o, t, -17, at, 0.22, 1.3) }),
} satisfies Record<string, (out: AudioNode, t: number) => void>

export type SoundName = keyof typeof SOUNDS

export function play(name: SoundName) {
  if (!ctx || ctx.state !== 'running' || soundMode() === 'off') return
  SOUNDS[name](sfx, ctx.currentTime + 0.01)
}

// ─── 배경음악: 살금살금 걷는 스윙 ───

const BASS = [
  [-24, -21, -17, -19], [-24, -21, -18, -17], [-19, -16, -12, -14], [-19, -21, -22, -25],
  [-24, -17, -14, -15], [-16, -17, -19, -21], [-22, -19, -16, -25], [-24, null, -17, null],
] as const
/** 비브라폰이 가끔 얹는 짧은 가락: [박, 음] */
const LICKS: readonly (readonly [number, number])[][] = [
  [[0.66, 3], [1, 7], [1.66, 6], [2, 5], [2.66, 3]],
  [[1, 12], [1.66, 10], [2, 7], [3, 6]],
  [[0, 0], [0.66, 3], [2, 5], [2.66, 6], [3, 7]],
  [[2.66, 7], [3, 3], [3.66, 0]],
  [[0.66, 12], [1.66, 12], [2.66, 11], [3, 10]],
]

let timer: ReturnType<typeof setInterval> | null = null
let beat = 0
let nextBeat = 0
let tense = false

/** 마감이나 대결에 들어가면 박자가 빨라진다 */
export function setTense(value: boolean) { tense = value }

export function startMusic() {
  if (timer || !ctx) return
  beat = 0
  nextBeat = ctx.currentTime + 0.15
  timer = setInterval(() => {
    if (!ctx) return
    // 화면을 가리면 이 타이머가 느려져 박자가 끊기므로 음악을 쉰다
    if (ctx.state !== 'running' || soundMode() !== 'all' || document.hidden) { nextBeat = Math.max(nextBeat, ctx.currentTime + 0.1); return }
    while (nextBeat < ctx.currentTime + 0.35) {
      const length = 60 / (tense ? 148 : 112)
      playBeat(music, nextBeat, beat, length)
      nextBeat += length
      beat++
    }
  }, 120)
}

export function stopMusic() {
  if (timer) clearInterval(timer)
  timer = null
}

function playBeat(out: AudioNode, t: number, index: number, length: number) {
  const bar = Math.floor(index / 4)
  const inBar = index % 4
  const bass = BASS[bar % 8][inBar]
  if (bass !== null) {
    tone(out, t, { f: note(bass), dur: 0.34, type: 'triangle', vol: 0.85, attack: 0.008 })
    tone(out, t, { f: note(bass + 12), dur: 0.12, vol: 0.2 })
  }
  if (inBar % 2 === 1) hiss(out, t, { f: 2100, dur: 0.07, vol: 0.55, q: 3 }) // 손가락 튕기기
  if (tense) hiss(out, t, { f: 7000, at: length * 0.66, dur: 0.05, vol: 0.4, q: 1 })
  if (inBar === 0 && bar % 2 === 1) {
    for (const [at, n] of LICKS[Math.floor(Math.random() * LICKS.length)]) {
      tone(out, t, { f: note(n), at: at * length, dur: 0.6, vol: 0.32 })
      tone(out, t, { f: note(n + 24), at: at * length, dur: 0.16, vol: 0.06 })
    }
  }
}
