import type { Config } from "./config"
import { hungUpBy, stepOutsideCall } from "./outsideCall"
import { OWNER, ownerDoes } from "./shoe"
import type { GameState, Shoe } from "./state"
import type { World } from "./world"

type Changed = Pick<GameState, "shoe" | "phone" | "players">

/** The call at the end of a step, which began with `before`: see outsideCall.ts. */
const stepCall = (
  shoe: Shoe,
  before: GameState,
  state: GameState,
  config: Config,
): Changed => {
  const { players, step } = state
  const { ringsAt, missed, ...rest } = shoe
  const { phone, call } = stepOutsideCall(
    ...([
      { id: OWNER, ...config.shoe },
      { ringsAt, missed },
    ] as const),
    ...([before, state, config] as const),
  )
  const line = { players, phone }
  if (call === "heard") return { ...line, shoe: { ...rest, told: step } }
  return { ...line, shoe: call === "givesUp" ? null : { ...shoe, ...call } }
}

/** What of the state has to do with the shoe, at the end of a step. */
export const stepShoe = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): Partial<Changed> => {
  const { shoe } = state
  if (!shoe || !before.shoe) return {}
  const { told } = shoe
  if (told === undefined) return stepCall(shoe, before, state, config)
  const players = hungUpBy(OWNER, state, config)
  const { step } = state
  switch (ownerDoes(world, state, config)) {
    case "waits": {
      if (shoe.says) return { players }
      const says = { line: "cameForShoe", since: step } as const
      return { players, shoe: { ...shoe, says } }
    }
    case "isFedUp": {
      const says = { line: "leavesWithoutShoe", since: step } as const
      return { players, shoe: { ...shoe, left: step, says } }
    }
    case "isGone":
      return { players, shoe: null }
    default:
      return { players }
  }
}
