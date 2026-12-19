import { Howl, Howler } from "howler"
import bell from "@/assets/sfx/bell.mp3"
import drip from "@/assets/sfx/drip.wav"
import rumble from "@/assets/sfx/rumble.wav"
import thunderclap from "@/assets/sfx/thunderclap.wav"
import type { Sound } from "@/src/session/sounds"

/**
 * Each sound's file and loudness, and how many milliseconds late it may start.
 * It can be late if the file is still loading, if the tab is hidden, or if the
 * browser blocks sound until the player presses a key or clicks. After that it
 * isn't played at all. A sound that a hidden tab broke off goes by the same.
 */
const SOUNDS = {
  bell: { src: bell, volume: 1, patience: 10000 },
  drip: { src: drip, volume: 0.25, patience: 250 },
  // Both are made by scripts/make-thunder.mjs.
  thunderclap: { src: thunderclap, volume: 0.7, patience: 500 },
  rumble: { src: rumble, volume: 0.45, patience: 500 },
} satisfies Record<Sound, object>
const NAMES = Object.keys(SOUNDS) as Sound[]

/** Plays the game's sounds, but never in a hidden tab. */
export type Sounds = Readonly<{
  play: (sound: Sound) => void
  /** Stops and frees them all. */
  dispose: () => void
}>

export const createSounds = (): Sounds => {
  /** When each sound that hasn't started yet was asked for. */
  const asked = new Map<Sound, number>()
  /** It waits for the browser to let sound play. */
  let isWaking = false

  const isHidden = () => document.visibilityState === "hidden"

  const start = () => {
    if (isHidden()) return
    for (const [sound, at] of asked) {
      const howl = howls[sound]
      if (howl.state() !== "loaded") continue
      asked.delete(sound)
      if (performance.now() - at <= SOUNDS[sound].patience) howl.play()
    }
  }
  /**
   * Starts what was asked for, once it can be heard. Howler would do this too,
   * but it would play everything that it was asked for in the meantime at once.
   */
  const startWhenAllowed = () => {
    // It has none in a browser without Web Audio.
    const context = Howler.ctx as AudioContext | null
    if (!context || context.state === "running") return start()
    if (isWaking || asked.size === 0) return
    isWaking = true
    const stopWaiting = () => {
      isWaking = false
    }
    context.resume().then(() => {
      stopWaiting()
      start()
    }, stopWaiting)
  }

  const load = ({ src, volume }: { src: string; volume: number }) =>
    new Howl({ src: [src], volume, onload: startWhenAllowed })
  const howls: Record<Sound, Howl> = {
    bell: load(SOUNDS.bell),
    drip: load(SOUNDS.drip),
    thunderclap: load(SOUNDS.thunderclap),
    rumble: load(SOUNDS.rumble),
  }

  let paused: Sound[] = []
  let hiddenAt = 0
  const onVisibilityChange = () => {
    if (isHidden()) {
      hiddenAt = performance.now()
      paused = NAMES.filter((sound) => howls[sound].playing())
      paused.forEach((sound) => howls[sound].pause())
      return
    }
    const hiddenFor = performance.now() - hiddenAt
    for (const sound of paused) {
      // This goes on from where it was paused, unless that was too long ago.
      if (hiddenFor <= SOUNDS[sound].patience) howls[sound].play()
      else howls[sound].stop()
    }
    paused = []
    startWhenAllowed()
  }
  document.addEventListener("visibilitychange", onVisibilityChange)

  return {
    play(sound) {
      asked.set(sound, performance.now())
      startWhenAllowed()
    },
    dispose() {
      document.removeEventListener("visibilitychange", onVisibilityChange)
      asked.clear()
      Object.values(howls).forEach((howl) => howl.unload())
    },
  }
}
