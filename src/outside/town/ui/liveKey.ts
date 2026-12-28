import key34 from "@/assets/music/street/keys/34.mp3"
import key35 from "@/assets/music/street/keys/35.mp3"
import key58 from "@/assets/music/street/keys/58.mp3"
import key59 from "@/assets/music/street/keys/59.mp3"
import key61 from "@/assets/music/street/keys/61.mp3"
import key62 from "@/assets/music/street/keys/62.mp3"
import key73 from "@/assets/music/street/keys/73.mp3"
import key74 from "@/assets/music/street/keys/74.mp3"
import { createLoader } from "@/src/shared/ui/recordings"
import type { Moment } from "./stakes"
import type { Piece, StreetMusic } from "./streetMusic"

/*
 * One key of a piano that is played as one goes, and not from a recording: a note, and then
 * nothing for so long that one waits for the next. How long goes by what one has to lose, and
 * by what one does. The notes are those of scripts/riffs/doppelganger.mjs.
 */

/** By their MIDI numbers */
const FILES = {
  ...{ b: key59, aSharp: key58, d: key62, cSharp: key61 },
  ...{ lowB: key35, lowASharp: key34, high: key73, higher: key74 },
}
export type Key = keyof typeof FILES
export const KEYS = Object.keys(FILES) as readonly Key[]
const loadKeys = createLoader(FILES)

/** The four notes, in order, and those that join them */
const FOUR = ["b", "aSharp", "d", "cSharp"] as const satisfies readonly Key[]
const LOW = ["lowB", "lowASharp"] as const satisfies readonly Key[]
const HIGH = ["high", "higher"] as const satisfies readonly Key[]

/** By itself, and over a piece */
const LOUDNESS = { alone: 0.5, over: 0.4 }
/** By how many half tones it is moved from its own B minor, to be in the key of each piece. */
const MOVED: Readonly<Record<Piece, number>> = {
  ...{ erlking: -4, lacrimosa: 3, doppelganger: 0, maiden: 3 },
  ...{ catacombs: 0, midnight: 3, miserere: -4, nature: 3 },
}
/** So many times as long are its silences over a piece. */
const RESTS = 2.5
const LEAD = 0.05
const EASE = 0.06
const GONE = 0.8

/** In seconds, each from so long to so much longer */
const WAITS = {
  first: [2.5, 0],
  poor: [11, 9],
  rich: [3, 4],
  /** Once one has got away */
  after: [9, 4],
} as const
/** From how much on lower keys join in, and higher ones */
const JOINS = { low: 0.35, high: 0.7 }
/** The key that sticks: when it begins, and by how much faster it gets, down to the least. */
const STICKS = { after: 0.9, every: 0.75, faster: 0.88, least: 0.17 }
/** Whoever hunts is gone only after so long out of earshot. */
const LOST = 2

export type LiveKey = StreetMusic &
  Readonly<{
    /** Whether it holds its breath, for what else is played to do so too. */
    isHushed: () => boolean
  }>

type LiveKeyOptions = Readonly<{
  context: AudioContext
  /** What it is played over. By itself it is all that is heard. */
  piece?: Piece
  load?: () => Promise<Readonly<Record<Key, AudioBuffer>>>
  random?: () => number
}>

/** What goes on, on one trip. All times are the context's. */
type Trip = {
  keys: Readonly<Record<Key, AudioBuffer>> | null
  /** When the next note comes, or null while it holds its breath. */
  due: number | null
  notes: number
  search: Moment["search"]
  /** Until when all is silent, as one got away. */
  calm: number
  hunt: { next: number; every: number; lost: number | null } | null
  /** Since when all stands still. */
  paused: number | null
}

