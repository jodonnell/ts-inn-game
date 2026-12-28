import {
  isDay,
  isMinute,
  isRandom,
  keyOf,
  listOf,
  maybe,
  recordOf,
  where,
  type Is,
} from "./is"
import { strikesIn, type Strike } from "./lightning"
import { MINUTES_PER_DAY, STEPS_PER_DAY } from "./pace"
import { deal, numberIn, seedOf } from "./random"
import { isSurges, type Surges } from "./surge"

/*
 * The weather, which is the same for all: for the inn, for whoever is outside, and on every
 * screen. All of it follows from a seed and the clock of the inn, day after day without an
 * end, so nothing of it is ever stepped. Both sides only read it. Times are in minutes since
 * the first midnight of the game, and go on while everybody is out.
 *
 * Cold and mist would be two more kinds of it, with spells of their own.
 */

/** What there can be besides dry weather. */
export type Wet = "rain" | "thunderstorm"
const WETS: Readonly<Record<Wet, true>> = { rain: true, thunderstorm: true }

/** Some hours of one kind of weather, within one day. */
export type Spell = Readonly<{
  is: Wet
  /** It begins then, and is as strong as it gets from `full` on. */
  from: number
  full: number
  /** It gets weaker from then on, until it is over. */
  clearsFrom: number
  over: number
  /** How strong it gets: over 0, and up to 1. */
  strength: number
  /** What its lightning is drawn from. */
  seed: number
}>

export type Weather = Readonly<{
  /** What each day brings is drawn from it, */
  seed: number
  /** but for the days up to and with this one, which have these spells and no others. */
  first?: Readonly<{ day: number; spells: readonly Spell[] }>
  /** It is always so from then on, to try that out. */
  always?: Readonly<{ what: "dry" | Wet; since: number }>
  /** What something in the game has brought last, in the place of all else on its day. */
  brought?: Spell
  /** From when on there are surges. It is missing for as long as there are none: see surge.ts. */
  surges?: Surges
}>

const HOUR = 60
/** A day of the inn begins then, and no weather goes on from one into the next. */
// 4 AM
export const NEW_DAY = 4 * HOUR

/** How the weather is drawn. */
const DRAWN = {
  /** Of so many days in a row so many are wet, and the first drawn of those has thunder. */
  ...{ days: 8, wet: 3 },
  rain: {
    // Never before anybody is up
    begins: { from: 6 * HOUR, to: 24 * HOUR },
    lasts: { from: 3 * HOUR, to: 11 * HOUR },
    percent: { from: 50, to: 91 },
  },
  thunderstorm: {
    begins: { from: 10 * HOUR, to: 18 * HOUR },
    lasts: { from: 5 * HOUR, to: 8 * HOUR },
    percent: { from: 100, to: 101 },
  },
  ...{ comes: { from: 25, to: 60 }, clears: { from: 45, to: 90 } },
} as const

/** How strong it is if it was asked for. */
const ASKED: Readonly<Record<Wet, number>> = { rain: 0.85, thunderstorm: 1 }

/** Which day it is at a time, counted from the first of the game, which is 0. */
export const dayAt = (now: number): number =>
  Math.floor((now - NEW_DAY) / MINUTES_PER_DAY)

const startOf = (day: number) => day * MINUTES_PER_DAY + NEW_DAY

/** The weather of a game whose first days have these spells, up to and with `day`. */
export const firstWeather = (
  seed: number,
  day: number,
  spells: readonly Spell[],
): Weather => ({ seed: seed >>> 0, first: { day, spells } })

/** Weather that is always the same from a time on. */
export const asked = (
  seed: number,
  what: "dry" | Wet,
  since: number,
): Weather => ({
  seed: seed >>> 0,
  always: { what, since: Math.max(0, Math.floor(since)) },
})

/** The same with this on its day, and nothing else then. */
export const withBrought = (weather: Weather, spell: Spell): Weather => ({
  ...weather,
  brought: spell,
})

/** The kind of a day, given which day of its row it is. */
const kindOn = (seed: number, day: number): Wet | null => {
  const row = Math.floor(day / DRAWN.days)
  const all = Array.from({ length: DRAWN.days }, (_, i) => i)
  const { dealt } = deal(all, DRAWN.wet, seedOf(`${seed} weather ${row}`))
  const at = dealt.indexOf(day % DRAWN.days)
  return at < 0 ? null : at === 0 ? "thunderstorm" : "rain"
}

const drawOn = (seed: number, day: number): readonly Spell[] => {
  const is = day < 0 ? null : kindOn(seed, day)
  if (!is) return []
  const { begins, lasts, percent } = DRAWN[is]
  let random = seedOf(`${seed} ${is} ${day}`)
  const draw = (range: Parameters<typeof numberIn>[0]) => {
    const drawn = numberIn(range, random)
    random = drawn.random
    return drawn.value
  }
  const long = draw(lasts)
  const latest = MINUTES_PER_DAY + NEW_DAY - long
  const { from: first, to } = begins
  const from =
    day * MINUTES_PER_DAY + draw({ from: first, to: Math.min(to, latest) })
  const over = from + long
  return [
    {
      ...{ is, from, full: from + draw(DRAWN.comes) },
      ...{ clearsFrom: over - draw(DRAWN.clears), over },
      ...{ strength: draw(percent) / 100, seed: random },
    },
  ]
}

/** What was asked for, as a spell for all of a day, or for what is left of it. */
const alwaysOn = (
  seed: number,
  { what, since }: NonNullable<Weather["always"]>,
  day: number,
): readonly Spell[] => {
  const [from, over] = [Math.max(since, startOf(day)), startOf(day + 1)]
  if (what === "dry" || from >= over) return []
  return [
    {
      // As hard right from its start as at its end, for days to follow without a gap
      ...{ is: what, from, full: from, clearsFrom: over, over },
      ...{ strength: ASKED[what], seed: seedOf(`${seed} asked ${day}`) },
    },
  ]
}

