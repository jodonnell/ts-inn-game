import high from "@/assets/music/high.wav"
import low from "@/assets/music/low.wav"
import {
  fullnessOf,
  levelAfterBar,
  notesIn,
  SCORE,
  speedAt,
  type Note,
  type Score,
} from "./score"

/** The two files that all notes are in. */
type Notes = Readonly<Record<"low" | "high", AudioBuffer>>

/** So that the strings at the start are about as loud as the rain indoors. */
const LOUDNESS = 0.9

/** How often notes are put in line, and how far ahead of when they are due. */
const EVERY_MS = 25
const AHEAD = 0.3
/** In steps: the speed can change as often as this. */
const AT_ONCE = 0.25
/** In steps */
const BEAT = 4
const BAR = 16
/** If it gets more frantic by this much at once, all stop for a roll. */
const JUMP = 0.15
/** By how many beats a minute its speed changes in a beat, but for in a roll. */
const HURRIES = 2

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
   * How frantic it is from now on, from 0 to 1, or null for no music. Call it as often
   * as you like: the music gets there in its own time, by whole bars.
   */
  follow: (frenzy: number | null) => void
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

  const places = new Map<string, StereoPannerNode>()
  /** Where notes from one side and with as much echo go. */
  const placeFor = (isMuffled: boolean, pan: number, echo: number) => {
    const key = `${isMuffled} ${pan} ${echo}`
    const known = places.get(key)
    if (known) return known
    const place = context.createStereoPanner()
    place.pan.value = pan
    place.connect(isMuffled ? muffler : limiter)
    if (echo > 0) {
      const sent = context.createGain()
      sent.gain.value = echo
      place.connect(sent).connect(room)
    }
    places.set(key, place)
    return place
  }

  let goal: number | null = null
  /** How frantic it is played, which gets to the goal by whole bars. */
  let level = 0
  /** In beats a minute */
  let speed = speedAt(level)
  let volume = 1
  let isPaused = false
  let step = 0
  /** How many steps into the roll it is, and how fast it was before, if it is in one. */
  let roll: Readonly<{ step: number; from: number }> | null = null
  /** Until when notes are in line, or null while it doesn't play. */
  let until: number | null = null
  const voices = new Set<AudioBufferSourceNode>()

  const ease = ({ gain }: GainNode, value: number) => {
    gain.cancelScheduledValues(context.currentTime)
    gain.setTargetAtTime(value, context.currentTime, EASE)
  }
  const setLoudness = () => ease(out, LOUDNESS * volume)
  const setLevel = (next: number, when: number) => {
    level = next
    const { from, to, openAt } = MUFFLED
    const open = Math.min(1, level / openAt)
    const hertz = Math.min(
      from * (to / from) ** open,
      0.45 * context.sampleRate,
    )
    muffler.frequency.setTargetAtTime(hertz, when, EASE)
  }

  const playNote = (
    [, id, full, held, pan, echo]: Note,
    when: number,
    { fullness = 1, isMuffled = false } = {},
  ) => {
    const loudness = full * fullness
    const [file, start, length, isHeld] = score.sounds[id]
    const source = context.createBufferSource()
    const own = context.createGain()
    source.buffer = notes![file]
    own.gain.value = loudness
    const lasts = isHeld ? Math.min(length, (held * score.bpm) / speed) : length
    if (lasts < length) {
      own.gain.setValueAtTime(loudness, when + Math.max(0, lasts - LET_GO))
      own.gain.linearRampToValueAtTime(0, when + lasts)
    }
    source.connect(own).connect(placeFor(isMuffled, pan, echo))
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
    roll = null
    ease(out, 0)
    for (const voice of voices) voice.stop(context.currentTime + SILENT_AFTER)
  }

  /** Puts a moment of the roll in line. As it is over, the tune begins anew. */
  const playRoll = (
    when: number,
    { step: at, from }: NonNullable<typeof roll>,
  ) => {
    const { steps, notes: rolled } = score.entrance
    const isOver = at >= steps
    const to = speedAt(goal!)
    speed = from + (to - from) * Math.min(1, at / steps)
    for (const note of rolled)
      if (note[0] >= at && note[0] < at + AT_ONCE)
        playNote(note, when + (note[0] - at) * stepSeconds())
    if (!isOver) {
      roll = { step: at + AT_ONCE, from }
      return true
    }
    roll = null
    step = 0
    setLevel(goal!, when)
    return false
  }

  const stepSeconds = () => 60 / speed / BEAT

  /** Puts the next moment in line, and tells how many seconds it takes. */
  const playMoment = (when: number): number => {
    const isJump = goal! - level >= JUMP
    if (!roll && isJump && step % BEAT === 0) roll = { step: 0, from: speed }
    if (roll && playRoll(when, roll)) return AT_ONCE * stepSeconds()

    if (step % BAR === 0 && level !== goal && !isJump)
      setLevel(levelAfterBar(level, goal!), when)
    const most = (HURRIES * AT_ONCE) / BEAT
    const missing = speedAt(level) - speed
    speed += Math.min(most, Math.max(-most, missing))
    for (const part of score.parts) {
      const fullness = fullnessOf(part, level)
      if (fullness === 0) continue
      // The strings and the bassoon are the classical ones, and always clear.
      const how = { fullness, isMuffled: part.from > 0 }
      for (const { note, after } of notesIn(part.notes, step, AT_ONCE, score))
        playNote(note, when + after * stepSeconds(), how)
    }
    step += AT_ONCE
    return AT_ONCE * stepSeconds()
  }

  const tick = () => {
    const now = context.currentTime
    if (goal === null || isPaused || volume === 0) return silence()
    if (document.visibilityState === "hidden") return silence()
    if (!notes || context.state !== "running") return
    if (until === null) {
      until = now + LEAD
      setLoudness()
      setLevel(level, now)
    }
    // After a hitch it goes on from here, and doesn't catch up.
    if (until < now) until = now + LEAD
    while (until < now + AHEAD) until += playMoment(until)
  }
  const timer = setInterval(tick, EVERY_MS)

  return {
    follow(now) {
      isPaused = false
      // From the beginning, and as frantic as it is by then
      if (goal === null && now !== null) {
        level = now
        speed = speedAt(level)
        step = 0
      }
      goal = now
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
