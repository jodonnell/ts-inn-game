import { isAsleep } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import type { Guest } from "@/src/sim/state"

/*
 * How tired guests of tests are, for them to be awake or asleep as long as a test
 * needs it, whatever their trait.
 */

const HOUR = 60
const { full, restedAt, bedFrom } = CONFIG.tiredness
/** Rates that anybody can have. */
const RATES = { rises: 60, falls: 170 }

type Asleep = Pick<Guest, "tired"> & Readonly<{ doing: "sleeping"; abed: true }>

/** The guest once they are up, with no alarm to come. */
export const outOfBed = ({ abed: _, alarm: __, ...guest }: Guest): Guest => {
  void [_, __]
  return guest
}

/**
 * The guest as one who is only here to rest, and not hungover: nothing gets them up,
 * and no outing is of a kind of its own.
 */
export const onlyResting = ({
  hungover: _,
  worksHere: __,
  ...guest
}: Guest): Guest => {
  void [_, __]
  return { ...guest, purpose: "rest" }
}

/** Somebody who got up rested at this minute, and is up until 10 PM at least. */
export const awakeSince = (minutes: number): Pick<Guest, "tired"> => ({
  tired: {
    ...{ level: restedAt, at: Math.floor(minutes), isFalling: false },
    ...RATES,
  },
})

/** Somebody who doesn't want to get out of their room yet. */
export const atEase: Pick<Guest, "restless"> = {
  restless: { level: 0, at: 0, rises: CONFIG.restless.rises.from },
}

/** Somebody who hasn't slept for so long that they couldn't be more tired. */
export const wornOut: Pick<Guest, "tired"> = {
  tired: { level: full, at: 0, isFalling: false, ...RATES },
}

/** Somebody who fell asleep at this minute, for 8 hours and 20 minutes. */
export const asleepSince = (minutes: number): Asleep => ({
  ...{ doing: "sleeping", abed: true },
  tired: {
    ...{ level: bedFrom, at: Math.floor(minutes), isFalling: true },
    ...RATES,
  },
})

/** Somebody who is asleep, and will have slept enough at this minute. */
export const asleepUntil = (minutes: number): Asleep => ({
  ...asleepSince(minutes),
  tired: {
    ...{ level: restedAt + HOUR * RATES.falls, at: minutes - HOUR },
    ...{ isFalling: true, ...RATES },
  },
})

/** The guest with how tired they are going the way that fits what they do. */
export const fitting = <T extends Guest>(guest: T): T => {
  const isFalling = isAsleep(guest)
  return {
    ...guest,
    tired: { ...guest.tired, isFalling },
    ...(isFalling && { abed: true }),
  }
}