const spellsFor = (
  { seed, first, always, brought }: Weather,
  day: number,
): readonly Spell[] => {
  if (brought && dayAt(brought.from) === day) return [brought]
  if (always) return alwaysOn(seed, always, day)
  if (first && day <= first.day)
    return first.spells.filter(({ from }) => dayAt(from) === day)
  return drawOn(seed, day)
}

/** What was worked out, as it is asked for in every step and picture. */
const KNOWN = new WeakMap<Weather, Map<number, readonly Spell[]>>()

/** The spells of a day, in order. */
export const spellsOn = (weather: Weather, day: number): readonly Spell[] => {
  let days = KNOWN.get(weather)
  if (!days) KNOWN.set(weather, (days = new Map()))
  let spells = days.get(day)
  if (!spells) days.set(day, (spells = spellsFor(weather, day)))
  return spells
}

/** From 0 to 1, slowly at both ends. */
const eased = (gone: number, takes: number) => {
  const share = takes > 0 ? Math.min(1, Math.max(0, gone / takes)) : 1
  return share * share * (3 - 2 * share)
}

/** How strong a spell is at a time, from 0 to 1. */
const strengthIn = (
  {
    from,
    full,
    clearsFrom,
    over,
    strength,
  }: Pick<Spell, "from" | "full" | "clearsFrom" | "over" | "strength">,
  now: number,
): number =>
  now < from || now >= over
    ? 0
    : strength *
      eased(now - from, full - from) *
      eased(over - now, over - clearsFrom)

/** What it is like at a time, how hard from 0 to 1, and since and until when it is so. */
export type WeatherNow =
  | Readonly<{ is: "dry"; strength: 0 }>
  | Readonly<{ is: Wet; strength: number; since: number; until: number }>

export const weatherAt = (weather: Weather, now: number): WeatherNow => {
  for (const spell of spellsOn(weather, dayAt(now))) {
    const strength = strengthIn(spell, now)
    const { is, from, over } = spell
    if (strength > 0) return { is, strength, since: from, until: over }
  }
  return { is: "dry", strength: 0 }
}

/** What `eased` comes to from its start on, in minutes at full strength. */
const easedUntil = (gone: number, takes: number) => {
  if (takes <= 0) return 0
  const share = Math.min(1, Math.max(0, gone / takes))
  return takes * share * share * share * (1 - share / 2)
}

/** How much of a spell has fallen by then. It has no pow or the like in it, to be the same everywhere. */
const fallenBy = (
  { from, full, clearsFrom, over, strength }: Spell,
  now: number,
): number => {
  const clears = over - clearsFrom
  return (
    strength *
    (easedUntil(now - from, full - from) +
      Math.max(0, Math.min(now, clearsFrom) - full) +
      (clears / 2 - easedUntil(over - now, clears)))
  )
}

/**
 * How much rain falls from one time to another: a minute of the hardest there is counts as 1. It is
 * worked out from the spells, and not minute by minute. Past what is enough nobody asks how much.
 */
export const rainBetween = (
  weather: Weather,
  from: number,
  to: number,
  enough = Infinity,
): number => {
  let sum = 0
  const last = from < to ? dayAt(to) : -Infinity
  for (let day = dayAt(from); day <= last && sum < enough; day += 1)
    for (const spell of spellsOn(weather, day))
      sum += fallenBy(spell, to) - fallenBy(spell, from)
  return sum
}

/** Strikes are counted in steps since the first midnight. */
export const STEPS_PER_MINUTE = STEPS_PER_DAY / MINUTES_PER_DAY

const STRIKES = new WeakMap<Spell, readonly Strike[]>()
const strikesOf = (spell: Spell): readonly Strike[] => {
  if (spell.is !== "thunderstorm") return []
  let strikes = STRIKES.get(spell)
  if (!strikes) {
    strikes = strikesIn(
      (step) => strengthIn(spell, step / STEPS_PER_MINUTE),
      {
        from: Math.round(spell.from * STEPS_PER_MINUTE),
        until: Math.round(spell.over * STEPS_PER_MINUTE),
      },
      { seed: spell.seed },
    )
    STRIKES.set(spell, strikes)
  }
  return strikes
}

/** All lightning of the day that it is at a time, in steps since the first midnight. */
export const strikesAbout = (
  weather: Weather,
  now: number,
): readonly Strike[] => spellsOn(weather, dayAt(now)).flatMap(strikesOf)

/** More in one day would only be there to hold a window up. */
const MOST_SPELLS = 8

const isSpell: Is<Spell> = where(
  recordOf<Spell>({
    is: keyOf(WETS),
    ...{ from: isMinute, full: isMinute, clearsFrom: isMinute, over: isMinute },
    strength: (data): data is number =>
      typeof data === "number" && data > 0 && data <= 1,
    seed: isRandom,
  }),
  ({ from, full, clearsFrom, over }) =>
    from < full &&
    full <= clearsFrom &&
    clearsFrom < over &&
    dayAt(from) === dayAt(over - 1),
)

/** Whether data from a friend's window is weather. */
export const isWeather: Is<Weather> = recordOf<Weather>({
  seed: isRandom,
  first: maybe(
    recordOf<NonNullable<Weather["first"]>>({
      day: isDay,
      spells: where(listOf(isSpell), ({ length }) => length <= MOST_SPELLS),
    }),
  ),
  always: maybe(
    recordOf<NonNullable<Weather["always"]>>({
      what: keyOf({ dry: true, ...WETS }),
      since: isMinute,
    }),
  ),
  brought: maybe(isSpell),
  surges: maybe(isSurges),
})
