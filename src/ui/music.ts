import high from "@/assets/music/high.wav"
import low from "@/assets/music/low.wav"
import {
  drift,
  fullnessOf,
  notesIn,
  SCORE,
  speedAt,
  type Note,
  type Score,
} from "./score"

/** The two files that all notes are in. */
type Notes = Readonly<Record<"low" | "high", AudioBuffer>>

/** So that the strings at the start are about as loud as the rain indoors, */
const LOUDNESS = 0.9
/** and quieter still for who talks to somebody. */
const WHILE_TALKING = 0.5

/** How often notes are put in line, and how far ahead of when they are due. */
const EVERY_MS = 25
const AHEAD = 0.3
/** In steps: the speed can change as often as this. */
const AT_ONCE = 0.25
/** It starts this long after it is told to, for its first note to be in time. */
const LEAD = 0.05

/** How fast loudness changes, in seconds, and how long until all is silent. */
const EASE = 0.06
const SILENT_AFTER = 0.3
/** What is held is let go in this many seconds. */
const LET_GO = 0.04

/** The funk is muffled while all is calm, as if from behind a door, and opens up. */
const MUFFLED = { from: 700, to: 19_000, openAt: 0.6 }

const loadNotes = async (): Promise<Notes> => {
  // Any context can play what this one decodes, also one made later.
  const decoder = new OfflineAudioContext(1, 1, 44_100)
  const load = async (url: string) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`No music: ${response.status}`)
    return decoder.decodeAudioData(await response.arrayBuffer())
  }
  const [lows, highs] = await Promise.all([load(low), load(high)])
  return { low: lows, high: highs }
}

let loading: Promise<Notes> | undefined
/** Loads the notes, once, so that they are there by the time a game starts. */
export const preloadMusic = (): Promise<Notes> => {
  if (!loading) {
    loading = loadNotes()
    // Whoever plays them is told as well. The next one to ask tries again.
    loading.catch(() => (loading = undefined))
  }
  return loading
}

/** What a small room does to a sound: four echoes, each softer each time round. */
const roomIn = (context: AudioContext): AudioBuffer => {
  const { sampleRate } = context
  const length = Math.round(1.1 * sampleRate)
  const buffer = context.createBuffer(2, length, sampleRate)
  for (const side of [0, 1]) {
    const samples = buffer.getChannelData(side)
    for (const ms of [25.3, 29, 32.2, 35.3]) {
      const seconds = (ms + 0.5 * side) / 1000
      const line = new Float32Array(Math.round(seconds * sampleRate))
      let soft = 0
      for (let i = 0; i < length; i += 1) {
        const at = i % line.length
        const heard = line[at]
        soft = 0.6 * heard + 0.4 * soft
        line[at] = (i === 0 ? 1 : 0) + 0.76 * soft
        samples[i] += 0.2 * heard
      }
    }
  }
  return buffer
}

export type Music = Readonly<{
  /**
   * How frantic it is from now on, from 0 to 1, or null for no music, and whether the
   * player talks to somebody. Call it as often as you like.
   */
  follow: (frenzy: number | null, isTalking?: boolean) => void
  /** Silences it until it is told of again: for a game that stands still. */
  pause: () => void
  /** As a share of its usual loudness. */
  setVolume: (share: number) => void
  dispose: () => void
}>

type MusicOptions = Readonly<{
  context: AudioContext
  load?: () => Promise<Notes>
  score?: Score
}>

