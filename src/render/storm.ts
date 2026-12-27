import { Color } from "three"
import { CONFIG } from "@/src/sim/config"
import { nearnessOf, type Strike } from "@/src/shared/sim/lightning"
import { daylightAt, type Daylight, type Shine } from "./daylight"
import { lerp, smooth } from "@/src/shared/render/easing"

/*
 * How the storm looks: its lightning, and what it does to the light of the day.
 * When it strikes and how strong it is are up to the rules.
 */

/** How bright lightning is now, from 0 to 1. */
export type Flash = Readonly<{
  /** The light of it that falls into the room. */
  room: number
  sky: number
}>

/** One swell of light, with how long it takes to come and to go, in seconds. */
type Glow = Readonly<{ at: number; rise: number; fall: number; size: number }>

/**
 * A flash is a soft swell and a slow fade, with a faint second glow in it. Never
 * more than that: light that flickers can make people ill.
 */
const GLOWS: readonly Glow[] = [
  { at: 0, rise: 0.15, fall: 0.5, size: 1 },
  { at: 0.5, rise: 0.22, fall: 1.2, size: 0.34 },
]
/** With reduced motion, the sky only lightens for a while. */
const CALM_GLOWS: readonly Glow[] = [{ at: 0, rise: 0.9, fall: 2, size: 0.3 }]

/** Strikes nearer than this light up the room, and fully from `full`. */
const IN_ROOM = { from: 0.35, full: 0.85 }
/** How much of a flash the furthest strike has in a room without power. */
const UNLIT_ROOM = 0.8
/** How much of the sky the furthest strike lights. */
const FAR_SKY = 0.4

const glowAt = (seconds: number, { at, rise, fall, size }: Glow) => {
  const since = seconds - at
  if (since < rise) return size * smooth(since / rise)
  return size * (1 - smooth((since - rise) / fall))
}

/**
 * Each flash swells twice, so with this long from one to the next there are
 * never more than three swells in a second. A strike that comes sooner has no
 * flash of its own, only its thunder.
 */
const APART_SECONDS = 1

const flashesOf = (strikes: readonly Strike[], { stepsPerSecond } = CONFIG) =>
  strikes.reduce<readonly Strike[]>((flashes, strike) => {
    const last = flashes.at(-1)
    const isTooSoon =
      last && strike.step - last.step < APART_SECONDS * stepsPerSecond
    return isTooSoon ? flashes : [...flashes, strike]
  }, [])

/**
 * What is seen of lightning at a step, which may be between two steps. Without power, from
 * `unlitFrom`, there is no lamp to outshine: every strike lights up the rooms.
 */
export const flashAt = (
  strikes: readonly Strike[],
  step: number,
  isCalm: boolean,
  config = CONFIG,
  unlitFrom = Infinity,
): Flash => {
  const glows = isCalm ? CALM_GLOWS : GLOWS
  const { from, full } = IN_ROOM
  const flashes = flashesOf(strikes, config).map((strike) => {
    const seconds = (step - strike.step) / config.stepsPerSecond
    const light = Math.max(...glows.map((glow) => glowAt(seconds, glow)))
    const near = nearnessOf(strike, config)
    if (strike.step >= unlitFrom) {
      const all = light * lerp(UNLIT_ROOM, 1, near)
      return { room: all, sky: all }
    }
    return {
      room: light * smooth((near - from) / (full - from)),
      sky: light * (FAR_SKY + (1 - FAR_SKY) * near),
    }
  })
  // The brightest of all, and not their sum or the last: one that starts while
  // another fades neither adds to it nor cuts it off.
  return {
    room: Math.max(0, ...flashes.map(({ room }) => room)),
    sky: Math.max(0, ...flashes.map(({ sky }) => sky)),
  }
}

const shine = (color: number, strength: number): Shine => ({
  color: new Color(color),
  strength,
})

type Clouds = Omit<Daylight, "shift">

/** The light under the thickest clouds, at any hour of the day. */
const STORM: Clouds = {
  sun: shine(0xdfe8ff, 0),
  key: shine(0x8fa8d0, 0.85),
  sky: { ...shine(0x8a9fc2, 0.88), ground: new Color(0x5f6474) },
  glow: shine(0x93aed4, 13),
  lamps: 1,
  pane: { high: new Color(0x2c3541), low: new Color(0x70808f) },
  outside: new Color(0x2c323c),
  rain: 1,
}
/** The same with the lamps off: what there is comes from the windows. */
const UNLIT: Clouds = {
  ...STORM,
  key: shine(0x7391d0, 0.4),
  sky: { ...shine(0x6c88c8, 0.52), ground: new Color(0x3a4468) },
  glow: shine(0x7fa4e6, 9),
  lamps: 0,
  outside: new Color(0x151a24),
}

/** Under the same clouds at night, with neither moon nor stars. */
const STORMY_NIGHT: Clouds = {
  ...STORM,
  key: shine(0xb4bbdc, 0.8),
  sky: { ...shine(0x98a1c6, 0.76), ground: new Color(0x7a6660) },
  glow: shine(0x7088c0, 0.8),
  pane: { high: new Color(0x0a0f1c), low: new Color(0x1d2638) },
  outside: new Color(0x10141f),
}

