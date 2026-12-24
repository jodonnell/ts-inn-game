/*
 * The snores of children, for the scripts that make music: a loose palate flaps in the air
 * going in, catches, and the breath blows out.
 */
import { SR, TAU } from "./band.mjs"
import { createNoise, smooth as ease } from "./wav.mjs"

const formant = () => {
  let a = 0,
    b = 0
  return (x, hertz, q) => {
    const g = Math.tan((Math.PI * hertz) / SR),
      k = 1 / q
    const h = (x - (k + g) * a - b) / (1 + g * (g + k)),
      bp = g * h + a,
      lp = g * bp + b
    a = g * h + bp
    b = g * bp + lp
    return bp * k
  }
}

/** `flaps` a second as it begins and ends; `mouth` is [hertz, q, size]. */
export const SLEEPERS = {
  // The whistler's bigger sibling: deeper, and blows instead of whistling
  snuffler: {
    seed: 58,
    flaps: [31, 43],
    ring: 0.0045,
    mouth: [
      [500, 3, 0.9],
      [1220, 4, 0.8],
      [2450, 3, 0.4],
    ],
    air: 0.24,
    shoo: 0.5,
    whistle: 0,
  },
  // "Honk... shooo", as in cartoons
  honk: {
    seed: 21,
    flaps: [46, 62],
    ring: 0.006,
    mouth: [
      [380, 4, 1],
      [880, 5, 0.8],
      [1700, 4, 0.4],
      [2900, 2, 0.2],
    ],
    air: 0.08,
    shoo: 0.95,
    whistle: 0,
  },
  // A small snuffle, and a whistle through the nose
  whistler: {
    seed: 33,
    flaps: [34, 48],
    ring: 0.004,
    mouth: [
      [620, 3, 0.8],
      [1500, 4, 0.8],
      [2800, 3, 0.4],
    ],
    air: 0.22,
    shoo: 0.16,
    whistle: 0.3,
  },
}
/** How long a snore takes, in seconds */
export const LASTS = 2.3
const IN = 1.12,
  OUT = 1.3
export const snore = ({ seed, flaps, ring, mouth, air, shoo, whistle }) => {
  const r = createNoise(seed),
    n = Math.round(LASTS * SR)
  const bands = mouth.map(formant),
    [s1, s2] = [formant(), formant()]
  const inn = new Float64Array(n),
    out = new Float64Array(n)
  let next = 0.05,
    since = 9,
    size = 1,
    count = 0,
    phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR,
      share = t / IN
    if (t >= next && share < 1) {
      const rate = flaps[0] + (flaps[1] - flaps[0]) * share
      // No two flaps alike, and every other one falls short
      next = t + (1 + 0.22 * r()) / rate
      size = (count++ % 2 ? 0.6 : 1) * (1 + 0.35 * r())
      since = 0
    }
    // Swells all the way, and catches at the end
    const loud =
      share < 1
        ? (0.15 + 0.85 * ease(share * 1.15)) *
          ease(t / 0.1) *
          ease((IN - t) / 0.035)
        : 0
    const flap = size * Math.exp(-since / ring) * ease(since / 0.0008)
    const x = loud * (flap * (0.75 + 0.8 * r()) + air * r())
    inn[i] = mouth.reduce(
      (sum, [f, q, g], k) => sum + g * bands[k](x, f * (1 + 0.12 * share), q),
      0,
    )
    since += 1 / SR
    const o = (t - OUT) / (LASTS - OUT)
    if (o > 0) {
      const puff = ease(o / 0.12) * (1 - ease(o))
      // From "sh" to "oo"
      const hiss =
        s1(r(), 2700 - 1500 * ease(o), 1.6) +
        0.8 * s2(r(), 900 - 450 * ease(o), 2)
      phase += (TAU * (1750 - 850 * ease(o) + 25 * Math.sin(TAU * 7 * t))) / SR
      out[i] = puff * (shoo * hiss + whistle * Math.sin(phase))
    }
  }
  const most = inn.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  return inn.map((v, i) => Math.tanh((2.2 * v) / most) * 0.95 + out[i])
}
