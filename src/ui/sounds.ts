import { Howl, Howler } from "howler"
import bell from "@/assets/sfx/bell.mp3"
import buzz from "@/assets/sfx/buzz.wav"
import creak from "@/assets/sfx/creak.wav"
import drip from "@/assets/sfx/drip.wav"
import hum from "@/assets/sfx/hum.wav"
import latch from "@/assets/sfx/latch.wav"
import rain from "@/assets/sfx/rain.wav"
import rumble from "@/assets/sfx/rumble.wav"
import rustle from "@/assets/sfx/rustle.wav"
import thunderclap from "@/assets/sfx/thunderclap.wav"
import voice from "@/assets/sfx/voice.wav"
import type { Sound } from "@/src/session/sounds"
import { SYLLABLES, TUNE } from "./voice"

/**
 * Each sound's file and loudness, and how many milliseconds late it may start.
 * It can be late if the file is still loading, if the tab is hidden, or if the
 * browser blocks sound until the player presses a key or clicks. After that it
 * isn't played at all. A sound that a hidden tab broke off goes by the same.
 */
const SOUNDS = {
  bell: { src: bell, volume: 1, patience: 10000 },
  // Both thunders are made by scripts/make-thunder.mjs.
  thunderclap: { src: thunderclap, volume: 0.7, patience: 500 },
  rumble: { src: rumble, volume: 0.45, patience: 500 },
  // A phone's, made by scripts/make-buzz.mjs
  buzz: { src: buzz, volume: 0.4, patience: 500 },
  // Something picked up, made by scripts/make-rustle.mjs
  rustle: { src: rustle, volume: 0.4, patience: 250 },
  // A door that swings open and shut, made by scripts/make-door.mjs
  creak: { src: creak, volume: 0.4, patience: 250 },
  latch: { src: latch, volume: 0.45, patience: 250 },
  // Water that drips on and on in the room one is in
  drip: { src: drip, volume: 0.2, patience: 250 },
  // Syllables of a babble, made by scripts/make-voice.mjs. They come often, so
  // softly, and one that is late is better left out.
  voice: { src: voice, volume: 0.25, patience: 100 },
  // The notes of a tune, made by scripts/make-hum.mjs. They are held for longer
  // than syllables, and sound louder for it.
  hum: { src: hum, volume: 0.16, patience: 100 },
} satisfies Record<Sound, object>

/** The voice's syllables, by their number, as parts of its file. */
const VOICE_SPRITE = Object.fromEntries(
  Array.from(
    { length: SYLLABLES.count },
    (_, i): [string, [number, number]] => [
      String(i),
      [i * SYLLABLES.every, SYLLABLES.length],
    ],
  ),
)

/** The tune's notes, the same way. */
const HUM_SPRITE = Object.fromEntries(
  TUNE.map(({ at, length }, i): [string, [number, number]] => [
    String(i),
    [at, length],
  ]),
)

/**
 * How a sound is played: `pitch` as a share of its own (2 is an octave up),
 * `loudness` as a share of its usual, and for the voice, which syllable, or of a tune, which note.
 */
export type HowPlayed = Readonly<{
  pitch?: number
  loudness?: number
  syllable?: number
}>

/**
 * A press that lets the browser play sound may also skip the opening scene. So
 * what has waited for one waits this many milliseconds more, to be hushed first.
 */
const AFTER_PRESS = 150

/** As long as the picture takes when the opening scene is skipped. */
const HUSH_MS = 330

/**
 * How loud rain is in the street, made by scripts/make-rain.mjs, and how long it
 * takes to get as loud as it is somewhere else, as through the front door.
 */
const RAIN = { volume: 0.35, fadeMs: 800 }

/** Something that started, by Howler's id. A sound can overlap itself. */
type Started = Readonly<{ sound: Sound; id: number; volume: number }>
/** More than ever play at once. */
const MOST_STARTED = 20

/** Plays the game's sounds, but never in a hidden tab. */
export type Sounds = Readonly<{
  play: (sound: Sound, how?: HowPlayed) => void
  /**
   * How loud the rain is from now on, from 0 to 1. It goes on by itself, and
   * starts as soon as it can be heard, however late. Call it as often as you like.
   */
  rain: (loudness: number) => void
  /**
   * Fades them all out quickly, but for the rain. Those still waiting to start
   * never do.
   */
  hush: () => void
  /** Stops and frees them all. */
  dispose: () => void
}>

/**
 * Asks to be heard, within a press. Safari may allow sound only then, and with a
 * friend, the game starts at the press of whoever is ready last.
 */
export const allowSound = () => {
  // Howler only has its final context once a sound is made: where it doesn't run at
  // 44100 Hz, that closes the first one, and what the press allowed is lost with it.
  new Howl({ src: [bell], preload: false }).unload()
  void Howler.ctx?.resume().catch(() => {})
}

