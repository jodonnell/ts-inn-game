import { saidAside } from "./aside"
import type { Config } from "./config"
import { isInReach } from "./reach"
import type { GameState, Player } from "./state"
import { isOverlapping, type Place, type World } from "./world"

/*
 * The other door of the cellar, behind the junk. It leads nowhere yet, so it is no door to
 * the rest of the rules: nobody goes through it or looks for a way there. All that it does
 * is to be stuck.
 */

/** What a tap at it does: whoever tries it says that it is stuck. */
export type StuckDoorTap = Readonly<{ kind: "tryStuckDoor" }>

type WithJunk = Pick<GameState, "junk">

const doorOfCellar = ({ cellar, rooms }: World) =>
  cellar === undefined ? undefined : rooms[cellar].stuckDoor

/** Whether no junk stands right before it any more. */
const isDugOut = (world: World, { junk }: WithJunk): boolean => {
  const door = doorOfCellar(world)
  const all = world.cellar === undefined ? [] : world.rooms[world.cellar].junk
  return (
    door !== undefined &&
    !all?.some(
      ({ id, ...area }) => junk[id] !== "gone" && isOverlapping(area, door),
    )
  )
}

/** Whether it has come into view: with half of the junk gone, or all that stood before it. */
export const isStuckDoorSeen = (world: World, state: WithJunk): boolean => {
  const { cellar } = world
  if (cellar === undefined || !doorOfCellar(world)) return false
  const { junk = [] } = world.rooms[cellar]
  const gone = junk.filter(({ id }) => state.junk[id] === "gone")
  return 2 * gone.length >= junk.length || isDugOut(world, state)
}

/** The door, for who can try it from here. */
export const stuckDoorIn = (
  world: World,
  state: WithJunk,
  from: Place,
  config: Config,
) => {
  const door = doorOfCellar(world)
  return door && isInReach(from, door, config) && isDugOut(world, state)
    ? [{ ...door, tap: { kind: "tryStuckDoor" } as const }]
    : []
}

/** A player who tries it, from the step after this one on. They go on with what they say. */
export const saysItIsStuck = (player: Player, step: number): Player =>
  player.said ? player : saidAside(player, "doorIsStuck", step + 1)
