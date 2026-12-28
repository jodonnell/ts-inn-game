import { Color } from "three"
import { type Daylight, type Shine } from "./daylight"
import { lerp, smooth } from "@/src/shared/render/easing"
import type { Flash } from "@/src/shared/render/lightning"

/*
 * What a storm and its lightning do to the light of the day.
 * When it strikes and how strong it is are up to the rules.
 */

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
  night: 0,
  haze: 0,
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
  night: 1,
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
  night: lerp(from.night, to.night, share),
  haze: lerp(from.haze, to.haze, share),
})

/** The same night with the lamps off: a little of the street's light comes in. */
const UNLIT_NIGHT: Clouds = {
  ...UNLIT,
  pane: STORMY_NIGHT.pane,
  outside: STORMY_NIGHT.outside,
  night: 1,
}

/** What of the light of a day is left under rain as hard as it gets, */
const DRAB = { key: 0.85, sky: 0.85, glow: 0.8, pane: 0.74, outside: 0.7 }
/** and how bright lamps are then at least. */
const LAMPS_IN_RAIN = 0.65

/** The same day under clouds that it rains from. */
const drab = (day: Daylight, lit: number): Clouds => {
  const less = ({ color, strength }: Shine, share: number) => ({
    ...{ color, strength: strength * share },
  })
  const dimmed = (color: Color, share: number) =>
    color.clone().multiplyScalar(share)
  return {
    sun: less(day.sun, 0),
    key: less(day.key, DRAB.key),
    sky: { ...day.sky, ...less(day.sky, DRAB.sky) },
    glow: less(day.glow, DRAB.glow),
    lamps: Math.max(day.lamps, LAMPS_IN_RAIN * lit),
    pane: {
      high: dimmed(day.pane.high, DRAB.pane),
      low: dimmed(day.pane.low, DRAB.pane),
    },
    outside: dimmed(day.outside, DRAB.outside),
    ...{ rain: 1, night: day.night, haze: day.haze },
  }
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

/** What a surge does to the light: what is outside turns a pale green, and the lamps sink. */
const SURGING = {
  ...{ outside: new Color(0x70897a), pane: new Color(0xb2dcb8) },
  ...{ sky: new Color(0xa8f0b4), far: 0.65, near: 0.4, lamps: 0.4 },
}

/** The same light in a surge that is so strong, from 0 to 1: see surge.ts in shared. */
export const inSurge = (day: Daylight, swell: number): Daylight => {
  if (swell === 0) return day
  const far = (color: Color, to: Color) =>
    mixColors(color, to, SURGING.far * swell)
  const near = (light: Shine) => ({
    ...light,
    color: mixColors(light.color, SURGING.sky, SURGING.near * swell),
  })
  return {
    ...day,
    outside: far(day.outside, SURGING.outside),
    pane: {
      high: far(day.pane.high, SURGING.pane),
      low: far(day.pane.low, SURGING.pane),
    },
    ...{ sky: { ...day.sky, ...near(day.sky) }, glow: near(day.glow) },
    lamps: day.lamps * (1 - SURGING.lamps * swell),
  }
}

/** How it is by night in rain or a storm, with the lamps on for so much. */
const wetNight = (lit: number) => mixClouds(UNLIT_NIGHT, STORMY_NIGHT, lit)

/**
 * The day as it is in rain or a thunderstorm so strong, from 0 to 1, with its lightning: by
 * day it is only darker than under its clouds, which the day has already. `lit` is how far the
 * lamps are on.
 */
export const inRain = (
  day: Daylight,
  strength: number,
  flash: Flash,
  lit = 1,
): Daylight =>
  under(
    day,
    mixClouds(drab(day, lit), wetNight(lit), day.night),
    strength,
    flash,
  )

/**
 * The day as it is in the storm of the first day, so strong, from 0 to 1, with its lightning.
 * `lit` is how far the lamps are on, which they always are but while the power is out,
 * and `night` how dark the hour is, from 0 to 1.
 */
export const inStorm = (
  day: Daylight,
  strength: number,
  flash: Flash,
  lit = 1,
  night = 0,
): Daylight =>
  under(
    day,
    mixClouds(mixClouds(UNLIT, STORM, lit), wetNight(lit), night),
    ...([strength, flash] as const),
  )

/** The day under clouds that hide so much of it, from 0 to 1, and with a flash. */
function under(
  day: Daylight,
  clouds: Clouds,
  strength: number,
  flash: Flash,
): Daylight {
  if (strength <= 0) return day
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
    night: day.night,
    haze: lerp(day.haze, clouds.haze, strength),
  }
}
