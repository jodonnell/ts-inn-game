import { Color } from "three"
import { DAY } from "@/src/outside/town/sim/hours"

/*
 * The sky of a night, by how long somebody has been out. It rains on some of them. Towards
 * the end it slowly gets light in the east, which is the sign to go home.
 */

const RAINS: ReadonlySet<number> = new Set([2, 5, 7])
/** On a stroll it dawns from then on, and is as good as day then, in seconds. */
const STROLL = { from: 9 * 60, to: 14 * 60 }

const shareOf = (now: number, from: number, to: number) => {
  const share = Math.min(1, Math.max(0, (now - from) / (to - from)))
  return share * share * (3 - 2 * share)
}
/** How far it has dawned, from 0 to 1, after so many seconds of a stroll, */
export const dawnAfter = (since: number) =>
  shareOf(since, STROLL.from, STROLL.to)
/** or at a minute of a night out: see `nightMinute`. Nobody goes out any more as it begins. */
export const dawnAt = (minute: number) => shareOf(minute, DAY.closes, DAY.dawn)

/** How hard it rains on a night, from 0 to 1. */
export const rainOn = (night: number) => (RAINS.has(night % 8) ? 0.8 : 0)

export type Sky = Readonly<{
  sky: Color
  earth: Color
  light: number
  moon: Color
  moonlight: number
  /** What mist, puddles and the far take their colour from. */
  haze: Color
  mist: number
  rain: number
}>

const mix = (from: number, to: number, share: number) =>
  new Color(from).lerp(new Color(to), share)

/** `since` is for how many seconds somebody has been out, and `dawn` how far it has dawned. */
export const skyAt = (night: number, since: number, dawn: number): Sky => {
  const isWet = RAINS.has(night % 8)
  // Showers come and go.
  const rain = isWet ? 0.55 + 0.45 * Math.sin(since * 0.02 + night) : 0
  return {
    sky: mix(0x8a9cdc, 0xf0b8c0, dawn),
    earth: mix(0x332d4e, 0x7a6480, dawn),
    light: 1.15 + dawn * 1.1 - (isWet ? 0.12 : 0),
    moon: mix(0xa9c0ff, 0xffd0a8, dawn),
    moonlight: (isWet ? 0.75 : 1.5) + dawn * 0.5,
    haze: mix(0x1b2a58, 0xb07f92, dawn * 0.8),
    mist: isWet ? 0.7 : 1,
    rain,
  }
}
