import { inReach, type InReach } from "@/src/game/sim/spotter/scouting"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"

const LASTS = 1.5 * STEPS_PER_SECOND

export type Pause = Readonly<{
  follow: (state: SpotterState) => void
  isOn: () => boolean
}>

/**
 * With one key the pilot searches, and sets off what is near once nothing is left to search. Who
 * presses it again for the next search mustn't call everybody there, so that waits for a moment.
 */
export const createPause = (): Pause => {
  let searched: string | undefined
  let near: InReach | undefined
  let [step, until] = [0, 0]
  return {
    follow(state) {
      const next = inReach(state)
      if (next?.gadget && near?.spot && near.spot === searched)
        until = state.step + LASTS
      near = next
      step = state.step
      searched = state.hunt.scouts ?? undefined
    },
    isOn: () => near?.gadget !== undefined && step < until,
  }
}
