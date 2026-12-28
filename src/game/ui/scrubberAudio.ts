import { Howl } from "howler"
import hum from "@/assets/sfx/scrubber.wav"
import type { World } from "@/src/sim/world"
import { humOfScrubber } from "../session/scrubberEars"
import type { WholeState } from "../sim/state"

/* Plays the hum of the scrubber for as long as one hears it. */

const FULL = 0.3
/** So long until it is as loud as it should be, in ms. */
const FADES = 500

export const createScrubberAudio = (world: World, playerId: string) => {
  // Made by scripts/make-scrubber.mjs
  const howl = new Howl({ src: [hum], loop: true, volume: 0 })
  let going: number | null = null
  let volume = 0
  const tell = (next: number) => {
    if (next === volume) return
    const from = volume
    volume = next
    going ??= howl.play()
    howl.fade(from, next, FADES, going)
  }
  const quiet = () => {
    tell(0)
    if (going !== null) howl.stop(going)
    going = null
  }
  const onHidden = () => {
    if (document.hidden) quiet()
  }
  document.addEventListener("visibilitychange", onHidden)
  return {
    /** To be told of each state of the game. */
    follow(now: WholeState) {
      if (!document.hidden) tell(FULL * humOfScrubber(world, now, playerId))
    },
    /** Until it is told of another state. */
    quiet,
    dispose() {
      document.removeEventListener("visibilitychange", onHidden)
      howl.unload()
    },
  }
}
