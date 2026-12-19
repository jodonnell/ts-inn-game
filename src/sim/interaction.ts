import type { Config } from "./config"
import { jobsIn, type Job } from "./jobs"
import { keyTapAt, type KeyTap } from "./keys"
import { nearest, nearestInReach } from "./reach"
import type { GameState, Player } from "./state"
import { isBehindCounter, talkTapsFrom, type TalkTap } from "./talking"
import type { Door, World } from "./world"

/** What a tap would act on. */
export type TapTarget =
  KeyTap | TalkTap | Readonly<{ kind: "door"; door: Door }>

/**
 * What interact would do for one player. A tap and a hold are answered apart,
 * so something to clean never hides something to tap.
 */
export type Interactions = Readonly<{
  tap: TapTarget | null
  /** The job that holding would work on. */
  hold: Job | null
}>

/** The hooks in a player's room where their tap would do something, and what. */
const hooksFor = (world: World, state: GameState, { id, place }: Player) =>
  Object.entries(world.guestRooms).flatMap(([room, { keySlot }]) => {
    const tap =
      keySlot.map === place.map ? keyTapAt(state.keys, room, id) : null
    return tap ? [{ ...keySlot, tap }] : []
  })

/**
 * The rack goes ahead of guests, and doors come last. Behind a counter a tap is
 * only for guests, whether or not there is one to talk to. So a press that comes
 * too late never does something else there.
 */
const tapTarget = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): TapTarget | null => {
  const { place } = player
  const isServing = isBehindCounter(world, place)
  const hooks = isServing ? [] : hooksFor(world, state, player)
  const hook = nearestInReach(place, hooks, config)
  if (hook) return hook.tap
  const guest = nearest(place, talkTapsFrom(world, state, place, config))
  if (guest) return guest.tap
  if (isServing) return null
  const door = nearestInReach(place, world.maps[place.map].doors, config)
  if (door) return { kind: "door", door }
  return null
}

/**
 * The one answer to what interact does for a player, from where they stand.
 * The rules act on it and the hint tells it, so they agree for the same
 * state and place. A press is answered after that step's walk, which can give
 * a different answer from the hint the player last got. While they talk,
 * interact only goes on with the conversation: see talking.ts. During the
 * opening scene it only asks to skip that: see scene.ts.
 */
export const interactionsOf = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): Interactions =>
  player.talk || state.playFrom === null
    ? { tap: null, hold: null }
    : {
        tap: tapTarget(world, state, player, config),
        hold:
          nearestInReach(
            player.place,
            jobsIn(world, state, player.place.map, config),
            config,
          ) ?? null,
      }
