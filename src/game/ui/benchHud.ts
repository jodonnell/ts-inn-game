import { TOWN_CONFIG } from "@/src/game/sim/config"
import { metalFor, offersOf, type Offer } from "@/src/game/sim/bench"
import { asTheyDo } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { storyOf } from "@/src/game/sim/stories/residents"
import { storyLineOf } from "@/src/game/sim/stories/step"
import type { Config } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { worldOf } from "@/src/sim/wings"
import type { World } from "@/src/sim/world"
import type { LineId } from "@/src/outside/town/sim/lines"
import type { RescuedId } from "@/src/outside/town/sim/place"

/** What is on the panel of who makes things, and what one has to pay with. */
export type BenchHud = Readonly<{
  who: RescuedId
  says: LineId
  money: number
  metal: number
  /** Each with its place: what is for a gun is in the second column. */
  offers: readonly (Offer & Readonly<{ x: number; y: number }>)[]
}>

/** The panel that this player has open, if they have one. */
export const benchOf = (
  inn: World,
  state: WholeState,
  id: string,
  config: Config = TOWN_CONFIG,
): BenchHud | null => {
  const { town } = state
  const who = town?.looks?.[id]?.maker
  if (!town || !who) return null
  // They may live in a wing.
  const world = worldOf(inn, state)
  const rows = [0, 0]
  const story = storyOf(who)
  const said = story && storyLineOf(town, story)
  // What is new they only say to who talks to them.
  const waits = said && !said.isNews ? said.line : undefined
  return {
    ...{ who, says: waits ?? asTheyDo(world, state, who, config) },
    ...{ money: moneyOf(state), metal: metalFor(town, id) },
    offers: offersOf(world, state, id, config, who).map((offer) => {
      const x = offer.kind === "step" ? 1 : 0
      return { ...offer, x, y: rows[x]++ }
    }),
  }
}
