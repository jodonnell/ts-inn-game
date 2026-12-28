import { Howl } from "howler"
import drip from "@/assets/sfx/drip.wav"
import type { World } from "@/src/sim/world"
import { dropInBarrel } from "../session/barrelEars"
import type { WholeState } from "../sim/state"

/* Plays each drop that falls into the rain barrel. */

const VOLUME = 0.45

export const createBarrelAudio = (world: World, playerId: string) => {
  // Made by scripts/make-drip.mjs
  const howl = new Howl({ src: [drip], volume: VOLUME })
  let last: WholeState | undefined
  return {
    /** To be told of each state of the game. */
    follow(now: WholeState) {
      const drop = document.hidden
        ? null
        : dropInBarrel(world, last, now, playerId)
      last = now
      if (!drop) return
      const id = howl.play()
      howl.volume(VOLUME * drop.loudness, id)
      howl.rate(drop.pitch, id)
    },
    dispose: () => howl.unload(),
  }
}
