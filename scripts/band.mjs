/*
 * A small band for the scripts that make music: instruments that play into a loop,
 * the same every time. A step is a sixteenth note, and a pitch is a MIDI number.
 */
/* global Buffer */
import { writeFileSync } from "node:fs"

/** Samples a second: more than the game's sounds have, for the cymbals. */
export const SR = 44100
export const TAU = Math.PI * 2
export const hz = (m) => 440 * 2 ** ((m - 69) / 12)
// Resonant low-pass (state variable), its cutoff a function of time
export function svf(cut, q) {
  let a = 0,
    b = 0
  return (x, t) => {
    const g = Math.tan((Math.PI * Math.min(cut(t), 15000)) / SR),
      k = 1 / q
    const h = (x - (k + g) * a - b) / (1 + g * (g + k)),
      bp = g * h + a,
      lp = g * bp + b
    a = g * h + bp
    b = g * bp + lp
    return { lp, bp, hp: h }
  }
}

export const saw = (p) => {
  let s = 0
  for (let h = 1; h <= 14; h++) s += Math.sin(p * h) / h
  return s * 0.6
}
export const gate = (t, len, rel = 0.04) =>
  t < len ? Math.min(1, t / 0.002) : Math.exp(-(t - len) / rel)

/** The chord at a step, of a list of [step, notes, bass note]. */
export const chordAt = (ch, s) => ch.filter((c) => c[0] <= s).at(-1)

/**
 * `swing` is how late every second step is, as a share of a step, and `sway` how
 * many seconds late any step is, which must come round with the loop. With
 * `onNote`, each note is told to it instead of being played. Only notes at steps that
 * `plays` says so of are heard.
 */