/** What a flash adds to the light, when it is right outside. */
const LIGHTNING = {
  sun: shine(0xdce6ff, 22),
  glow: shine(0xcfdcff, 12),
  sky: 0.45,
  /** This much more where no lamps are on, or the far corners would stay dark. */
  unlitSky: 1.5,
  pane: { high: new Color(0xb9c8ee), low: new Color(0xeaf1ff) },
  outside: new Color(0x3e485a),
}
/** The way its light falls through the windows: well into the room. */
const LIGHTNING_SHIFT = { x: 0.9, z: 1.35 }

const mixColors = (from: Color, to: Color, share: number) =>
  from.clone().lerp(to, share)
const mixShines = (from: Shine, to: Shine, share: number): Shine => ({
  color: mixColors(from.color, to.color, share),
  strength: lerp(from.strength, to.strength, share),
})
const addShine = (to: Shine, { color, strength }: Shine, share: number) => {
  const sum = to.strength + strength * share
  return {
    color: mixColors(to.color, color, sum > 0 ? (strength * share) / sum : 0),
    strength: sum,
  }
}

const mixClouds = (from: Clouds, to: Clouds, share: number): Clouds => ({
  sun: mixShines(from.sun, to.sun, share),
  key: mixShines(from.key, to.key, share),
  sky: {
    ...mixShines(from.sky, to.sky, share),
    ground: mixColors(from.sky.ground, to.sky.ground, share),
  },
  glow: mixShines(from.glow, to.glow, share),
  lamps: lerp(from.lamps, to.lamps, share),
  pane: {
    high: mixColors(from.pane.high, to.pane.high, share),
    low: mixColors(from.pane.low, to.pane.low, share),
  },
  outside: mixColors(from.outside, to.outside, share),
  rain: lerp(from.rain, to.rain, share),
})

/** The same night with the lamps off: a little of the street's light comes in. */
const UNLIT_NIGHT: Clouds = {
  ...UNLIT,
  pane: STORMY_NIGHT.pane,
  outside: STORMY_NIGHT.outside,
}

/**
 * Daylight with the lamps on for so much, from 0 to 1. With them off a room is as dark as
 * in a storm, but for what sun comes in.
 */
export const litBy = (day: Daylight, lit: number): Daylight => {
  if (lit === 1) return day
  const dimmed = (light: Shine, dark: Shine) =>
    mixShines(light, light.strength < dark.strength ? light : dark, 1 - lit)
  return {
    ...day,
    key: dimmed(day.key, UNLIT.key),
    sky: { ...day.sky, ...dimmed(day.sky, UNLIT.sky) },
    lamps: day.lamps * lit,
  }
}

/** The day as it is where no window lets it in, which is as at night, or on the way there. */
export const underground = (day: Daylight, share: number): Daylight =>
  share === 0
    ? day
    : { shift: day.shift, ...mixClouds(day, daylightAt(0), share) }

/**
 * The day as it is in a storm so strong, from 0 to 1, with its lightning. `lit`
 * is how far the lamps are on, which they always are but in the opening scene,
 * and `night` how dark the hour is, from 0 to 1.
 */
export const inStorm = (
  day: Daylight,
  strength: number,
  flash: Flash,
  lit = 1,
  night = 0,
): Daylight => {
  if (strength <= 0) return day
  const clouds = mixClouds(
    ...([
      mixClouds(UNLIT, STORM, lit),
      mixClouds(UNLIT_NIGHT, STORMY_NIGHT, lit),
      night,
    ] as const),
  )
  const { room } = flash
  const sun = mixShines(day.sun, clouds.sun, strength)
  const sky = mixShines(day.sky, clouds.sky, strength)
  const pane = (part: "high" | "low") =>
    mixColors(day.pane[part], clouds.pane[part], strength).lerp(
      LIGHTNING.pane[part],
      flash.sky,
    )
  // There is one light for both the sun and lightning. While the sun is too weak
  // to be seen, it can be turned without anyone seeing it.
  const shines = smooth(sun.strength)
  return {
    shift: {
      x: lerp(LIGHTNING_SHIFT.x, day.shift.x, shines),
      z: lerp(LIGHTNING_SHIFT.z, day.shift.z, shines),
    },
    sun: addShine(sun, LIGHTNING.sun, room),
    key: mixShines(day.key, clouds.key, strength),
    sky: {
      color: sky.color,
      strength:
        sky.strength +
        (LIGHTNING.sky + LIGHTNING.unlitSky * (1 - clouds.lamps)) * room,
      ground: mixColors(day.sky.ground, clouds.sky.ground, strength),
    },
    glow: addShine(
      mixShines(day.glow, clouds.glow, strength),
      LIGHTNING.glow,
      room,
    ),
    lamps: lerp(day.lamps, clouds.lamps, strength),
    pane: { high: pane("high"), low: pane("low") },
    outside: mixColors(day.outside, clouds.outside, strength).lerp(
      LIGHTNING.outside,
      room,
    ),
    rain: clouds.rain * strength,
  }
}
