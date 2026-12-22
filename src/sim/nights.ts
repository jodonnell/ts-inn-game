import { MINUTES_PER_DAY } from "./clock"
import type { Config, TimeRange } from "./config"
import { randomBelow } from "./random"
import type { Guest, Night } from "./state"

/*
 * When guests sleep. Each goes to sleep and wakes at times of their own, drawn
 * from the game's random numbers: for the night to come, once they wake.
 */

/** A time drawn from a range. */
export const timeIn = ({ from, to }: TimeRange, random: number) => {
  const drawn = randomBelow(random, to - from)
  return { time: from + drawn.value, random: drawn.random }
}

type Drawn = Readonly<{ night: Night; random: number }>

/** The night that somebody is in as the game starts, until a time in a range. */
export const firstNight = (range: TimeRange, random: number): Drawn => {
  const { time, random: next } = timeIn(range, random)
  return { night: { from: 0, until: time }, random: next }
}

/** Which day it is, counted from the one the game starts on, which is 0. */
export const dayOf = (now: number) => Math.floor(now / MINUTES_PER_DAY)

/**
 * The night after the day that it is now, so many minutes after the first
 * midnight, for a guest who checks out on some day.
 */
export const nextNight = (
  now: number,
  checksOut: number,
  { sleep }: Config,
  random: number,
): Drawn => {
  const day = dayOf(now)
  const midnight = day * MINUTES_PER_DAY
  const bed = timeIn(sleep.bed, random)
  const isLast = day + 1 >= checksOut
  const wake = timeIn(isLast ? sleep.wakeToCheckOut : sleep.wake, bed.random)
  return {
    night: {
      from: midnight + bed.time,
      until: midnight + MINUTES_PER_DAY + wake.time,
    },
    random: wake.random,
  }
}

/** What a guest does in bed now if nobody bothers them. */
export const restingAt = (
  { night }: Pick<Guest, "night">,
  now: number,
): "sleeping" | "reading" =>
  now >= night.from && now < night.until ? "sleeping" : "reading"
