/*
 * Keeps the game smooth on slow graphics cards: it watches how long frames
 * take, and while they stay slow draws fewer pixels, and then fewer effects.
 *
 * Frames also come late because the computer is busy with something else, which
 * passes. So only slowness that lasts counts, and anything better is tried only
 * when the player goes into another room, where a change isn't noticed.
 */

export type Quality = Readonly<{
  /** The most pixels drawn for each CSS pixel, across and down. */
  ratio: number
  /** Whether corners are shaded, and bright things glow. */
  shade: boolean
  glow: boolean
  /**
   * For computers without a graphics card: simple light, with no shadows and
   * nothing coming through windows, drawn straight onto the canvas.
   */
  plain: boolean
}>

const ALL: Quality = {
  ...{ ratio: 1.75, shade: true, glow: true },
  plain: false,
}

/** From everything to the plainest. Sharpness goes first: it is missed least. */
export const QUALITY_STEPS: readonly Quality[] = [
  ALL,
  { ...ALL, ratio: 1.4 },
  { ...ALL, ratio: 1.15 },
  { ...ALL, ratio: 1 },
  { ...ALL, ratio: 1, shade: false },
  {
    ...{ ratio: 1, shade: false, glow: false },
    ...{ plain: true },
  },
]
export const PLAINEST = QUALITY_STEPS.length - 1

/** Frames are judged this long at a time, and not if there were fewer. */
const WINDOW = { ms: 1000, fewest: 10 }
/** A longer gap than this is a window that was hidden, and no frame. */
const AWAY_MS = 1000
/** How many windows go unjudged at the start, and after a step. */
const SETTLING = { start: 2, step: 1 }
/** Slower than this on average isn't 60 fps: one frame in ten comes late. */
const SLOW_MS = 17.2
/** The slowest share of a window's frames, left out: hitches pass. */
const HITCHES = 0.05
/** Slow windows, less the good ones among them, before a step down. */
const PATIENCE = 4
/** Good windows, less the slow ones, before something better is worth trying. */
const RECOVERED = 30
/** Frames that still take this share of what they did: less was no help. */
const NO_HELP = 0.9
/** After this many steps down it must have helped, or it tries the plainest. */
const ENOUGH = 2

export type QualityWatch = Readonly<{
  /**
   * Counts a frame and says which of `QUALITY_STEPS` to draw the next one at.
   * `screenRatio` is how many pixels the screen has for each CSS pixel: steps
   * that look the same on it are passed over.
   */
  frame: (nowMs: number, room: string, screenRatio: number) => number
}>

const lookTheSame = (one: Quality, other: Quality, screenRatio: number) =>
  Math.min(one.ratio, screenRatio) === Math.min(other.ratio, screenRatio) &&
  one.shade === other.shade &&
  one.glow === other.glow

export const createQualityWatch = (): QualityWatch => {
  let step = 0
  let last: number | null = null
  let lastRoom: string | null = null
  let gaps: number[] = []
  let unjudged = SETTLING.start
  let slow = 0
  let good = 0
  /** How long frames took when it left the first step, on average. */
  let before = 0
  /** How many steps it took down since. */
  let steps = 0
  /** Less made no difference: something else holds the frames up. */
  let isPointless = false
  /** The step it came from, while something better is being tried. */
  let fallback: number | null = null
  /** How many rooms to let pass before trying, and after the next failure. */
  let wait = 0
  let nextWait = 1

  const goTo = (next: number) => {
    step = next
    slow = good = 0
    unjudged = SETTLING.step
    gaps = []
  }
  const nextTo = (way: 1 | -1, screenRatio: number) => {
    let next = step + way
    while (
      next > 0 &&
      next < PLAINEST &&
      lookTheSame(QUALITY_STEPS[step], QUALITY_STEPS[next], screenRatio)
    ) {
      next += way
    }
    return next
  }

  const judge = (frameMs: number, screenRatio: number) => {
    if (unjudged > 0) {
      unjudged -= 1
      return
    }
    if (frameMs <= SLOW_MS) {
      slow = Math.max(0, slow - 1)
      good += 1
      if (good >= RECOVERED) fallback = null
      return
    }
    slow += 1
    good = Math.max(0, good - 1)
    if (slow < PATIENCE) return
    if (fallback !== null) {
      goTo(fallback)
      fallback = null
      wait = nextWait
      nextWait *= 2
    } else if (step > 0 && steps >= ENOUGH && frameMs > before * NO_HELP) {
      // Screens round the time of frames up, which hides small gains: the
      // plainest shows whether there is any.
      if (step < PLAINEST) goTo(PLAINEST)
      else {
        isPointless = true
        goTo(0)
      }
    } else if (step < PLAINEST) {
      if (step === 0) {
        before = frameMs
        steps = 0
      }
      steps += 1
      goTo(nextTo(1, screenRatio))
    }
  }

  const tryBetter = (screenRatio: number) => {
    if (step === 0 || fallback !== null || good < RECOVERED) return
    if (wait > 0) {
      wait -= 1
      return
    }
    const from = step
    goTo(nextTo(-1, screenRatio))
    fallback = from
  }

  return {
    frame(nowMs, room, screenRatio) {
      const gap = last === null ? 0 : nowMs - last
      last = nowMs
      if (room !== lastRoom && lastRoom !== null) tryBetter(screenRatio)
      lastRoom = room
      if (isPointless || gap <= 0) return step
      if (gap > AWAY_MS) {
        gaps = []
        return step
      }
      gaps.push(gap)
      const total = gaps.reduce((sum, each) => sum + each, 0)
      if (total < WINDOW.ms || gaps.length < WINDOW.fewest) return step
      const kept = gaps
        .sort((a, b) => a - b)
        .slice(0, -Math.ceil(gaps.length * HITCHES))
      gaps = []
      judge(
        kept.reduce((sum, each) => sum + each, 0) / kept.length,
        screenRatio,
      )
      return step
    },
  }
}

/**
 * Whether this is the name of a "graphics card" that is only a program, as
 * browsers have without a real one. Browser tests draw with one.
 */
export const isDrawnBySoftware = (renderer: string) =>
  /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)

/** More pixels than this to a CSS pixel can't be told apart. */
const SHARPEST = 2

/** As many as a 4K screen has. */
const MOST_PIXELS = 3840 * 2160

/**
 * How many pixels to draw for each CSS pixel, on a screen that has so many. More
 * than two can't be told apart, and a lower quality asks for fewer.
 */
export const pixelRatioFor = (
  { width, height }: Readonly<{ width: number; height: number }>,
  screen: number,
  most = SHARPEST,
) => Math.min(screen, most, Math.sqrt(MOST_PIXELS / (width * height)))
