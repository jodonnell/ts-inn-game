import type { Config } from "./config"
import { withoutLitterOf } from "./litter"
import { isBusy } from "./minding"
import { withPatch } from "./mud"
import { isOut } from "./outings"
import { hasRun } from "./running"
import { withoutSaid } from "./speech"
import type { Egg, GameState, Guest, Mud, Player } from "./state"
import { distance, type World } from "./world"

/*
 * Who steps on an egg of the hen's: see eggs.ts. It breaks, and is to be mopped up like
 * mud. They sit there for a moment, and nobody is hurt. A guest who walks doesn't look where
 * they go, and thinks less of the inn, once a stay. A player only slips if they run. They
 * drop what they carry, and the eggs in their pocket are done for too.
 */

/** Whether a guest has slipped just now, and doesn't walk on yet. */
export const isDown = (
  { slipped }: Pick<Guest, "slipped">,
  step: number,
  { hen: { downSteps } }: Config,
): boolean => slipped !== undefined && step - slipped < downSteps

const YOLK = /^mud-\d+-egg-\d+$/
/** Whether what is to be mopped up is a broken egg, and no mud. */
export const isYolk = ({ id }: Pick<Mud, "id">): boolean => YOLK.test(id)

const yolkOf = (
  { id, place: { x, y } }: Egg,
  step: number,
  { mudPatch }: Config,
): Mud => ({
  // As that of who leaves mud: see mud.ts
  id: `mud-${step}-${id}`,
  ...{ width: mudPatch.width, height: mudPatch.height },
  ...{ x: x + mudPatch.x, y: y + mudPatch.y, work: 0 },
})

const slippedGuest = (
  state: GameState,
  guest: Guest,
  config: Config,
): Guest => ({
  ...{ ...guest, slipped: state.step },
  ...(!isBusy(state, guest, config) && {
    says: { line: "slippedOnEgg", since: state.step },
  }),
})

const slippedPlayer = (player: Player, { step }: GameState, config: Config) => {
  const { workIn: _, eggs: __, ...others } = player
  void [_, __]
  return {
    ...others,
    bitten: {
      ...{ left: config.hen.downSteps, moveX: 0, moveY: 0 },
      by: "egg",
    },
    said: { choice: "anEgg", since: step },
  } satisfies Player
}

/** The state at the end of a step, in which some may have stepped on an egg. */
export const stepSlipping = (
  world: World,
  { players, guests }: Pick<GameState, "players" | "guests">,
  after: GameState,
  config: Config,
): GameState => {
  const quiet = after.guests.map((guest) =>
    withoutSaid(guest, ["slippedOnEgg"], after.step, config),
  )
  const state = quiet.some((guest, i) => guest !== after.guests[i])
    ? { ...after, guests: quiet }
    : after
  if (!state.hen || state.hen.eggs.length === 0) return state
  const within = config.hen.slipTiles * config.unitsPerTile
  return state.hen.eggs.reduce((now, egg) => {
    const isOn = ({ place }: Player | Guest) =>
      distance(place, egg.place) <= within
    const guest = now.guests.find((each) => {
      const before = guests.find(({ id }) => id === each.id)
      const hasMoved =
        before !== undefined && distance(before.place, each.place) > 0
      return hasMoved && isOn(each) && !isOut(each)
    })
    const player = now.players.find((each) => {
      const before = players.find(({ id }) => id === each.id)
      return before && hasRun(before, each) && isOn(each) && !each.bitten
    })
    if (!guest && !player) return now
    return {
      ...now,
      ...(player && withoutLitterOf(world, now, player, config)),
      hen: {
        ...now.hen!,
        eggs: now.hen!.eggs.filter(({ id }) => id !== egg.id),
      },
      mud: withPatch(now.mud, yolkOf(egg, now.step, config)),
      guests: now.guests.map((each) =>
        each === guest ? slippedGuest(now, each, config) : each,
      ),
      players: now.players.map((each) =>
        each === player ? slippedPlayer(each, now, config) : each,
      ),
    }
  }, state)
}
