import lengths from "@/assets/music/street/stems.json" with { type: "json" }
import { createLoader } from "@/src/shared/ui/recordings"
import { loudnessFor, STEMS, type Moment, type Stem } from "./stakes"

/*
 * A piece of the music outside, in stems which all go round together from the first, for each
 * to come in at any time and be in step. How loud each is goes by what one has to lose.
 */

type Stems = Readonly<Record<Stem, AudioBuffer>>
export type Piece = keyof typeof lengths
export const PIECES = Object.keys(lengths) as readonly Piece[]

const FILES = import.meta.glob<string>("@/assets/music/street/*/*.mp3", {
  eager: true,
  import: "default",
})
/** Where each stem of a piece is loaded from. */
export const filesOf = (piece: Piece) =>
  Object.fromEntries(
    STEMS.map((stem) => [
      stem,
      FILES[`/assets/music/street/${piece}/${stem}.mp3`],
    ]),
  ) as Readonly<Record<Stem, string>>

/** Not kept from trip to trip: they are some 100 MB once they are decoded. */
const loadStems = (piece: Piece): Promise<Stems> =>
  createLoader(filesOf(piece))()

/** How loud each is at most. All files are as loud, and those who hunt have to be heard over them. */
const LOUDNESS: Readonly<Record<Stem, number>> = {
  ...{ dread: 0.24, pulse: 0.2, break: 0.21, chase: 0.16, lure: 0.14 },
}

type Trip = { stems: Stems | null }

/** In seconds: an MP3 may begin a little late, so a round begins and ends so far into it. */
const INTO = 0.1
const LEAD = 0.05
/** How fast the volume changes, how fast a stem comes in or goes, and all of it as one goes out and home. */
const EASE = 0.06
const SWELLS = 4
const COMES_IN = 2
/** How loud it still is while it is hushed, and how fast it sinks and comes back. */
const HUSHED = 0.25
const SINKS = 0.7
const GONE = 0.8

export type StreetMusic = Readonly<{
  /**
   * How it is for somebody out there, or null once they are home, and whether it has to be hushed
   * for now. Call it for each picture.
   */
  follow: (moment: Moment | null, isHushed?: boolean) => void
  /** Silences it until it is told of again, and then goes on: for a game that stands still. */
  pause: () => void
  /** As a share of its usual loudness. */
  setVolume: (share: number) => void
  dispose: () => void
}>

type StreetMusicOptions = Readonly<{
  context: AudioContext
  piece: Piece
  load?: (piece: Piece) => Promise<Stems>
}>

export const createStreetMusic = ({
  context,
  piece,
  load = loadStems,
}: StreetMusicOptions): StreetMusic => {
  const out = context.createGain()
  const breath = context.createGain()
  breath.gain.setValueAtTime(1, 0)
  breath.connect(out).connect(context.destination)
  let isLow = false
  /** The stems of this trip, once they have loaded. */
  let trip: Trip | null = null
  /** How far into its round the piece is when it starts next. */
  let at = 0
  let going: Readonly<{
    all: GainNode
    began: number
    /** How long a round is. */
    seconds: number
    each: readonly Readonly<{
      stem: Stem
      source: AudioBufferSourceNode
      own: GainNode
    }>[]
  }> | null = null
  /** How loud each was told to be last. */
  let told: Partial<Record<Stem, number>> = {}

  const pause = () => {
    if (!going) return
    const { all, began, each, seconds } = going
    const now = context.currentTime
    at = (at + Math.max(0, now - began)) % seconds
    all.gain.cancelScheduledValues(now)
    all.gain.setValueAtTime(all.gain.value, now)
    all.gain.linearRampToValueAtTime(0, now + GONE)
    for (const { source } of each) source.stop(now + GONE)
    going = null
  }

  const begin = (stems: Stems, mix: ReturnType<typeof loudnessFor>) => {
    const seconds = lengths[piece]
    const began = context.currentTime + LEAD
    const all = context.createGain()
    all.connect(breath)
    all.gain.setValueAtTime(0, began)
    all.gain.linearRampToValueAtTime(1, began + COMES_IN)
    const each = STEMS.map((stem) => {
      const source = context.createBufferSource()
      const own = context.createGain()
      own.gain.value = LOUDNESS[stem] * mix[stem]
      own.gain.setValueAtTime(LOUDNESS[stem] * mix[stem], began)
      Object.assign(source, {
        ...{ buffer: stems[stem], loop: true },
        ...{ loopStart: INTO, loopEnd: INTO + seconds },
      })
      source.connect(own).connect(all)
      source.start(began, INTO + at)
      return { stem, source, own }
    })
    // All of them end at once.
    each[0].source.onended = () => all.disconnect()
    told = mix
    going = { all, began, each, seconds }
  }

  const isHidden = () => document.visibilityState === "hidden"
  const onHide = () => {
    if (isHidden()) pause()
  }
  document.addEventListener("visibilitychange", onHide)

  return {
    follow(moment, isHushed = false) {
      if (isHushed !== isLow)
        breath.gain.setTargetAtTime(
          isHushed ? HUSHED : 1,
          context.currentTime,
          SINKS,
        )
      isLow = isHushed
      if (!moment) {
        pause()
        trip = null
        at = 0
        return
      }
      if (!trip) {
        const own: Trip = { stems: null }
        trip = own
        load(piece).then(
          (stems) => (own.stems = stems),
          () => {}, // The street does without.
        )
      }
      if (!trip.stems || isHidden() || context.state !== "running") return
      const mix = loudnessFor(moment)
      if (!going) return begin(trip.stems, mix)
      for (const { stem, own } of going.each)
        if (mix[stem] !== told[stem])
          own.gain.setTargetAtTime(
            ...([LOUDNESS[stem] * mix[stem], context.currentTime] as const),
            SWELLS,
          )
      told = mix
    },
    pause,
    setVolume(share) {
      out.gain.cancelScheduledValues(context.currentTime)
      out.gain.setTargetAtTime(share, context.currentTime, EASE)
    },
    dispose() {
      document.removeEventListener("visibilitychange", onHide)
      pause()
      trip = null
      setTimeout(() => out.disconnect(), 1000 * GONE)
    },
  }
}