export function createBand({
  bpm,
  bars,
  swing = 0,
  sway = () => 0,
  onNote,
  plays = () => true,
}) {
  const S16 = 60 / bpm / 4
  const N = Math.round(bars * 16 * S16 * SR)
  let seed = 7
  const rnd = () =>
    ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1
  const bus = () => [new Float64Array(N), new Float64Array(N)]
  let dry = bus(),
    wet = bus(),
    duck = new Float64Array(N).fill(1)
  const at = (s) => (s + (Math.floor(s) % 2 ? swing : 0)) * S16 + sway(s)
  // Tails wrap round to the start, so that the loop has no seam.
  function put(step, secs, gain, pan, send, f) {
    if (!plays(step)) return
    if (onNote) return onNote({ step, secs, gain, pan, send, f })
    const from = Math.round(at(step) * SR),
      n = Math.round(secs * SR)
    const l = Math.cos(((pan + 1) * Math.PI) / 4),
      r = Math.sin(((pan + 1) * Math.PI) / 4)
    for (let i = 0; i < n; i++) {
      const v = f(i / SR, i) * gain * Math.min(1, (n - i) / 200),
        k = (from + i) % N
      dry[0][k] += v * l
      dry[1][k] += v * r
      wet[0][k] += v * l * send
      wet[1][k] += v * r * send
    }
  }
  function bass(s, m, steps, g = 1) {
    const f = hz(m),
      len = steps * S16 * 0.82,
      flt = svf((t) => 180 + 2100 * g * Math.exp(-t / 0.07), 2.2)
    put(s, len + 0.15, 0.34 * g, 0, 0, (t) => {
      const p = TAU * f * t
      return (
        (Math.tanh(flt(saw(p), t).lp * 1.6) + 0.55 * Math.sin(p)) *
        gate(t, len) *
        Math.exp(-t / 0.9)
      )
    })
  }
  // Upright piano past its best: three strings a little apart
  function piano(s, m, steps, g = 1, pan = -0.15) {
    const f = hz(m),
      len = steps * S16 * 0.95,
      det = [0.9968, 1, 1.0036]
    put(s, len + 0.35, 0.115 * g, pan, 0.3, (t) => {
      let v = 0
      for (let h = 1; h <= 9 && f * h < 12000; h++) {
        const a =
            (Math.exp(-t * (1.3 + h * 0.9)) / h ** 1.15) * (h === 7 ? 0.3 : 1),
          st = h * Math.sqrt(1 + 0.0004 * h * h)
        for (const d of det) v += a * Math.sin(TAU * f * d * st * t + h)
      }
      return v * gate(t, len, 0.09)
    })
  }
  function clav(s, notes, steps, g = 1) {
    const len = steps * S16 * 0.6
    for (const m of notes) {
      const f = hz(m),
        wah = svf(
          (t) => 500 + 2300 * Math.exp(-(((t - 0.035) / 0.05) ** 2)),
          3.5,
        )
      put(s, len + 0.08, 0.13 * g, 0.45, 0.12, (t) => {
        const p = TAU * f * t
        return (
          wah(saw(p) - saw(p + 1.1), t).bp *
          gate(t, len, 0.02) *
          Math.exp(-t / 0.25)
        )
      })
    }
  }
  function rhodes(s, notes, steps, g = 1) {
    const len = steps * S16
    notes.forEach((m, i) => {
      const f = hz(m)
      put(s, len + 0.5, 0.075 * g, -0.4 + i * 0.12, 0.35, (t) => {
        const p = TAU * f * t
        return (
          Math.sin(
            p +
              1.3 * Math.exp(-t / 0.35) * Math.sin(p) +
              0.25 * Math.exp(-t / 0.05) * Math.sin(14 * p),
          ) *
          Math.exp(-t / 1.4) *
          (1 + 0.18 * Math.sin(TAU * 5 * t)) *
          gate(t, len, 0.14)
        )
      })
    })
  }
  function brass(s, notes, steps, g = 1) {
    const len = steps * S16 * 0.75
    notes.forEach((m, i) => {
      const flt = svf(
        (t) => 400 + 2900 * Math.min(1, t / 0.04) * Math.exp(-t / 0.3),
        0.9,
      )
      put(s, len + 0.12, 0.085 * g, 0.2 - i * 0.2, 0.35, (t) => {
        const p = TAU * hz(m) * (t - 0.0006 * Math.exp(-t / 0.02))
        return (
          flt(saw(p) + saw(p * 1.004), t).lp *
          Math.min(1, t / 0.015) *
          gate(t, len, 0.04)
        )
      })
    })
  }
  function kick(s, g = 1) {
    put(
      s,
      0.32,
      0.85 * g,
      0,
      0,
      (t) =>
        Math.sin(TAU * (47 * t + 5.2 * (1 - Math.exp(-t / 0.028)))) *
          Math.exp(-t / 0.1) +
        rnd() * 0.12 * Math.exp(-t / 0.003),
    )
    if (!plays(s)) return
    const k = Math.round(at(s) * SR)
    for (let i = 0; i < 6000; i++)
      duck[(k + i) % N] = Math.min(
        duck[(k + i) % N],
        1 - 0.22 * g * (1 - i / 6000),
      )
  }
  function snare(s, g = 1) {
    const f = svf(() => 1900, 0.7)
    put(
      s,
      0.25,
      0.42 * g,
      0.05,
      0.25,
      (t) =>
        f(rnd(), t).hp * 0.7 * Math.exp(-t / 0.055) +
        Math.sin(TAU * (185 * t + 1.2 * (1 - Math.exp(-t / 0.012)))) *
          0.75 *
          Math.exp(-t / 0.05),
    )
  }
  function hat(s, g = 1, open = false) {
    const f = svf(() => 7500, 0.8),
      d = open ? 0.11 : 0.022
    put(
      s,
      d * 5,
      0.13 * g,
      -0.3,
      0.04,
      (t) => f(rnd(), t).hp * Math.exp(-t / d),
    )
  }

  function pizz(s, m, g = 1, pan = 0.2) {
    const f = hz(m)
    put(s, 0.6, 0.2 * g, pan, 0.45, (t) => {
      let v = 0
      for (let h = 1; h <= 8; h++)
        v += (Math.sin(TAU * f * h * t) / h ** 1.3) * Math.exp(-t * (6 + h * 5))
      return v * Math.min(1, t / 0.002)
    })
  }
  function bassoon(s, m, steps, g = 1) {
    const f = hz(m),
      len = steps * S16 * 0.72,
      a = svf(() => 520, 2.5),
      b = svf(() => 1150, 3)
    put(s, len + 0.12, 0.2 * g, -0.1, 0.4, (t) => {
      const x = saw(TAU * f * t + 0.05 * Math.sin(TAU * 5.2 * t))
      return (
        (a(x, t).bp + 0.35 * b(x, t).bp + 0.25 * Math.sin(TAU * f * t)) *
        Math.min(1, t / 0.018) *
        gate(t, len, 0.04)
      )
    })
  }
  function drums(o, { fill = false, light = false } = {}) {
    for (let b = 0; b < 4; b++) {
      const s = o + b * 16
      for (const k of b % 2 ? [0, 3, 10] : [0, 7, 10]) kick(s + k, k ? 0.8 : 1)
      if (!light) {
        for (const k of [4, 12]) snare(s + k)
        for (const k of [7, 9, 15]) snare(s + k, 0.16)
      } else for (const k of [4, 12]) snare(s + k, 0.35)
      for (let i = 0; i < 16; i++)
        if (!light || i % 2 === 0)
          hat(s + i, [1, 0.4, 0.75, 0.45][i % 4], i === 14 && b % 2 === 1)
    }
    if (fill)
      [56, 58, 59, 61, 62, 63].forEach((k, i) => snare(o + k, 0.45 + i * 0.09))
  }
  // A small room. Run twice round, keeping the second, so its tail wraps as well.
  function room(x, off) {
    const out = new Float64Array(N)
    for (const d of [1116, 1277, 1422, 1557]) {
      const b = new Float64Array(d + off)
      let k = 0,
        lp = 0
      for (let i = 0; i < 2 * N; i++) {
        const y = b[k]
        lp = y * 0.6 + lp * 0.4
        b[k] = x[i % N] + lp * 0.76
        k = (k + 1) % b.length
        if (i >= N) out[i - N] += y * 0.2
      }
    }
    return out
  }

  /** What `play` plays, as left and right. Only what is `driven` is squeezed. */
  function stem(play, driven = true) {
    dry = bus()
    wet = bus()
    duck = new Float64Array(N).fill(1)
    play()
    return [0, 1].map((c) => {
      const w = room(wet[c], c * 23)
      return dry[c].map((v, i) =>
        driven ? Math.tanh((v * duck[i] + w[i]) * 1.1) : v + w[i],
      )
    })
  }
  return {
    S16,
    N,
    rnd,
    put,
    bass,
    piano,
    clav,
    rhodes,
    brass,
    kick,
    snare,
    hat,
    pizz,
    bassoon,
    drums,
    stem,
  }
}

