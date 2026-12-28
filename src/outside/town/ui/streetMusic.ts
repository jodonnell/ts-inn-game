import doppelgangerBreak from "@/assets/music/street/doppelganger/break.mp3"
import doppelgangerChase from "@/assets/music/street/doppelganger/chase.mp3"
import doppelgangerDread from "@/assets/music/street/doppelganger/dread.mp3"
import doppelgangerLure from "@/assets/music/street/doppelganger/lure.mp3"
import doppelgangerPulse from "@/assets/music/street/doppelganger/pulse.mp3"
import erlkingBreak from "@/assets/music/street/erlking/break.mp3"
import erlkingChase from "@/assets/music/street/erlking/chase.mp3"
import erlkingDread from "@/assets/music/street/erlking/dread.mp3"
import erlkingLure from "@/assets/music/street/erlking/lure.mp3"
import erlkingPulse from "@/assets/music/street/erlking/pulse.mp3"
import lacrimosaBreak from "@/assets/music/street/lacrimosa/break.mp3"
import lacrimosaChase from "@/assets/music/street/lacrimosa/chase.mp3"
import lacrimosaDread from "@/assets/music/street/lacrimosa/dread.mp3"
import lacrimosaLure from "@/assets/music/street/lacrimosa/lure.mp3"
import lacrimosaPulse from "@/assets/music/street/lacrimosa/pulse.mp3"
import lengths from "@/assets/music/street/stems.json" with { type: "json" }
import { createLoader } from "@/src/shared/ui/recordings"
import { loudnessFor, STEMS, type Stakes, type Stem } from "./stakes"

/*
 * The music outside: a piece on each trip, in stems which all go round together from the first, for each
 * to come in at any time and be in step. How loud each is goes by what one has to lose.
 */

type Stems = Readonly<Record<Stem, AudioBuffer>>
const FILES = {
  erlking: {
    ...{ dread: erlkingDread, pulse: erlkingPulse, break: erlkingBreak },
    ...{ chase: erlkingChase, lure: erlkingLure },
  },
  lacrimosa: {
    ...{ dread: lacrimosaDread, pulse: lacrimosaPulse, break: lacrimosaBreak },
    ...{ chase: lacrimosaChase, lure: lacrimosaLure },
  },
  doppelganger: {
    ...{
      dread: doppelgangerDread,
      pulse: doppelgangerPulse,
      break: doppelgangerBreak,
    },
    ...{ chase: doppelgangerChase, lure: doppelgangerLure },
  },
} as const satisfies Record<keyof typeof lengths, Record<Stem, string>>
export type Piece = keyof typeof FILES
/** They come in turns. */
export const PIECES = Object.keys(FILES) as readonly Piece[]

/** Not kept from trip to trip: they are some 100 MB once they are decoded. */
const loadStems = (piece: Piece): Promise<Stems> => createLoader(FILES[piece])()

/** How loud each is at most. All files are as loud, and those who hunt have to be heard over them. */
const LOUDNESS: Readonly<Record<Stem, number>> = {
  ...{ dread: 0.24, pulse: 0.2, break: 0.21, chase: 0.16, lure: 0.14 },
}

type Trip = { piece: Piece; stems: Stems | null }

/** In seconds: an MP3 may begin a little late, so a round begins and ends so far into it. */
const INTO = 0.1
const LEAD = 0.05
/** How fast the volume changes, how fast a stem comes in or goes, and all of it as one goes out and home. */
const EASE = 0.06
const SWELLS = 1.6
const COMES_IN = 2
const GONE = 0.8

export type StreetMusic = Readonly<{
  /** What somebody out there has to lose, or null once they are home. Call it for each picture. */
  follow: (stakes: Stakes | null) => void
  /** Silences it until it is told of again, and then goes on: for a game that stands still. */
  pause: () => void
  /** As a share of its usual loudness. */
  setVolume: (share: number) => void
  dispose: () => void
}>

type StreetMusicOptions = Readonly<{
  context: AudioContext
  load?: (piece: Piece) => Promise<Stems>
  /** Which piece is the first, by its place: any, or whoever goes out once a day hears only one. */
  first?: number
}>

export const createStreetMusic = ({
  context,
  load = loadStems,
  first = Math.floor(Math.random() * PIECES.length),
}: StreetMusicOptions): StreetMusic => {
  const out = context.createGain()
  out.connect(context.destination)
  /** The stems of this trip, once they have loaded. */
  let trip: Trip | null = null
  let next = first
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

  const begin = (
    piece: Piece,
    stems: Stems,
    mix: ReturnType<typeof loudnessFor>,
  ) => {
    const seconds = lengths[piece]
    const began = context.currentTime + LEAD
    const all = context.createGain()
    all.connect(out)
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
    follow(stakes) {
      if (!stakes) {
        pause()
        trip = null
        at = 0
        return
      }
      if (!trip) {
        const piece = PIECES[next++ % PIECES.length]
        const own: Trip = { piece, stems: null }
        trip = own
        load(piece).then(
          (stems) => (own.stems = stems),
          () => {}, // The street does without.
        )
      }
      if (!trip.stems || isHidden() || context.state !== "running") return
      const mix = loudnessFor(stakes)
      if (!going) return begin(trip.piece, trip.stems, mix)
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
