import { MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { bringBackGoose, isLooseGoose } from "./goose"
import { nearestSays } from "./mouseOut"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { frontDoorOf } from "./visitor"
import { insideFrontDoor } from "./ways"
import { isAtFrontDoor } from "./wind"
import type { World } from "./world"

/*
 * The goose of the first day comes back on some later days, see troubles.ts. From some time
 * on it is out there in the street, and comes in once the front door has stood open
 * for an hour, for whoever it bit last: see goose.ts. On such a day guests don't shut that
 * door behind them, so players have to.
 */

/** Whether it is out there, and may still come in today. */
export const isGooseWaiting = (
  state: Pick<GameState, "step" | "playFrom" | "troubles" | "goose">,
  config: Config,
): boolean => {
  const { goose } = state.troubles
  const now = timeOf(state, config)
  return (
    goose !== undefined &&
    goose.inSince === undefined &&
    !isLooseGoose(state.goose) &&
    now >= goose.from &&
    now % MINUTES_PER_DAY < config.goose.leavesAt
  )
}

/** The guests, of whom those on their way through the front door leave it open. */
const leavingItOpen = (
  world: World,
  { guests }: GameState,
): GameState["guests"] =>
  shared(
    guests,
    guests.map((guest): Guest => {
      const { through } = guest
      if (!through?.shut || !isAtFrontDoor(world, guest)) return guest
      return { ...guest, through: { ...through, shut: false } }
    }),
  )

/**
 * How often it has honked out there since the front door is open, for who hears it to know
 * what comes of that. It is 0 while the door is shut.
 */
export const honksOutside = (
  state: Pick<GameState, "step" | "playFrom" | "troubles" | "goose">,
  config: Config,
): number => {
  const { openSince } = state.troubles.goose ?? {}
  if (openSince === undefined || !isGooseWaiting(state, config)) return 0
  const every = stepsIn(config.troubles.goose.honksEvery, config)
  return 1 + Math.floor((state.step - openSince) / every)
}

/** Once a player whom it bit last sees that it is back, they know what for. */
const knownBy = (state: GameState): GameState["players"] =>
  state.players.map((player) => {
    const { id, away, inBed, talk } = player
    const isGrudge = state.grudge?.kind === "player" && state.grudge.id === id
    if (!isGrudge || away || inBed !== undefined || talk) return player
    return { ...player, said: { choice: "itsHerAgain", since: state.step } }
  })

/** It storms in. Nothing changes if it can't: see `bringBackGoose`. */
export const comeBack = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const back = bringBackGoose(world, state, config)
  return back === state ? state : { ...back, players: knownBy(back) }
}

/** The state at the end of a step, in which it may come back. */
export const stepGooseReturns = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { troubles, step, doors } = state
  const { goose, ...others } = troubles
  const door = frontDoorOf(world)?.id
  if (!goose || door === undefined) return state
  if (!isGooseWaiting(state, config)) return state
  const waits = { ...state, guests: leavingItOpen(world, state) }
  const { from, openSince } = goose
  if (!doors[door])
    return openSince === undefined
      ? waits
      : { ...waits, troubles: { ...others, goose: { from } } }
  if (openSince === undefined)
    return {
      ...waits,
      troubles: { ...others, goose: { from, openSince: step } },
    }
  const { comesAfter, warnsAfter } = config.troubles.goose
  const since = step - openSince
  const inside = insideFrontDoor(world)
  if (since === stepsIn(warnsAfter, config) && inside)
    return {
      ...waits,
      players: nearestSays(state.players, inside, "wasThatAHonk", step),
    }
  if (since < stepsIn(comesAfter, config)) return waits
  return comeBack(
    world,
    { ...waits, troubles: { ...others, goose: { from, inSince: step } } },
    config,
  )
}