/** Writes samples from -1 to 1 to a file with one channel. */
export function writeMono(file, x, rate) {
  const p = Buffer.alloc(44 + x.length * 2)
  p.write("RIFF", 0)
  p.writeUInt32LE(36 + x.length * 2, 4)
  p.write("WAVEfmt ", 8)
  p.writeUInt32LE(16, 16)
  p.writeUInt16LE(1, 20)
  p.writeUInt16LE(1, 22)
  p.writeUInt32LE(rate, 24)
  p.writeUInt32LE(rate * 2, 28)
  p.writeUInt16LE(2, 32)
  p.writeUInt16LE(16, 34)
  p.write("data", 36)
  p.writeUInt32LE(x.length * 2, 40)
  x.forEach((v, i) => p.writeInt16LE(Math.round(v * 32000), 44 + i * 2))
  writeFileSync(file, p)
}

/** Writes left and right to a file, `gain` times as loud. */
export function writeStereo(file, x, gain) {
  const n = x[0].length,
    p = Buffer.alloc(44 + n * 4)
  p.write("RIFF", 0)
  p.writeUInt32LE(36 + n * 4, 4)
  p.write("WAVEfmt ", 8)
  p.writeUInt32LE(16, 16)
  p.writeUInt16LE(1, 20)
  p.writeUInt16LE(2, 22)
  p.writeUInt32LE(SR, 24)
  p.writeUInt32LE(SR * 4, 28)
  p.writeUInt16LE(4, 32)
  p.writeUInt16LE(16, 34)
  p.write("data", 36)
  p.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++)
    for (const c of [0, 1])
      p.writeInt16LE(Math.round(x[c][i] * gain * 32767), 44 + i * 4 + c * 2)
  writeFileSync(file, p)
}
