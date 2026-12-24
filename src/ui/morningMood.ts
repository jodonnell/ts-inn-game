import asleep from "@/assets/music/asleep.mp3"
import awake from "@/assets/music/awake.mp3"
import groove from "@/assets/music/groove.mp3"
import lengths from "@/assets/music/morning.json"
import type { Leaving } from "@/src/sim/morningAfter"
import { createLoader } from "./recordings"

/*
 * The music of the morning after the first day, in three pieces that
 * scripts/make-morning-mood.mjs makes. They are lined up from the end: the last beat of
 * the last one is when the front door shuts behind the last of the children.
 */

/** The pieces, by how many seconds after each of them the next one begins. */
export const LENGTHS: Readonly<Record<PieceName, number>> = lengths

type PieceName = "asleep" | "groove" | "awake"
type Recorded = Readonly<Record<PieceName, AudioBuffer>>

/** So long before the door shuts, in seconds, a piece begins. */
type Piece = Readonly<{ name: PieceName; before: number }>

/** As loud as the music of the first day when all of its band plays. */
const LOUDNESS = 1

/** It starts this long after it is told to, for nothing of it to be late. */
const LEAD = 0.05
/** How fast loudness changes, and how fast it comes in midway and is gone, in seconds. */
const EASE = 0.06
const COMES_IN = 0.05
const GONE = 0.015
/** Off by more than this, for this long, it goes on from the right place instead. */
const OFF = { by: 0.1, for: 0.5 }

/**
 * What is played in a morning of so many seconds until the door shuts. With time left
 * over, the groove goes round, and what is too short for it is quiet before it all.
 */
export const piecesFor = (seconds: number): readonly Piece[] => {
  const over = seconds - LENGTHS.asleep - LENGTHS.awake
  const rounds = Math.max(0, Math.floor(over / LENGTHS.groove))
  const names: readonly PieceName[] = [
    "asleep",
    ...Array<PieceName>(rounds).fill("groove"),
    "awake",
  ]
  return names.map((name, i) => ({
    name,
    before: names.slice(i).reduce((sum, each) => sum + LENGTHS[each], 0),
  }))
}

export const preloadMorningMood: () => Promise<Recorded> = createLoader({
  ...{ asleep, groove, awake },
})

export type MorningMood = Readonly<{
  /**
   * How far that morning is, or null for when there is no such music. Call it with every
   * state: it plays what belongs there, and is cut off as there is none any more.
   */
  follow: (leaving: Leaving | null) => void
  /** Whether any of it is heard within so many seconds. */
  isHeardWithin: (seconds: number) => boolean
  /** Silences it until it is told of again: for a game that stands still. */
  pause: () => void
  /** As a share of its usual loudness. */
  setVolume: (share: number) => void
  dispose: () => void
}>

type MorningMoodOptions = Readonly<{
  context: AudioContext
  load?: () => Promise<Recorded>
}>

export const createMorningMood = ({
  context,
  load = preloadMorningMood,
}: MorningMoodOptions): MorningMood => {
  let recorded: Recorded | null = null
  load().then(
    (loaded) => (recorded = loaded),
    () => {}, // The game does without.
  )
  const out = context.createGain()
  out.gain.value = LOUDNESS
  out.connect(context.destination)
  let volume = 1

  /** All that is in line, by when it begins and when the door is to shut. */
  type Playing = Readonly<{
    sources: readonly AudioBufferSourceNode[]
    own: GainNode
    begins: number
    shuts: number
  }>
  let playing: Playing | null = null
  /** Since when it has not been where the game is, or null while it is. */
  let offSince: number | null = null
  /** When the door was to shut by the last state it was told of. */
  let expected: number | null = null

  const stop = () => {
    expected = null
    if (!playing) return
    const { sources, own } = playing
    const now = context.currentTime
    own.gain.cancelScheduledValues(now)
    own.gain.setValueAtTime(own.gain.value, now)
    own.gain.linearRampToValueAtTime(0, now + GONE)
    for (const source of sources) source.stop(now + GONE)
    playing = null
    offSince = null
  }

  const play = (pieces: Recorded, { since, left }: Leaving) => {
    const soon = context.currentTime + LEAD
    const shuts = context.currentTime + left
    const own = context.createGain()
    own.connect(out)
    const due = piecesFor(since + left)
      .map(({ name, before }) => ({ sound: pieces[name], at: shuts - before }))
      .filter(({ sound, at }) => at + sound.duration > soon)
    const sources = due.map(({ sound, at }) => {
      const source = context.createBufferSource()
      source.buffer = sound
      source.connect(own)
      source.start(Math.max(at, soon), Math.max(0, soon - at))
      return source
    })
    const begins = Math.max(soon, Math.min(...due.map(({ at }) => at)))
    own.gain.setValueAtTime(0, context.currentTime)
    own.gain.setValueAtTime(0, soon)
    own.gain.linearRampToValueAtTime(1, soon + COMES_IN)
    playing = { sources, own, begins, shuts }
  }

  /** Whether what is in line is off for good, and not for a state that came late. */
  const isOff = (playing: Playing, shuts: number) => {
    const now = context.currentTime
    if (Math.abs(shuts - playing.shuts) <= OFF.by) {
      offSince = null
      return false
    }
    offSince ??= now
    return now - offSince >= OFF.for
  }

  const isHidden = () => document.visibilityState === "hidden"
  const onHide = () => {
    if (isHidden()) stop()
  }
  document.addEventListener("visibilitychange", onHide)

  return {
    follow(leaving) {
      if (!leaving || isHidden()) return stop()
      if (!recorded || context.state !== "running") return
      const shuts = context.currentTime + leaving.left
      const before = expected
      expected = shuts
      // A game that begins or was held up isn't going yet at the first state of it.
      if (before === null || Math.abs(shuts - before) > OFF.by) return
      if (playing && !isOff(playing, shuts)) return
      stop()
      play(recorded, leaving)
    },
    isHeardWithin: (seconds) =>
      playing !== null &&
      volume > 0 &&
      playing.begins <= context.currentTime + seconds,
    pause: stop,
    setVolume(share) {
      volume = share
      out.gain.cancelScheduledValues(context.currentTime)
      out.gain.setTargetAtTime(LOUDNESS * share, context.currentTime, EASE)
    },
    dispose() {
      document.removeEventListener("visibilitychange", onHide)
      stop()
      setTimeout(() => out.disconnect(), 1000 * GONE)
    },
  }
}
