import type { Config } from "./config"
import type { GameState, Guest, Mud } from "./state"
import { isTalkedTo } from "./talking"
import type { Place, World } from "./world"

/** What guests see and change as they go about their plans. */
type Around = Pick<
  GameState,
  "step" | "players" | "fixtures" | "guests" | "mud"
>

/** A step of walking in one room: where it ended, and how far that was. */
type Walked = Readonly<{ end: Place; distance: number }>

/** Walks a step straight to another place in the same room. */
const walkTowards = (
  from: Place,
  to: Place,
  { guestSpeed }: Config,
): Walked => {
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  // Unlike Math.hypot, Math.sqrt gives the same result in every browser.
  const left = Math.sqrt(dx * dx + dy * dy)
  if (left <= guestSpeed) return { end: to, distance: Math.round(left) }
  const end = {
    ...from,
    x: from.x + Math.round((dx / left) * guestSpeed),
    y: from.y + Math.round((dy / left) * guestSpeed),
  }
  return { end, distance: guestSpeed }
}

/**
 * Walks a step of the way to anywhere in the inn, and says which place that
 * leads to. Nothing is in the way. Going to another room leads out of the guest
 * room they are in, if any, and then in at the door of the one they are going to.
 */
const walkToGoal = (
  world: World,
  from: Place,
  goal: Place,
  config: Config,
): Walked & Readonly<{ place: Place }> => {
  if (from.map === goal.map) {
    const walked = walkTowards(from, goal, config)
    return { ...walked, place: walked.end }
  }
  const isLeaving = isGuestRoom(world, from.map)
  const room = world.guestRooms[isLeaving ? from.map : goal.map]
  const [door, beyond] = isLeaving
    ? [room.interiorEntrance, room.hallwayEntrance]
    : [room.hallwayEntrance, room.interiorEntrance]
  const walked = walkTowards(from, door, config)
  return { ...walked, place: walked.end === door ? beyond : walked.end }
}

const isGuestRoom = ({ guestRooms }: World, map: string) =>
  Object.hasOwn(guestRooms, map)

/** Whether a room has a leak that isn't contained. */
const isLeaking = (world: World, { fixtures }: Around, room: string) =>
  world.maps[room].fixtures.some(
    ({ id, type }) => type === "leak" && !fixtures[id].done,
  )

/** Whether they walk in this step. Someone talking to them keeps them still. */
const isWalking = ({ id, plan }: Guest, { players }: Around) =>
  (plan === "walk" || plan === "return") && !isTalkedTo(players, id)

/** The first spot where nobody stands, in a row from the desk to its left. */
const spotAtDesk = (
  { desk }: World,
  around: Around,
  { guestSize }: Config,
): Place => {
  const spots = around.guests.map((_, index) => ({
    ...desk,
    x: desk.x - index * guestSize,
  }))
  const isFree = (spot: Place) =>
    !around.guests.some(
      (guest) =>
        !isWalking(guest, around) &&
        guest.place.map === spot.map &&
        guest.place.x === spot.x &&
        guest.place.y === spot.y,
    )
  return spots.find(isFree) ?? desk
}

/** The guest after a step of inspecting their room. */
const inspect = (guest: Guest, leaking: boolean, config: Config): Guest => {
  if (!leaking) return { ...guest, plan: "stay", looked: 0 }
  const looked = guest.looked + 1
  return looked < config.inspectSteps
    ? { ...guest, looked }
    : { ...guest, plan: "return", looked: 0 }
}

/**
 * The patch a wet guest leaves in a step, if they have walked far enough since
 * their last. It lies around where their feet were at that distance.
 */
const mudFrom = (
  { id, place, sinceMud }: Guest,
  { end, distance }: Walked,
  step: number,
  { mudEvery, mudPatch }: Config,
): Mud | null => {
  if (sinceMud + distance < mudEvery) return null
  const part = (mudEvery - sinceMud) / distance
  return {
    // A guest leaves at most one in a step.
    id: `mud-${step}-${id}`,
    ...{ map: place.map, width: mudPatch.width, height: mudPatch.height },
    x: place.x + Math.round((end.x - place.x) * part) + mudPatch.x,
    y: place.y + Math.round((end.y - place.y) * part) + mudPatch.y,
    work: 0,
  }
}

/** The state after one guest has gone a step on with their plan. */
const stepGuest = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Around => {
  const { plan, room } = guest
  const changeTo = (changed: Guest): Around => ({
    ...state,
    guests: state.guests.map((each) => (each === guest ? changed : each)),
  })
  if (room === null) return state
  if (plan === "inspect") {
    return changeTo(inspect(guest, isLeaking(world, state, room), config))
  }
  if (!isWalking(guest, state)) return state

  const goal =
    plan === "walk"
      ? world.guestRooms[room].guestDestination
      : spotAtDesk(world, state, config)
  const walked = walkToGoal(world, guest.place, goal, config)
  const { place } = walked
  const arrived = plan === "walk" ? "inspect" : "complain"
  const moved: Guest = {
    ...guest,
    place,
    plan: place === goal ? arrived : plan,
  }
  if (!guest.wet || isGuestRoom(world, guest.place.map)) return changeTo(moved)
  const patch = mudFrom(guest, walked, state.step, config)
  const sinceMud =
    guest.sinceMud + walked.distance - (patch ? config.mudEvery : 0)
  return {
    ...changeTo({ ...moved, sinceMud }),
    mud: patch ? [...state.mud, patch] : state.mud,
  }
}

/**
 * The guests and the mud after a step, given what is around them by its end.
 * Someone talking to a guest keeps them from walking, but not from looking
 * around. They go one at a time, so two can't take the same spot at the desk.
 */
export const stepGuests = (
  world: World,
  around: Around,
  config: Config,
): Pick<GameState, "guests" | "mud"> => {
  const { guests, mud } = around.guests.reduce(
    (state, guest) => stepGuest(world, state, guest, config),
    around,
  )
  return { guests, mud }
}
