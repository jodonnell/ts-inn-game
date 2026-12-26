import { isSleepwalking } from "./beds"
import type { Config } from "./config"
import { doorOf, isInDoorway } from "./doors"
import { isSomebodyIn } from "./intruding"
import { isUpForMouse } from "./mice"
import { isNear } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import { roomAt, type InnDoor, type World } from "./world"

/*
 * A player who was the last to go out of a guest's room, or to open its door, leaves
 * it open if it still is a little while after they have gone from it. Its guest minds
 * once they are there and awake to see it: it costs them happiness once a stay, and
 * they say so to the next player they pass, see passingBy.ts. Doors that guests open
 * don't count, nor does that of a bathroom.
 */

type Around = Pick<
  GameState,
  | "step"
  | "players"
  | "guests"
  | "maid"
  | "handyman"
  | "cleaners"
  | "chef"
  | "valuer"
  | "inspector"
  | "doors"
  | "dog"
>

/** Whether a player who was in a guest room has just gone out of it. */
const hasSomebodyLeft = (
  world: World,
  before: GameState["players"],
  { players }: Around,
  room: string,
) =>
  before.some((was) => {
    const now = players.filter(({ id }) => id === was.id)
    return (
      isSomebodyIn(world, [was], room) &&
      now.some(({ away }) => !away) &&
      !isSomebodyIn(world, now, room)
    )
  })

/**
 * Whether a player could still shut the door from outside, or somebody is in the way of
 * that: a guest going through it, or a player who dropped out there.
 */
const isSomebodyAt = (
  { rooms }: World,
  around: Around,
  door: InnDoor,
  config: Config,
) => {
  const outside = rooms[door.to.room].doors.find(({ id }) => id === door.id)!
  return (
    around.players.some(
      ({ away, place }) => !away && isNear(place, outside, config.closeReach),
    ) || isInDoorway(outside, around, config)
  )
}

/** How the door of a guest stands after a step, if a player has left it open. */
const doorLeftIn = (
  world: World,
  before: Pick<GameState, "players" | "doors">,
  /** The doors after what players did, before guests use them. */
  pressed: GameState["doors"],
  after: Around,
  guest: Guest,
  room: string,
  config: Config,
): Guest["doorLeft"] => {
  const { doorLeft } = guest
  if (!isStayingOn(guest)) return undefined
  // Whoever has the dog with them wants it open.
  if (after.dog?.owner === guest.id) return undefined
  const door = doorOf(world, room)
  if (!door) return undefined
  if (!pressed[door.id] || !after.doors[door.id]) return undefined
  if (doorLeft === "noticed") return doorLeft
  if (isSomebodyIn(world, after.players, room)) return undefined
  if (doorLeft === undefined) {
    const isLeft =
      !before.doors[door.id] ||
      hasSomebodyLeft(world, before.players, after, room)
    return isLeft ? after.step : undefined
  }
  return after.step - doorLeft < config.leftOpenSteps &&
    isSomebodyAt(world, after, door, config)
    ? after.step
    : doorLeft
}

/** Whether a guest is in their room, and has eyes for its door. */
const seesDoor = (world: World, { room, place, doing }: Guest) =>
  roomAt(world, place) === room &&
  doing !== "sleeping" &&
  !isSleepwalking(doing) &&
  !isUpForMouse(doing)

/** The guest once their door isn't left open, or the same one if it wasn't. */
const withoutDoorLeft = (guest: Guest): Guest => {
  if (guest.doorLeft === undefined) return guest
  const { room, doorLeft: _, ...others } = guest
  void _
  return { ...others, room }
}

/** The guests at the end of a step, some of whom find their door left open. */
export const stepLeftOpen = (
  world: World,
  before: Pick<GameState, "players" | "doors">,
  pressed: GameState["doors"],
  after: Around,
  config: Config,
): GameState["guests"] =>
  shared(
    after.guests,
    after.guests.map((guest): Guest => {
      const { room, doorLeft: was } = guest
      if (room === null) return guest
      const doorLeft = doorLeftIn(
        ...([world, before, pressed, after] as const),
        ...([guest, room, config] as const),
      )
      if (doorLeft === undefined) return withoutDoorLeft(guest)
      const isNoticed =
        doorLeft !== "noticed" &&
        after.step - doorLeft >= config.leftOpenSteps &&
        seesDoor(world, guest)
      if (isNoticed)
        return {
          ...{ ...guest, doorLeft: "noticed" },
          ...{ doorLeftOpen: true, tellsOfDoor: true },
        }
      return doorLeft === was ? guest : { ...guest, doorLeft }
    }),
  )