/** Plays the music of the first day, a note at a time: see score.ts. */
export const createMusic = ({
  context,
  load = preloadMusic,
  score = SCORE,
}: MusicOptions): Music => {
  let notes: Notes | null = null
  load().then(
    (loaded) => (notes = loaded),
    () => {}, // The game does without.
  )

  const out = context.createGain()
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -5
  limiter.knee.value = 4
  limiter.ratio.value = 12
  limiter.attack.value = 0.002
  limiter.release.value = 0.12
  limiter.connect(out).connect(context.destination)
  const muffler = context.createBiquadFilter()
  muffler.type = "lowpass"
  muffler.Q.value = 0.5
  muffler.connect(limiter)
  const room = context.createConvolver()
  room.normalize = false
  room.buffer = roomIn(context)
  room.connect(limiter)

  const parts = score.parts.map((part) => {
    const [dry, wet] = [context.createGain(), context.createGain()]
    // The strings and the bassoon are the classical ones, and always clear.
    dry.connect(part.from > 0 ? muffler : limiter)
    wet.connect(room)
    return { part, dry, wet, places: new Map<string, StereoPannerNode>() }
  })
  type Playing = (typeof parts)[number]

  /** Where notes from one side and with as much echo go. */
  const placeFor = (
    { dry, wet, places }: Playing,
    pan: number,
    echo: number,
  ) => {
    const key = `${pan} ${echo}`
    const known = places.get(key)
    if (known) return known
    const place = context.createStereoPanner()
    place.pan.value = pan
    place.connect(dry)
    if (echo > 0) {
      const sent = context.createGain()
      sent.gain.value = echo
      place.connect(sent).connect(wet)
    }
    places.set(key, place)
    return place
  }

  let goal: number | null = null
  let frenzy = 0
  let isTalking = false
  let volume = 1
  let isPaused = false
  let step = 0
  /** Until when notes are in line, or null while it doesn't play. */
  let until: number | null = null
  const voices = new Set<AudioBufferSourceNode>()

  const ease = ({ gain }: GainNode, value: number) => {
    gain.cancelScheduledValues(context.currentTime)
    gain.setTargetAtTime(value, context.currentTime, EASE)
  }
  const setLoudness = () =>
    ease(out, LOUDNESS * volume * (isTalking ? WHILE_TALKING : 1))
  const setFullness = () => {
    for (const { part, dry, wet } of parts) {
      const fullness = fullnessOf(part, frenzy)
      ease(dry, fullness)
      ease(wet, fullness)
    }
    const { from, to, openAt } = MUFFLED
    const open = Math.min(1, frenzy / openAt)
    const hertz = Math.min(
      from * (to / from) ** open,
      0.45 * context.sampleRate,
    )
    muffler.frequency.setTargetAtTime(hertz, context.currentTime, EASE)
  }

  const playNote = (
    playing: Playing,
    [, id, loudness, held, pan, echo]: Note,
    when: number,
    bpm: number,
  ) => {
    const [file, start, length, isHeld] = score.sounds[id]
    const source = context.createBufferSource()
    const own = context.createGain()
    source.buffer = notes![file]
    own.gain.value = loudness
    const lasts = isHeld ? Math.min(length, (held * score.bpm) / bpm) : length
    if (lasts < length) {
      own.gain.setValueAtTime(loudness, when + Math.max(0, lasts - LET_GO))
      own.gain.linearRampToValueAtTime(0, when + lasts)
    }
    source.connect(own).connect(placeFor(playing, pan, echo))
    source.start(when, start, lasts)
    voices.add(source)
    source.onended = () => {
      voices.delete(source)
      own.disconnect()
    }
  }

  const silence = () => {
    if (until === null) return
    until = null
    ease(out, 0)
    for (const voice of voices) voice.stop(context.currentTime + SILENT_AFTER)
  }

  let last = context.currentTime
  const tick = () => {
    const now = context.currentTime
    const passed = now - last
    last = now
    if (goal === null || isPaused || volume === 0) return silence()
    if (document.visibilityState === "hidden") return silence()
    if (!notes || context.state !== "running") return
    if (until === null) {
      until = now + LEAD
      setLoudness()
      setFullness()
    } else if (frenzy !== goal) {
      frenzy = drift(frenzy, goal, passed)
      setFullness()
    }
    // After a hitch it goes on from here, and doesn't catch up.
    if (until < now) until = now + LEAD
    while (until < now + AHEAD) {
      const bpm = speedAt(frenzy)
      const stepSeconds = 60 / bpm / 4
      for (const playing of parts) {
        if (fullnessOf(playing.part, frenzy) === 0) continue
        for (const { note, after } of notesIn(
          playing.part.notes,
          step,
          AT_ONCE,
          score,
        ))
          playNote(playing, note, until + after * stepSeconds, bpm)
      }
      step += AT_ONCE
      until += AT_ONCE * stepSeconds
    }
  }
  const timer = setInterval(tick, EVERY_MS)

  return {
    follow(now, talks = false) {
      isPaused = false
      // From the beginning, and as frantic as it is by then
      if (goal === null && now !== null) {
        frenzy = now
        step = 0
      }
      goal = now
      if (talks === isTalking) return
      isTalking = talks
      if (until !== null) setLoudness()
    },
    pause() {
      isPaused = true
      silence()
    },
    setVolume(share) {
      volume = share
      if (until !== null) setLoudness()
    },
    dispose() {
      clearInterval(timer)
      silence()
      setTimeout(() => out.disconnect(), 1000 * SILENT_AFTER)
    },
  }
}