export const createSounds = (): Sounds => {
  /** When each sound that hasn't started yet was asked for, and how. */
  const asked = new Map<Sound, { at: number; how: HowPlayed }>()
  /** It waits for the browser to let sound play. */
  let isWaking = false
  /** The latest ones. Many of them have ended. */
  let started: Started[] = []

  /** The rain's one loop, while there is one, and how loud it gets or is. */
  let raining: { id: number; volume: number } | null = null
  /** How loud it should be. */
  let rainVolume = 0
  const isRainRight = () => (raining?.volume ?? 0) === rainVolume

  const isHidden = () => document.visibilityState === "hidden"

  const isAllowed = () => {
    // It has none in a browser without Web Audio.
    const context = Howler.ctx as AudioContext | null
    return !context || context.state === "running"
  }

  const stopRain = (id: number) => {
    raining = null
    rainHowl.stop(id)
  }
  const followRain = () => {
    if (isRainRight() || rainHowl.state() !== "loaded") return
    const id = raining?.id ?? rainHowl.play()
    raining = { id, volume: rainVolume }
    const from = rainHowl.volume(id) as number
    if (from === 0 && rainVolume === 0) stopRain(id)
    else rainHowl.fade(from, rainVolume, RAIN.fadeMs, id)
  }

  const start = () => {
    if (isHidden()) return
    followRain()
    for (const [sound, { at, how }] of asked) {
      const howl = howls[sound]
      if (howl.state() !== "loaded") continue
      asked.delete(sound)
      if (performance.now() - at > SOUNDS[sound].patience) continue
      const { pitch, loudness = 1, syllable } = how
      const id = howl.play(
        syllable === undefined ? undefined : String(syllable),
      )
      const volume = SOUNDS[sound].volume * loudness
      if (pitch !== undefined) howl.rate(pitch, id)
      if (loudness !== 1) howl.volume(volume, id)
      // Those that have ended go first, so that many short ones, like the
      // blips of a voice, never push out a long one that still plays.
      const playing = started.filter((each) =>
        howls[each.sound].playing(each.id),
      )
      started = [...playing, { sound, id, volume }].slice(-MOST_STARTED)
    }
  }
  /**
   * Starts what was asked for, once it can be heard. Howler would do this too,
   * but it would play everything that it was asked for in the meantime at once.
   */
  const startWhenAllowed = () => {
    if (isAllowed()) return start()
    if (isWaking || (asked.size === 0 && isRainRight())) return
    isWaking = true
    const before = performance.now()
    const stopWaiting = () => {
      isWaking = false
    }
    Howler.ctx.resume().then(() => {
      stopWaiting()
      const wasBlocked = performance.now() - before > AFTER_PRESS
      if (wasBlocked) setTimeout(start, AFTER_PRESS)
      else start()
    }, stopWaiting)
  }

  const load = (
    { src, volume }: { src: string; volume: number },
    sprite?: Record<string, [number, number]>,
  ) => new Howl({ src: [src], volume, sprite, onload: startWhenAllowed })
  const howls: Record<Sound, Howl> = {
    bell: load(SOUNDS.bell),
    thunderclap: load(SOUNDS.thunderclap),
    rumble: load(SOUNDS.rumble),
    buzz: load(SOUNDS.buzz),
    rustle: load(SOUNDS.rustle),
    creak: load(SOUNDS.creak),
    latch: load(SOUNDS.latch),
    drip: load(SOUNDS.drip),
    voice: load(SOUNDS.voice, VOICE_SPRITE),
    hum: load(SOUNDS.hum, HUM_SPRITE),
  }

  const rainHowl = new Howl({
    ...{ src: [rain], loop: true, volume: 0, onload: startWhenAllowed },
    // Howler also calls this when another fade takes over.
    onfade(id) {
      const isSilent = raining?.volume === 0 && rainHowl.volume(id) === 0
      if (isSilent) stopRain(id)
    },
  })

  // Safari may allow sound only if it is asked within the press that starts the
  // game, and not at the first sound, a moment later. Blocked, it just waits.
  void Howler.ctx?.resume().catch(() => {})

  let paused: Started[] = []
  let hiddenAt = 0
  const onVisibilityChange = () => {
    if (isHidden()) {
      hiddenAt = performance.now()
      paused = started.filter(({ sound, id }) => howls[sound].playing(id))
      paused.forEach(({ sound, id }) => howls[sound].pause(id))
      if (raining) rainHowl.pause(raining.id)
      return
    }
    const hiddenFor = performance.now() - hiddenAt
    for (const { sound, id } of paused) {
      // This goes on from where it was paused, unless that was too long ago.
      if (hiddenFor <= SOUNDS[sound].patience) howls[sound].play(id)
      else howls[sound].stop(id)
    }
    paused = []
    if (raining) rainHowl.play(raining.id)
    startWhenAllowed()
  }
  document.addEventListener("visibilitychange", onVisibilityChange)

  return {
    play(sound, how = {}) {
      asked.set(sound, { at: performance.now(), how })
      startWhenAllowed()
    },
    rain(loudness) {
      // Howler fades by hundredths. It also goes silent sooner for it.
      rainVolume = Math.round(100 * RAIN.volume * loudness) / 100
      if (isRainRight()) return
      // Not the others: one that waits for a press may still be hushed by it.
      if (!isAllowed()) startWhenAllowed()
      else if (!isHidden()) followRain()
    },
    hush() {
      asked.clear()
      paused = []
      for (const { sound, id, volume } of started) {
        const howl = howls[sound]
        const stop = () => void howl.stop(id)
        if (!howl.playing(id)) {
          stop()
          continue
        }
        howl.once("fade", stop, id)
        howl.fade(volume, 0, HUSH_MS, id)
      }
      started = []
    },
    dispose() {
      document.removeEventListener("visibilitychange", onVisibilityChange)
      asked.clear()
      Object.values(howls).forEach((howl) => howl.unload())
      rainHowl.unload()
    },
  }
}
