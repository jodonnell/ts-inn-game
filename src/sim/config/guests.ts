import type { TimeRange } from "./ranges"

/* What guests are like, and what they do with their days. */

/** What sets one guest apart from another. All times are in minutes of the inn's clock. */
export type Personality = Readonly<{
  /** How long they ask for a room with no answer before they leave. */
  patience: number
  /** How long until they are impatient, and then angry. */
  impatientAt: number
  angryAt: number
  /** How much of that is gone each time somebody walks off without an answer. */
  snub: number
}>

export type PersonalityId = "easygoing" | "ordinary" | "hurried"

/**
 * What guests are like about sleep, in secret: nothing in the game may name it. See
 * meters.ts.
 */
export type TraitId = "earlyBird" | "ordinary" | "nightOwl" | "partyAnimal"

/**
 * What guests are here for, which is as secret, and decides when they go out: see
 * purposes.ts.
 */
export type PurposeId = "work" | "vacation" | "party" | "rest"

/** What a trait makes of somebody. */
export type Trait = Readonly<{
  /**
   * From when on in the evening they tire faster, in minutes after midnight. It
   * can be after the next one.
   */
  evening: number
  /**
   * By how much they get more tired in a minute awake, and less in one asleep. Each
   * guest has rates of their own for good, drawn from these.
   */
  rises: TimeRange
  falls: TimeRange
  /** How tired they are, asleep, as the game starts. */
  atStart: TimeRange
}>

/**
 * When somebody goes out by what they are here for. All times are in minutes after
 * midnight, and those of the night after are more than a day.
 */
export type Purpose = Readonly<{
  /** When they are out of the front door. Who gets up too late for that goes at once, */
  leaves: TimeRange
  /** but nobody from this time on, as it isn't worth it any more. */
  atLatest: number
  /**
   * They only go from Monday to Friday, and an alarm gets them up for it. On other
   * days they do as who only rests.
   */
  onWeekdays?: true
}> &
  // Until when they are gone, or for how long: then they go when they feel like it
  (
    | Readonly<{ until: TimeRange; lasts?: undefined }>
    | Readonly<{ lasts: TimeRange; until?: undefined }>
  )

/** Guests with a story of their own: see porter.ts for Edgar Lumley's, and
 * alarms.ts for Kevin Strand's. */
export type NamedId = "edgar" | "kevin"

/** What is known of one of them, where all is drawn for others. */
export type Named = Readonly<{
  personality: PersonalityId
  trait: TraitId
  purpose: PurposeId
  nights: number
  /** Their own look, by its number, which nobody else has. Without one it is any. */
  look?: number
}>

const NAMED: Readonly<Record<NamedId, Named>> = {
  edgar: {
    ...{ personality: "easygoing", trait: "nightOwl", purpose: "rest" },
    // For him to be there for a whole day of calls
    nights: 2,
    look: 9,
  },
  kevin: {
    ...{ personality: "hurried", trait: "earlyBird", purpose: "work" },
    nights: 1,
  },
}

const PERSONALITIES: Readonly<Record<PersonalityId, Personality>> = {
  easygoing: { patience: 45, impatientAt: 25, angryAt: 38, snub: 3 },
  ordinary: { patience: 30, impatientAt: 15, angryAt: 23, snub: 5 },
  hurried: { patience: 20, impatientAt: 8, angryAt: 14, snub: 6 },
}

const TRAITS: Readonly<Record<TraitId, Trait>> = {
  earlyBird: {
    evening: 20 * 60 + 15,
    ...{ rises: { from: 57, to: 76 }, falls: { from: 160, to: 186 } },
    atStart: { from: 11_000, to: 20_000 },
  },
  ordinary: {
    evening: 21 * 60 + 50,
    ...{ rises: { from: 57, to: 79 }, falls: { from: 160, to: 201 } },
    atStart: { from: 20_000, to: 36_000 },
  },
  nightOwl: {
    evening: 23 * 60 + 50,
    ...{ rises: { from: 57, to: 79 }, falls: { from: 160, to: 201 } },
    atStart: { from: 36_000, to: 52_000 },
  },
  partyAnimal: {
    evening: 24 * 60 + 50,
    ...{ rises: { from: 57, to: 79 }, falls: { from: 160, to: 201 } },
    atStart: { from: 47_000, to: 63_000 },
  },
}

const PURPOSES: Readonly<Record<PurposeId, Purpose>> = {
  // Out from 8:15 to 8:45 AM, and at the front door from about 6:10 PM to 7
  work: {
    ...{ onWeekdays: true, atLatest: 14 * 60 },
    leaves: { from: 8 * 60 + 15, to: 8 * 60 + 45 },
    until: { from: 18 * 60 + 5, to: 18 * 60 + 50 },
  },
  // From 9 to 11:30 AM, until 7 to 10 PM
  vacation: {
    atLatest: 15 * 60,
    leaves: { from: 9 * 60, to: 11 * 60 + 30 },
    until: { from: 19 * 60, to: 22 * 60 },
  },
  // From 8 to 10 PM, and at the front door from about 1 to 3 AM
  party: {
    atLatest: 23 * 60,
    leaves: { from: 20 * 60, to: 22 * 60 },
    until: { from: 25 * 60, to: 26 * 60 + 50 },
  },
  // Once a day at most, for 1 to 3 hours
  rest: {
    atLatest: 17 * 60,
    leaves: { from: 10 * 60, to: 15 * 60 },
    lasts: { from: 60, to: 3 * 60 },
  },
}

