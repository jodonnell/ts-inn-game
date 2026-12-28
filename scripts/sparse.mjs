/*
 * What the pieces share that are mostly silence: the air of an empty place, which is never the
 * same one twice, and what joins in only to break off. See scripts/riffs.
 */
import { SR, svf, TAU } from "./band.mjs"

const noiseFrom = (seed) => {
  let now = seed
  return () => ((now = (now * 48271) % 2147483647) / 2 ** 30 - 1) * 0.999
}
/** Something that wanders between 0 and 1, and goes round with so many seconds */
const wanders = (seconds, [a, b, c]) => {
  const round = TAU / seconds
  return (t) =>
    0.5 +
    0.25 * Math.sin(a * round * t) +
    0.15 * Math.sin(b * round * t + 1) +
    0.1 * Math.sin(c * round * t + 4)
}
/** How long the end of a bed goes on into its start, for no seam to be heard */
const OVER = 2

/** Each is told how long the loop is, and gives a sound at each moment. */
const AIRS = {
  /** Under a door, and round the corner of a house */
  wind(seconds) {
    const noise = noiseFrom(11)
    const [high, strong] = [
      wanders(seconds, [3, 7, 11]),
      wanders(seconds, [2, 5, 13]),
    ]
    const [a, b] = [
      svf((t) => 260 + 620 * high(t), 7),
      svf((t) => 170 + 250 * high(t), 2),
    ]
    return (t) => {
      const x = noise()
      return (a(x, t).bp * 0.5 + b(x, t).bp) * strong(t) ** 2
    }
  },
  /** So far down that one hears only how large it is */
  tunnel(seconds) {
    const noise = noiseFrom(23)
    const near = wanders(seconds, [1, 4, 9])
    const [a, b] = [svf(() => 85, 3), svf((t) => 210 + 60 * near(t), 9)]
    return (t) => {
      const x = noise()
      return a(x, t).lp + 0.35 * b(x, t).bp * near(t)
    }
  },
  /** Between two stations, neither of which ever comes in */
  radio(seconds) {
    const noise = noiseFrom(37)
    const [dial, fades] = [
      wanders(seconds, [2, 5, 9]),
      wanders(seconds, [3, 8, 17]),
    ]
    const f = svf((t) => 700 + 1700 * dial(t), 3)
    let phase = 0
    return (t) => {
      phase += (420 + 1500 * dial(t)) / SR
      const whistle = 0.05 * Math.sin(TAU * phase) * fades(t) ** 3
      return f(noise(), t).bp * (0.25 + 0.5 * fades(t)) + whistle
    }
  },
  /** An old recording of a room with nobody in it: hiss, and a motor that isn't quite even */
  tape(seconds) {
    const noise = noiseFrom(41)
    const uneven = wanders(seconds, [5, 11, 23])
    const f = svf(() => 3800, 0.6)
    let phase = 0
    return (t) => {
      phase += (57 + 1.5 * uneven(t)) / SR
      const motor = Math.sin(TAU * phase) + 0.4 * Math.sin(3 * TAU * phase)
      return 0.5 * f(noise(), t).bp * (0.7 + 0.3 * uneven(t)) + 0.05 * motor
    }
  },
}

/** Lays such a bed under the whole of a piece of so many steps, of which a second has `pace`. */
export const layAir = (kit, name, steps, pace = 4) => {
  const seconds = steps / pace
  const air = AIRS[name](seconds)
  const all = Float32Array.from(
    { length: Math.round((seconds + OVER) * SR) },
    (_, i) => {
      const t = i / SR
      const comes = Math.sin((Math.PI / 2) * Math.min(1, t / OVER))
      const goes = Math.sin(
        (Math.PI / 2) * Math.min(1, (seconds + OVER - t) / OVER),
      )
      return air(t) * comes * goes
    },
  )
  // A little of it on each side, or it would come out of one point.
  kit.sample(name, 0, all, 0.7, -0.5, 0.1)
  kit.sample(`${name} again`, 0, all.slice().reverse(), 0.7, 0.5, 0.1)
}

/** Drums that begin as if they meant it, and break off: [from, for so many steps] */
export const scraps = ({ beat }, list, [kick, snare, cymbal], how = {}) => {
  const { hat = "oldHat", every = 1 } = how
  for (const [from, steps] of list) {
    beat("oldKick", from, steps, kick, 1, every)
    beat("oldSnare", from, steps, snare, 1, every)
    if (cymbal) beat(hat, from, steps, cymbal, 0.8, every)
  }
}

/** The same again and again, sooner each time and louder, from one step until another */
export const hurry = (
  [from, until],
  first,
  f,
  { faster = 0.86, least = 0.75 } = {},
) => {
  let gap = first
  for (let s = from; s < until; s += gap) {
    f(s, 0.35 + (0.65 * (s - from)) / (until - from), gap)
    gap = Math.max(least, gap * faster)
  }
}
/** Notes that come in one after the other, and all stop at once */
export const closeIn = (inst, [from, until], notes, every, g = 0.6) =>
  notes.forEach((m, i) => {
    const s = from + i * every
    inst(s, m, until - s, g + (i * (1 - g)) / notes.length)
  })