export const createLiveKey = ({
  context,
  piece,
  load = loadKeys,
  random = Math.random,
}: LiveKeyOptions): LiveKey => {
  const loudness = piece ? LOUDNESS.over : LOUDNESS.alone
  const rests = piece ? RESTS : 1
  const rate = piece ? 2 ** (MOVED[piece] / 12) : 1
  const out = context.createGain()
  const volume = context.createGain()
  out.gain.value = loudness
  out.gain.setValueAtTime(loudness, 0)
  out.connect(volume).connect(context.destination)
  let trip: Trip | null = null
  const ringing = new Set<{ source: AudioBufferSourceNode; own: GainNode }>()

  const press = (key: Key, loud: number, pan = 0, after = 0) => {
    const source = context.createBufferSource()
    const own = context.createGain()
    const side = context.createStereoPanner()
    source.buffer = trip!.keys![key]
    source.playbackRate.value = rate
    own.gain.value = loud
    side.pan.value = pan
    source.connect(own).connect(side).connect(out)
    source.start(context.currentTime + LEAD + after)
    const each = { source, own }
    ringing.add(each)
    source.onended = () => {
      ringing.delete(each)
      side.disconnect()
    }
  }
  const hush = () => {
    const now = context.currentTime
    for (const { source, own } of ringing) {
      own.gain.setValueAtTime(own.gain.value, now)
      own.gain.linearRampToValueAtTime(0, now + GONE)
      source.stop(now + GONE)
    }
    ringing.clear()
  }

  const between = ([from, more]: readonly [number, number]) =>
    from + more * random()
  const silence = (much: number) =>
    rests * (between(WAITS.poor) * (1 - much) + between(WAITS.rich) * much)

  const note = (of: Trip, much: number) => {
    const i = of.notes++
    press(FOUR[i % FOUR.length], 0.45 + 0.3 * random() + 0.15 * much, -0.1)
    if (much > JOINS.low && random() < much) press(LOW[i % 2], 0.5 * much, 0.1)
    if (much > JOINS.high && random() < 0.5)
      press(HIGH[i % 2], 0.16, 0.7, 1.6 + random())
  }

  /** Whether it is all about who is after one, or was a moment ago. */
  const hunts = (of: Trip, isHunted: boolean, now: number): boolean => {
    if (!of.hunt) {
      if (!isHunted) return false
      press("lowB", 1)
      press("lowASharp", 0.9)
      of.hunt = {
        ...{ next: now + STICKS.after, every: STICKS.every, lost: null },
      }
      return true
    }
    const { hunt } = of
    hunt.lost = isHunted ? null : (hunt.lost ?? now)
    if (hunt.lost !== null && now - hunt.lost >= LOST) {
      of.hunt = null
      of.calm = of.due = now + between(WAITS.after)
      return true
    }
    if (now >= hunt.next) {
      const key = random() < 0.3 ? "higher" : "high"
      press(key, 0.3 + 0.3 * (1 - hunt.every), 0.2)
      hunt.every = Math.max(STICKS.least, hunt.every * STICKS.faster)
      hunt.next = now + hunt.every
    }
    return true
  }

  /** Whether something rare has just been uncovered, where one was searching already. */
  const isFind = (before: Moment["search"], after: Moment["search"]) =>
    before !== null &&
    after !== null &&
    before.spot === after.spot &&
    after.shown > before.shown &&
    after.isRare

  const goOn = (of: Trip) => {
    if (of.paused === null) return
    const stood = context.currentTime - of.paused
    if (of.due !== null) of.due += stood
    of.calm += stood
    if (of.hunt) {
      of.hunt.next += stood
      if (of.hunt.lost !== null) of.hunt.lost += stood
    }
    of.paused = null
  }
  const pause = () => {
    hush()
    if (trip) trip.paused ??= context.currentTime
  }

  const isHidden = () => document.visibilityState === "hidden"
  const onHide = () => {
    if (isHidden()) pause()
  }
  document.addEventListener("visibilitychange", onHide)

  return {
    follow(moment) {
      if (!moment) {
        hush()
        trip = null
        return
      }
      if (!trip) {
        const own: Trip = {
          ...{ keys: null, due: null, notes: 0 },
          ...{ search: null, calm: 0, hunt: null, paused: null },
        }
        trip = own
        load().then(
          (keys) => {
            own.keys = keys
            own.due = context.currentTime + rests * between(WAITS.first)
          },
          () => {}, // The street does without.
        )
      }
      if (!trip.keys || isHidden() || context.state !== "running") return
      goOn(trip)
      const now = context.currentTime
      const { much, isHunted, search } = moment
      const before = trip.search
      trip.search = search
      if (hunts(trip, isHunted, now)) return
      if (search) {
        if (isFind(before, search)) {
          press("lowASharp", 0.85)
          press("cSharp", 0.6, -0.1)
        }
        trip.due = null
        return
      }
      trip.due ??= now + silence(much)
      if (now < trip.due) return
      note(trip, much)
      trip.due = now + silence(much)
    },
    isHushed: () =>
      trip !== null &&
      trip.hunt === null &&
      (trip.search !== null || context.currentTime < trip.calm),
    pause,
    setVolume(share) {
      volume.gain.cancelScheduledValues(context.currentTime)
      volume.gain.setTargetAtTime(share, context.currentTime, EASE)
    },
    dispose() {
      document.removeEventListener("visibilitychange", onHide)
      hush()
      trip = null
      setTimeout(() => volume.disconnect(), 1000 * GONE)
    },
  }
}
