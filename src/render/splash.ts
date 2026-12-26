import type { OwnSpot } from "@/src/shared/render/stance"

/*
 * The water that flies about as a toilet is plunged. Where each drop is goes by the
 * time alone, like the pose that goes with it, so it looks the same to everyone.
 */

/** A drop in the air, and how large it is beside others. */
export type Drop = OwnSpot & Readonly<{ size: number }>

/** Water thrown up at some time: how many drops, and how fast up and outwards. */
export type Splash = Readonly<{
  /** In seconds. */
  at: number
  drops: number
  up: number
  out: number
}>

/** In tiles, and seconds. It is a bit slow, for the drops to be seen. */
const FALLS = 5
/** Where the drops come from, around the cup. */
const FROM = { round: 0.1, height: 0.36 }
/** How far from its middle a toilet's water, its seat and the floor begin, and how high they are. */
const LANDS_ON = [
  { from: 0.3, height: 0.02 },
  { from: 0.17, height: 0.45 },
  { from: 0, height: 0.32 },
]
/** Turned by this from one to the next, no two of them go the same way. */
const TURN = 2.4

/** The drops of one splash, so many seconds after it. */
const dropsOf = (
  { drops, up, out }: Splash,
  age: number,
  middle: Readonly<{ x: number; z: number }>,
): Drop[] =>
  Array.from({ length: drops }, (_, i): Drop | null => {
    // Some go higher, and others further.
    const high = ((i * 5) % 7) / 6
    const speed = up * (0.65 + 0.35 * high)
    const far = FROM.round + out * (1 - 0.5 * high) * age
    const y = FROM.height + speed * age - (FALLS / 2) * age ** 2
    const isFalling = speed < FALLS * age
    const { height } = LANDS_ON.find(({ from }) => far >= from)!
    if (isFalling && y < height) return null
    return {
      x: middle.x + far * Math.sin(i * TURN),
      y,
      z: middle.z + far * Math.cos(i * TURN),
      size: 0.3 + 0.07 * (i % 3),
    }
  }).filter((drop) => drop !== null)

/** Every drop in the air at a time of something that goes on over and over. */
export const dropsAt = (
  splashes: readonly Splash[],
  seconds: number,
  goesOnFor: number,
  middle: Readonly<{ x: number; z: number }>,
): Drop[] =>
  splashes.flatMap((splash) => {
    const since = seconds - splash.at
    const age = since - goesOnFor * Math.floor(since / goesOnFor)
    return dropsOf(splash, age, middle)
  })
