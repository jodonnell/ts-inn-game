import type { TimeRange } from "../config/ranges"

/*
 * Stories that go on over many days, in beats: a visit, a call, or something that happens
 * among the staff. Unlike the events of pickEvents.ts nothing is drawn for them, and none
 * comes twice: which beat a day has goes by what was done in those before it. It is pure, and
 * knows nothing of the stories that there are: see list.ts.
 */

/** A beat that has come: on which day, and what was done in it. */
export type Past<Id extends string, Deed extends string> = Readonly<{
  beat: Id
  day: number
  did: readonly Deed[]
  /** It is missing while the beat is under way, and nothing follows that. */
  over?: true
}>

/** One beat of a story, `Inn` being what it can go by. */
export type Beat<Inn, Id extends string, Deed extends string> = Readonly<{
  id: Id
  /** The story that it is of. */
  story: string
  /** From when until when it may begin, in minutes after midnight. */
  comes: TimeRange
  /** The first day on which its story may begin, if it does so with this one. */
  begins?: (inn: Inn) => number | null
  /** The beat before it, how many days later it may come, and what has to have been done. */
  after?: Readonly<{
    beat: Id
    days: number
    did?: Deed
    /** And what must not have been. */
    not?: Deed
    /** Another that it may come after in place of that, and what was done in it. */
    or?: Readonly<{ beat: Id; did: Deed }>
  }>
  /** What it waits for, but for a week at most: it has a way to go without. */
  needs?: (inn: Inn) => boolean
  /** What it waits for as long as it takes. */
  only?: (inn: Inn) => boolean
  /** Its day is known: it comes on the first that it can, whatever else there is. */
  isBooked?: true
  /** The events that are never on the same day: see laterEvents.ts. */
  notWith?: readonly string[]
}>

/** What the stories share. */
export type BeatRules = Readonly<{
  /** How many are open at a time, */
  mostOpen: number
  /** for how many days a beat waits for what it needs, */
  waits: number
  /** and on how many days in a row there is one at most. */
  inARow: number
}>

/** Whether the beat before this one is over, and went the way that leads here. */
const follows = <Id extends string, Deed extends string>(
  { after }: Beat<never, Id, Deed>,
  past: readonly Past<Id, Deed>[],
): Past<Id, Deed> | undefined =>
  after &&
  past.findLast(({ beat, did, over }) => {
    if (!over) return false
    if (beat === after.or?.beat) return did.includes(after.or.did)
    return (
      beat === after.beat &&
      (after.did === undefined || did.includes(after.did)) &&
      (after.not === undefined || !did.includes(after.not))
    )
  })

/** The first day on which a beat could come, or null if it can't, or has. */
export const awaitedFrom = <Inn, Id extends string, Deed extends string>(
  beat: Beat<Inn, Id, Deed>,
  past: readonly Past<Id, Deed>[],
  inn: Inn,
): number | null => {
  if (past.some((each) => each.beat === beat.id)) return null
  if (!beat.after) return beat.begins?.(inn) ?? null
  const before = follows(beat, past)
  return before ? before.day + beat.after.days : null
}

/** Whether a story has begun, and nothing of it can follow any more. */
export const isStoryOver = <Id extends string, Deed extends string>(
  beats: readonly Beat<never, Id, Deed>[],
  story: string,
  past: readonly Past<Id, Deed>[],
): boolean => {
  const own = beats.filter((each) => each.story === story)
  const has = (id: Id) => past.some(({ beat }) => beat === id)
  return (
    own.some(({ id }) => has(id)) &&
    past.every(
      ({ beat, over }) => over || !own.some(({ id }) => id === beat),
    ) &&
    !own.some((beat) => !has(beat.id) && follows(beat, past))
  )
}

/** Whether a story has all of its next beats wait for something, for as long as that takes. */
const isWaiting = <Inn, Id extends string, Deed extends string>(
  beats: readonly Beat<Inn, Id, Deed>[],
  story: string,
  past: readonly Past<Id, Deed>[],
  inn: Inn,
): boolean => {
  const own = beats.filter((each) => each.story === story)
  const next = own.filter(
    (beat) =>
      !past.some((each) => each.beat === beat.id) && follows(beat, past),
  )
  return (
    !past.some(
      ({ beat, over }) => !over && own.some(({ id }) => id === beat),
    ) && next.every(({ only }) => only && !only(inn))
  )
}

/** The stories that have begun, and go on. */
const openOf = <Inn, Id extends string, Deed extends string>(
  beats: readonly Beat<Inn, Id, Deed>[],
  past: readonly Past<Id, Deed>[],
  inn: Inn,
): ReadonlySet<string> =>
  new Set(
    beats
      .filter(({ id }) => past.some(({ beat }) => beat === id))
      .map(({ story }) => story)
      .filter((story) => !isStoryOver(beats, story, past))
      .filter((story) => !isWaiting(beats, story, past, inn)),
  )

/** The beat that a day has been kept for, if any. */
export const bookedOn = <Inn, Id extends string, Deed extends string>(
  beats: readonly Beat<Inn, Id, Deed>[],
  day: number,
  past: readonly Past<Id, Deed>[],
  inn: Inn,
): Beat<Inn, Id, Deed> | undefined =>
  beats.find((beat) => {
    if (!beat.isBooked) return false
    const from = awaitedFrom(beat, past, inn)
    return from !== null && day >= from
  })

/**
 * The beat that a day has, if any: of those that could come the one that has waited
 * longest, or the first listed of these. A story that has begun goes on before another
 * begins, and however many are open. One that doesn't go with the events of that day
 * waits for another, and leaves this one to the others.
 */
export const pickBeat = <Inn, Id extends string, Deed extends string>(
  beats: readonly Beat<Inn, Id, Deed>[],
  day: number,
  past: readonly Past<Id, Deed>[],
  inn: Inn,
  { mostOpen, waits, inARow }: BeatRules,
  events: readonly string[] = [],
): Beat<Inn, Id, Deed> | undefined => {
  const booked = bookedOn(beats, day, past, inn)
  if (booked) return booked
  const isBusy = Array.from({ length: inARow }, (_, i) => day - 1 - i).every(
    (each) => past.some((beat) => beat.day === each),
  )
  if (isBusy) return undefined
  const open = openOf(beats, past, inn)
  const begun = new Set(
    beats
      .filter(({ id }) => past.some(({ beat }) => beat === id))
      .map(({ story }) => story),
  )
  const hasBegun = ({ story }: Beat<Inn, Id, Deed>) => begun.has(story)
  const could = beats.flatMap((beat) => {
    if (!hasBegun(beat) && open.size >= mostOpen) return []
    if (beat.notWith?.some((id) => events.includes(id))) return []
    if (beat.only && !beat.only(inn)) return []
    const from = awaitedFrom(beat, past, inn)
    if (from === null || day < from) return []
    const isReady = !beat.needs || beat.needs(inn) || day >= from + waits
    return isReady ? [{ beat, from }] : []
  })
  const goOn = could.filter(({ beat }) => hasBegun(beat))
  return (goOn.length > 0 ? goOn : could)
    .toSorted((one, other) => one.from - other.from)
    .at(0)?.beat
}

/** As good as by chance, for the time of a beat to differ from day to day. */
const SPREAD = 37

/** When a beat begins on a day, in minutes after midnight. */
export const timeOfBeat = (
  { comes: { from, to } }: Pick<Beat<never, string, string>, "comes">,
  day: number,
): number => from + ((day * SPREAD) % (to - from))
