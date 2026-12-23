/*
 * A throat, for the scripts that make voices of people and animals: something in it
 * buzzes at a pitch, or lets breath through, and the mouth lets some of it out.
 */
import { createNoise, RATE } from "./wav.mjs"

/** Keeps what is near this many hertz, `width` wide. Call for each sample. */
export const createResonance = (rate = RATE) => {
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  return (x, hertz, width) => {
    const turn = (2 * Math.PI * Math.min(hertz, 0.45 * rate)) / rate
    const alpha = (Math.sin(turn) * width) / (2 * hertz)
    const y =
      (alpha * (x - x2) + 2 * Math.cos(turn) * y1 - (1 - alpha) * y2) /
      (1 + alpha)
    ;[x2, x1, y2, y1] = [x1, x, y1, y]
    return y
  }
}

/** Every value of a line through points of [time, value], in order. */
export const lineOf = (points) => (time) => {
  const next = points.findIndex(([at]) => at > time)
  if (next === 0) return points[0][1]
  if (next === -1) return points.at(-1)[1]
  const [[from, one], [to, other]] = [points[next - 1], points[next]]
  return one + ((other - one) * (time - from)) / (to - from)
}

/** For so many samples, the mouth stays as it is. */
const BLOCK = 32

/**
 * One call, as samples. All but `seconds`, `seed`, `tilt` and `highest` are told by
 * the time in seconds:
 *
 * - `pitch`: in hertz
 * - `mouth`: its formants, each [hertz, width, how much it lets through]
 * - `loud`: how loud it buzzes
 * - `breath`: how loud the air is
 * - `rough`: from 0 to 1, how far each second buzz falls short and none is as the last
 *
 * `tilt` is how much softer the higher harmonics are: 1 is a brassy buzz, 2 is soft.
 */
export const speak = ({
  seconds,
  pitch,
  mouth,
  loud,
  breath = () => 0,
  rough = () => 0,
  tilt = 1,
  highest = 9000,
  seed,
}) => {
  const noise = createNoise(seed)
  const air = createNoise(seed + 1)
  const resonances = mouth(0).map(() => createResonance())
  const out = new Float64Array(Math.round(seconds * RATE))
  let [turns, buzz, weak, before, off] = [0, 0, 1, 1, 0]
  let sizes = []
  let shape = []
  for (let i = 0; i < out.length; i += 1) {
    const time = i / RATE
    const hertz = pitch(time) * (1 + off)
    if (i % BLOCK === 0) {
      shape = mouth(time)
      const count = Math.floor(highest / hertz)
      sizes = Array.from({ length: count }, (_, k) => {
        const at = (k + 1) * hertz
        const through = shape.reduce(
          (sum, [formant, width, size]) =>
            sum + size / Math.hypot(1, (at - formant) / (width / 2)),
          0,
        )
        // The highest fade out, or they would click as they come and go.
        return (
          (through / (k + 1) ** tilt) *
          Math.min(1, (4 * (highest - at)) / highest)
        )
      })
    }
    turns += hertz / RATE
    if (Math.floor(turns) > buzz) {
      buzz = Math.floor(turns)
      const harsh = rough(time)
      before = weak
      weak = 1 - harsh * (0.55 * (buzz % 2) + 0.35 * Math.abs(noise()))
      off = (0.004 + 0.03 * harsh) * noise()
    }
    // sin(k * turn), each from the two before it
    const turn = 2 * Math.PI * (turns % 1)
    const twice = 2 * Math.cos(turn)
    let [last, sine, sum] = [0, Math.sin(turn), 0]
    for (const size of sizes) {
      sum += size * sine
      ;[last, sine] = [sine, twice * sine - last]
    }
    const share = Math.min(1, 4 * (turns % 1))
    const blown = air()
    const hush = shape.reduce(
      (total, [formant, width, size], j) =>
        total + size * resonances[j](blown, formant, 2 * width),
      0,
    )
    out[i] =
      sum * loud(time) * (before + (weak - before) * share) +
      4 * hush * breath(time)
  }
  return out
}
