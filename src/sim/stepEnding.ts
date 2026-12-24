import { goAway, comeBack } from "./away"
import { goToBed } from "./bedtime"
import { hallwayDoorOf, hallwayFlungAt } from "./children"
import { playStepAt } from "./clock"
import type { Config } from "./config"
import {
  endingAt,
  endingOverAt,
  endingStartOf,
  isFrom,
  isLookingOn,
} from "./ending"
import { isInDoorway } from "./doors"
import { inputOf, type Inputs } from "./input"
import { shared } from "./shared"
import type { GameState, Player } from "./state"
import { withoutTalk } from "./talking"
import { frontDoorOf, visitorAt } from "./visitor"
import { roomAt, type InnDoor, type World } from "./world"

/*
 * What the ending of the first day does to the inn: see ending.ts. Everybody is there
 * to see it, the front door opens and shuts for who comes in, and all players are in
 * bed after it.
 */

const isInLobby = (world: World, { place }: Player) =>
  roomAt(world, place) === roomAt(world, world.desk)

/** The players with everybody who is elsewhere behind the desk, side by side. */
const gathered = (world: World, players: readonly Player[]): Player[] => {
  const { behind } = world.counter ?? {}
  return players.map((player, i) =>
    !behind || isInLobby(world, player)
      ? player
      : {
          ...withoutTalk(player),
          place: {
            x:
              behind.x +
              Math.round((behind.width * (i + 1)) / (players.length + 1)),
            y: behind.y + behind.height / 2,
          },
        },
  )
}

/** Someone who has let go of what they were doing. */
const lookingOn = (player: Player): Player => {
  if (!player.talk && player.workIn === undefined) return player
  const { workIn: _, ...idle } = withoutTalk(player)
  void _
  return idle
}

/** Whether the front door is open for who comes and goes, at so many steps from a state. */
const isHeldOpen = (
  world: World,
  state: GameState,
  config: Config,
  later = 0,
) => {
  const then = { ...state, step: state.step + later }
  return (
    (visitorAt(world, then, config)?.isAtDoor ?? false) ||
    isFrom(endingAt(then, 0, config), "children")
  )
}

/**
 * Whether guests are held up in this state: they stare at the children, and go on with
 * their evening after it.
 */
export const isHeldUp = (state: GameState, config: Config) =>
  endingAt(state, 0, config)?.part === "children"

/**
 * A step in which the whole inn is held up, and only time goes on. Players can't do
 * anything then but drop out and come back.
 */
export const stepHeldUp = (state: GameState, inputs: Inputs): GameState => {
  const players = state.players.map((player) => {
    const { away } = inputOf(inputs, player.id)
    return away ? goAway(player, away) : comeBack(player)
  })
  return {
    ...{ ...state, step: state.step + 1 },
    players: shared(state.players, players),
  }
}

/** Whether children are at the door to the hallway, which stays open while they run. */
const isFlung = (world: World, state: GameState, config: Config, later = 0) => {
  const now = endingAt({ ...state, step: state.step + later }, 0, config)
  return (
    now?.part === "children" && now.seconds >= hallwayFlungAt(world, config)
  )
}

/** The doors after the one to the hallway has flown open, or shut after them. */
const flung = (
  world: World,
  state: GameState,
  doors: GameState["doors"],
  config: Config,
): GameState["doors"] => {
  const door: InnDoor | undefined = hallwayDoorOf(world)
  const isOpen = isFlung(world, state, config)
  if (!door || isOpen === isFlung(world, state, config, -1)) return doors
  // Nobody is shut in it.
  if (!isOpen && isInDoorway(door, state, config)) return doors
  return { ...doors, [door.id]: isOpen }
}

/** The state after a step of play, with what the ending does in it. */
export const stepEnding = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const now = playStepAt(state)
  if (state.playFrom === null || now > endingOverAt(config)) return state
  if (now < endingStartOf("headlights", config)) return state
  // Whoever is in bed by now had a day without it.
  if (state.players.some(({ inBed }) => inBed !== undefined)) return state

  const isOpen = isHeldOpen(world, state, config)
  const door = frontDoorOf(world)?.id
  const doors = flung(
    ...([world, state] as const),
    door !== undefined && isOpen !== isHeldOpen(world, state, config, -1)
      ? { ...state.doors, [door]: isOpen }
      : state.doors,
    config,
  )
  if (now === endingOverAt(config)) {
    const players = state.players.map((player, i) => ({
      ...goToBed(state, lookingOn(player), config),
      place: world.playerStarts[i % world.playerStarts.length],
    }))
    return { ...state, doors, players }
  }
  const looksOn = isLookingOn(state, config)
  const isGathering = looksOn || now === endingStartOf("headlights", config)
  if (!isGathering) return { ...state, doors }
  const players = gathered(world, state.players)
  return {
    ...{ ...state, doors },
    players: shared(state.players, looksOn ? players.map(lookingOn) : players),
  }
}
