import { goAway, comeBack } from "./away"
import { goToBed } from "./bedtime"
import { hallwayDoorOf, hallwayFlungAt } from "./children"
import type { Config } from "./config"
import {
  endingAt,
  isBellTaken,
  isEndingOver,
  isFrom,
  isLookingOn,
} from "./ending"
import { isInDoorway } from "./doors"
import { inputOf, type Inputs } from "@/src/shared/sim/input"
import { shared } from "./shared"
import type { GameState, Guest, Player } from "./state"
import { withoutTalk } from "./talking"
import { helpedThemselves } from "./visit"
import { frontDoorOf, visitorAt } from "./visitor"
import { roomAt, type InnDoor, type World } from "./world"
import { hushed } from "./speech"
import { isAtFrontDesk } from "./standing"

/*
 * What the ending of the first day does to the inn: see ending.ts. The front door opens
 * and shuts for who comes in, everybody is there to see the children, and all players
 * are in bed after it.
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

/** The guest with what they wait for a step later, as nobody could see to it in this one. */
const putOff = (guest: Guest): Guest => {
  const { wants, tipsy } = guest
  if (!wants && tipsy?.hushed === undefined) return guest
  return {
    ...guest,
    ...(wants && { wants: { ...wants, since: wants.since + 1 } }),
    ...(tipsy?.hushed !== undefined && {
      tipsy: { ...tipsy, hushed: tipsy.hushed + 1 },
    }),
  }
}

/**
 * A step in which the whole inn is held up, and only time goes on. Players can't do
 * anything then but drop out and come back. Whatever would be over after so many steps
 * takes one more, or the state would be one that can't be: see check.ts.
 */
export const heldUp = (
  state: GameState,
  inputs: Inputs,
  config: Config,
): GameState => {
  const { step, phone, guests } = state
  const { rings } = phone
  const players = state.players.map((player) => {
    const { away } = inputOf(inputs, player.id)
    return away ? goAway(player, away) : hushed(comeBack(player), step, config)
  })
  return {
    ...{ ...state, step: step + 1 },
    ...(rings && {
      phone: { ...phone, rings: { ...rings, since: rings.since + 1 } },
    }),
    guests: shared(guests, guests.map(putOff)),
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

/**
 * Those who wait at the desk move up along it for who has reserved a room: whoever stands
 * at the bell, or where another stands already, goes on to the next spot of the row.
 */
const movedUp = (
  { desk }: World,
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { guests } = state
  if (!isBellTaken(state, config)) return guests
  const { guestSize, guestSpeed } = config
  const isInRow = ({ plan, place, bitten }: Guest) =>
    isAtFrontDesk({ plan }) && !bitten && place.y === desk.y
  return shared(
    guests,
    guests.map((guest, i) => {
      const { place } = guest
      const spots = (place.x - desk.x) / guestSize
      if (!isInRow(guest) || spots < 0) return guest
      const isShared = guests
        .slice(0, i)
        .some((each) => isInRow(each) && each.place.x === place.x)
      if (spots >= 1 && Number.isInteger(spots) && !isShared) return guest
      const next = desk.x + (Math.floor(spots) + 1) * guestSize
      const x = Math.min(next, place.x + guestSpeed)
      return { ...guest, place: { ...place, x } }
    }),
  )
}

/** The state after a step of play, with what the ending does in it. */
export const stepEnding = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  // Whoever is in bed by now had a day without it.
  if (before.players.some(({ inBed }) => inBed !== undefined)) return before
  const state = helpedThemselves(before, config)
  const last = { ...state, step: state.step - 1 }
  const isOver =
    isEndingOver(state, config) && endingAt(last, 0, config) !== null
  if (!isOver && endingAt(state, 0, config) === null) return state

  const isOpen = isHeldOpen(world, state, config)
  const door = frontDoorOf(world)?.id
  const doors = flung(
    ...([world, state] as const),
    door !== undefined && isOpen !== isHeldOpen(world, state, config, -1)
      ? { ...state.doors, [door]: isOpen }
      : state.doors,
    config,
  )
  if (isOver) {
    const players = state.players.map((player, i) => ({
      ...goToBed(state, lookingOn(player), config),
      place: world.playerStarts[i % world.playerStarts.length],
    }))
    return { ...state, doors, players }
  }
  if (!isLookingOn(state, config))
    return { ...state, doors, guests: movedUp(world, state, config) }
  const players = gathered(world, state.players).map(lookingOn)
  return { ...{ ...state, doors }, players: shared(state.players, players) }
}
