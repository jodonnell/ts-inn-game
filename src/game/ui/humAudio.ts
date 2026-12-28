import { Howl } from "howler"
import type { WholeState } from "../sim/state"

/* Plays a sound over and over for as long as one hears it, as loud as it is at the time. */

/** So long until it is as loud as it should be, in ms. */
const FADES = 500

export const createHumAudio = (
  src: string,
  /** How loud it is at the most, */
  full: number,
  /** and how much of that one hears now, up to 1. */
  loudOf: (state: WholeState) => number,
  /** How high it sounds, which is 1 as it was made. */
  pitchOf: (state: WholeState) => number = () => 1,
) => {
  const howl = new Howl({ src: [src], loop: true, volume: 0 })
  let going: number | null = null
  let volume = 0
  let pitch = 1
  const tell = (next: number) => {
    if (next === volume) return
    const from = volume
    volume = next
    going ??= howl.play()
    howl.fade(from, next, FADES, going)
  }
  const tune = (next: number) => {
    if (next === pitch || going === null) return
    pitch = next
    howl.rate(next, going)
  }
  const quiet = () => {
    tell(0)
    if (going !== null) howl.stop(going)
    going = null
    pitch = 1
  }
  const onHidden = () => {
    if (document.hidden) quiet()
  }
  document.addEventListener("visibilitychange", onHidden)
  return {
    /** To be told of each state of the game. */
    follow(now: WholeState) {
      if (document.hidden) return
      const loud = loudOf(now)
      tell(full * loud)
      if (loud > 0) tune(pitchOf(now))
    },
    /** Until it is told of another state. */
    quiet,
    dispose() {
      document.removeEventListener("visibilitychange", onHidden)
      howl.unload()
    },
  }
}
