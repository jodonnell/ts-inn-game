import { createLoader } from "@/src/shared/ui/recordings"
import {
  FOUR,
  HIGH,
  LOW,
  NOTES,
  temperOf,
  type Musician,
  type Note,
} from "./musicians"
import type { Moment } from "./stakes"
import type { Piece, StreetMusic } from "./streetMusic"

/*
 * Somebody who plays as one goes, and not from a recording: a note, and then nothing for so long
 * that one waits for the next. How long goes by what one has to lose, and by what one does. Who
 * there is to play is in musicians.ts.
 */

const FILES = import.meta.glob<string>("@/assets/music/street/notes/*/*.mp3", {
  eager: true,
  import: "default",
})
/** Where each note of a musician is loaded from. */
export const notesOf = (musician: Musician) =>
  Object.fromEntries(
    NOTES.map((note) => [
      note,
      FILES[`/assets/music/street/notes/${musician}/${note}.mp3`],
    ]),
  ) as Readonly<Record<Note, string>>
type Sounds = Readonly<Record<Note, AudioBuffer>>
/** Not kept from trip to trip, as they are large once they are decoded. */
const loadNotes = (musician: Musician): Promise<Sounds> =>
  createLoader(notesOf(musician))()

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
} as const
/** From how much on lower keys join in, and higher ones */
const JOINS = { low: 0.35, high: 0.7 }
/** Whoever hunts is gone only after so long out of earshot. */
const LOST = 2

export type LiveKey = StreetMusic &
  Readonly<{
    /** Whether it holds its breath, for what else is played to do so too. */
    isHushed: () => boolean
  }>

type LiveKeyOptions = Readonly<{
  context: AudioContext
  musician?: Musician
  /** What it is played over. By itself it is all that is heard. */
  piece?: Piece
  load?: (musician: Musician) => Promise<Sounds>
  random?: () => number
}>

/** What goes on, on one trip. All times are the context's. */
type Trip = {
  keys: Sounds | null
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
  musician = "patient",
  piece,
  load = loadNotes,
  random = Math.random,
}: LiveKeyOptions): LiveKey => {
  const temper = temperOf(musician)
  const { sticks, wild = 1 } = temper
  const loudness = temper.loud * (piece ? LOUDNESS.over : LOUDNESS.alone)
  const rests = temper.rests * (piece ? RESTS : 1)
  const rate = piece ? 2 ** (MOVED[piece] / 12) : 1
  const out = context.createGain()
  const volume = context.createGain()
  out.gain.value = loudness
  out.gain.setValueAtTime(loudness, 0)
  out.connect(volume).connect(context.destination)
  let trip: Trip | null = null
  const ringing = new Set<{ source: AudioBufferSourceNode; own: GainNode }>()

  const press = (key: Note, loud: number, pan = 0, after = 0) => {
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
    const [many, apart] = temper.phrase
    const i = of.notes
    of.notes += many
    const loud = 0.45 + 0.3 * random() + 0.15 * much
    for (let n = 0; n < many; n += 1)
      press(FOUR[(i + n) % FOUR.length], loud, -0.1, n * apart)
    if (much > JOINS.low && random() < much) press(LOW[i % 2], 0.5 * much, 0.1)
    if (much > JOINS.high && random() < 0.5)
      press(HIGH[i % 2], 0.16, 0.7, 1.6 + random())
  }

  /** Whether it is all about who is after one, or was a moment ago. */
  const hunts = (of: Trip, isHunted: boolean, now: number): boolean => {
    if (!of.hunt) {
      if (!isHunted) return false
      if (sticks) {
        press("low", wild)
        press("lower", 0.9 * wild)
      } else {
        hush()
        press("lower", 0.5)
      }
      of.hunt = {
        next: now + (sticks?.after ?? 0),
        ...{ every: sticks?.every ?? 0, lost: null },
      }
      return true
    }
    const { hunt } = of
    hunt.lost = isHunted ? null : (hunt.lost ?? now)
    if (hunt.lost !== null && now - hunt.lost >= LOST) {
      of.hunt = null
      of.calm = of.due = now + between(temper.after)
      return true
    }
    if (sticks && now >= hunt.next) {
      const key = random() < 0.3 ? "higher" : "high"
      press(key, wild * (0.3 + 0.3 * Math.max(0, 1 - hunt.every)), 0.2)
      hunt.every = Math.max(sticks.least, hunt.every * sticks.faster)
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
        load(musician).then(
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
          press("lower", 0.85)
          press("four", 0.6, -0.1)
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
      (trip.hunt
        ? sticks === null
        : trip.search !== null || context.currentTime < trip.calm),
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