const WORK_HOURS_HERE: Purpose = {
  atLatest: 14 * 60,
  leaves: { from: 8 * 60 + 30, to: 9 * 60 + 30 },
  until: { from: 16 * 60, to: 18 * 60 },
}

export const GUESTS = {
  /** How wide and how tall a guest is to reach, up from their feet. */
  // 32 px
  guestSize: 3200,
  /** How far a guest walks in a step, in any direction. */
  // 80 px a second
  guestSpeed: 400,
  /** How many steps a guest puts up with a room that isn't ready for them. */
  // 3.6 seconds, so that two can just make up a room in time
  inspectSteps: 72,
  // 30 minutes of the clock are about 19 seconds
  personalities: PERSONALITIES,
  named: NAMED,
  /**
   * How many steps it is from when an impatient guest calls out to when they do
   * again. It must be longer than it takes to say.
   */
  // 4 seconds
  callEvery: 80,
  /**
   * How the first guest rings the bell while nobody comes, once they are impatient:
   * twice, `apart` steps from each other, and again after `every` steps.
   */
  // 6 seconds, so first 12 seconds into play, and 0.7
  impatientBell: { every: 120, dings: 2, apart: 14 },
  /** How near somebody must be for a guest to call out to them, in tiles. */
  // Further than they start talking from, and near enough to be made out
  callTiles: 6,
  /** How near a player a guest passes by to say something to them, in tiles. */
  // Near enough to be heard well, and read before they are gone
  passTiles: 4,
  /** When what they say in passing may be a clue to what they are like: see clues.ts. */
  // 10 AM and 9 PM. By day nobody is this tired who has slept well.
  clues: {
    /** Up to when it is early, and from when on it is late, in minutes after midnight, */
    earlyUntil: 10 * 60,
    lateFrom: 21 * 60,
    /** how tired they are to say so, and how much they want to get out of their room. */
    tiredFrom: 80_000,
    coopedFrom: 70_000,
  },
  /** What each secret trait makes of a guest: see meters.ts. */
  // In bed about an hour after their evening begins, and up around 6, 7, 9 and 10
  // AM. Most sleep for 7 to 9 hours.
  traits: TRAITS,
  /** What each thing that guests are here for makes of their days: see purposes.ts. */
  purposes: PURPOSES,
  /** Those here for work who do it from the lobby: see sitting.ts. */
  // Down from 8:30 to 9:30 AM until 4 to 6 PM, with one break or two
  worksHere: {
    /** How likely that is for each, in percent. */
    percent: 50,
    /** When they are down there on a workday, in place of when others are out. */
    hours: WORK_HOURS_HERE,
    /** How many of them are down there at once, to leave seats for others. */
    atOnce: 2,
    /** For how many minutes they sit there until a break, */
    works: { from: 120, to: 180 },
    /** and how long that is, up in their room. */
    breaks: { from: 20, to: 41 },
  },
  /** How tired guests get, from 0 to `full`: see meters.ts. */
  // 1000 to a percent. A night takes about 8 hours, and half an hour more for
  // somebody who has been up all of the last one.
  tiredness: {
    full: 100_000,
    /** They go to bed once they are this tired, */
    bedFrom: 95_000,
    /** which they don't get to before their evening, but only up to this, */
    byDay: 90_000,
    /** and get up once they are only this tired. */
    restedAt: 10_000,
    /** Who was woken doesn't lie down again if they are no more tired than this. */
    // An hour or so before they would get up
    nearlyRestedAt: 20_000,
    /**
     * Who is still at least this tired as their alarm goes off for work, as they have
     * only just gone to bed, sleeps through it and stays in that day.
     */
    // After less than two hours or so of sleep
    sleepsThrough: 75_000,
    /** By how much more it rises each minute in the evening of their trait. */
    evening: 300,
    /** How much of it is left as they get up, as one night is better than another. */
    sleptBadly: { from: 0, to: 8_000 },
  },
  /**
   * Between which times the alarm of whoever checks out that day goes off, each at
   * one of their own, in minutes after midnight.
   */
  wakeToCheckOut: { from: 6 * 60, to: 8 * 60 },
  /**
   * On their last day, between which times of it guests go down to the desk, each
   * at one of their own, and by when they are to have checked out, in minutes
   * after midnight: see checkingOut.ts. They go at least so many minutes `apart`
   * from each other.
   */
  // From 8 to 10:45 AM, which are 100 seconds, and by 11. 20 minutes are 12 seconds,
  // so that of a full inn, 5 guests, each still finds a time.
  checkOut: {
    from: 8 * 60,
    to: 10 * 60 + 45,
    until: 11 * 60,
    apart: 20,
  },
  /**
   * For how many minutes of the inn's clock a guest who is awake in their room
   * goes on with one thing: reading in bed once they wake, working at the desk,
   * and then reading in bed again. Each time is drawn anew.
   */
  // 13 to 38 seconds, 1 to 2 minutes, and about 1: most of the day at the desk
  byDay: {
    readFirst: { from: 20, to: 60 },
    work: { from: 100, to: 180 },
    read: { from: 60, to: 90 },
  },
  /** When guests who stay on go out for a part of the day: see outings.ts. */
  // The way back to the furthest room takes 45 minutes of the 90.
  outings: {
    /** At least so many minutes before their bedtime they set off home, */
    homeBefore: 90,
    /** and nobody goes for whom that leaves less than so many. */
    atLeast: 60,
    /** Who can't go yet for a mouse sees again after so many minutes. */
    again: 15,
  },
  /** How much guests want to get out of their room, from 0 to `full`: see restless.ts. */
  // 1000 to a percent. By day they go after 90 to 140 minutes, and after 3 hours at the
  // latest. From 6 to 9 PM it is about an hour. An hour away from it is enough.
  restless: {
    /** They drop what they do for it once they want it this much, */
    full: 100_000,
    /** and go as soon as they are done with it from this on. */
    goFrom: 80_000,
    /** By how much it rises each minute, for each guest at a rate of their own, */
    rises: { from: 180, to: 480 },
    /** how much more at some times of the day, in minutes after midnight, */
    byDay: { from: 7 * 60, to: 21 * 60, adds: 400 },
    /** on top of which that of the evening comes, */
    evening: { from: 18 * 60, to: 21 * 60, adds: 500 },
    /** and by how much it falls while they aren't in it. */
    falls: 1_500,
  },
  /** New guests who come in from the street, to ask for a room: see arrivals.ts. */
  // Up since 7 AM to 9 or so. 45 minutes are 28 seconds.
  arrivals: {
    /** How many do on the first day. */
    // All three at once, just over a second apart
    onFirst: 3,
    /** Between which times of it, in minutes after midnight, */
    comes: { from: 13 * 60 + 30, to: 13 * 60 + 38 },
    /** and at least so many minutes from one to the next. */
    apart: 2,
    /** For how many nights they stay: any of these. */
    nights: { from: 1, to: 4 },
    /** The same for every day after it, on which they come one at a time. */
    // From 10:30 AM, as the first rooms are free again, to 6:30 PM, before players can
    // go to bed. A full inn has three or four new guests a day.
    later: {
      /** How many come besides one for each room that nobody has that night. */
      extra: { from: 0, to: 2 },
      comes: { from: 10 * 60 + 30, to: 18 * 60 + 30 },
      apart: 45,
      // Short, for rooms to be free again soon
      nights: { from: 1, to: 3 },
    },
    /** How tired they are then, as counted in `tiredness`: they have slept well. */
    tired: { from: 32_000, to: 50_000 },
    /**
     * How many looks there are for guests: see people.ts in src/render. The last few
     * are `fresh`: nobody has them as the game starts.
     */
    looks: 9,
    fresh: 4,
  },
  /** When guests come down to sit in the lobby for a while: see sitting.ts. */
  // For 19 to 56 seconds
  lobby: {
    /** For how many minutes they sit there. */
    lasts: { from: 30, to: 90 },
    /** They are back so many minutes before their evening, or before they go out. */
    backBefore: 15,
  },
  /** What a party leaves of somebody: see hangovers.ts. */
  // 56 px a second, until 4 PM. They have been in bed since 1 to 3 AM or so.
  hangover: {
    /** How far they walk in a step, in place of `guestSpeed`. */
    speed: 280,
    /** Until when it lasts, in minutes after midnight. */
    until: 16 * 60,
    /** How tired they still are as they get up, in place of `restedAt`. */
    restedAt: 0,
    /** How tired they are, asleep, as the game starts. */
    atStart: { from: 52_000, to: 72_000 },
  },
  /** How many steps a guest takes to get up from their bed or chair. */
  // 1.4 seconds
  riseSteps: 28,
  /**
   * How long a guest stands at the desk for a room they were promised, or to have
   * a complaint settled, before they leave, in minutes of the clock. It must be
   * longer than `longWaitSteps`.
   */
  // 2.5 minutes: a bit over twice the 70 seconds below
  keptWaitingMinutes: 240,
  /** How many steps at the desk, in all, are a long wait for a guest. */
  // 2 minutes. Chasing the mouse and making up Room 5 first takes 70 seconds without
  // a pause, and 100 for someone new who stops to think all the time.
  longWaitSteps: 2400,
}
