import { BED_SIDES, spotInBed } from "./beds"
import { CONFIG, type Config } from "./config"
import { trackMud, walkTowards } from "./guests"
import { firstNight } from "./nights"
import type { GameState, Guest } from "./state"
import {
  findRoom,
  middleOf,
  placeOf,
  roomAt,
  type Place,
  type World,
} from "./world"

/** A guest before it is drawn until when they sleep. */
type Someone = Omit<Guest, "night">

/** Those who have slept in their rooms all night, and still do. */
const sleepersIn = ({ rooms, guestRooms }: World): readonly Someone[] =>
  Object.entries(guestRooms).flatMap(([room, { sleepers = [] }]) => {
    if (sleepers.length === 0) return []
    const bed = rooms[room].fixtures.find(({ type }) => type === "bed")
    if (!bed) return []
    return sleepers
      .slice(0, BED_SIDES)
      .map(({ personality, checksOut }, side) => ({
        id: `sleeper-${room}-${side + 1}`,
        personality,
        checksOut,
        place: spotInBed(bed, side),
        plan: "stay" as const,
        doing: "sleeping" as const,
        wasHere: true as const,
        room,
        asked: false,
        moved: false,
        wrong: null,
        looked: 0,
        wet: false,
        sinceMud: 0,
        waited: 0,
        unanswered: 0,
      }))
  })

/**
 * The way in from the front door to the desk, from the middle of its doorway:
 * into the room, and then along the desk, which straight on would lead through.
 * There is none if no door leads from the desk's room to the street.
 */
const wayIn = (world: World): readonly Place[] => {
  const { rooms, desk, wayOut } = world
  const street = wayOut && findRoom(world, wayOut)
  if (street === undefined) return []
  const lobby = roomAt(world, desk)
  const door = rooms[lobby].doors.find(({ to }) => to.room === street)
  const back = rooms[street].doors.find(({ to }) => to.room === lobby)
  if (!door?.doorway || !back) return []
  const inside = placeOf(rooms, back.to)
  return [middleOf(door.doorway), inside, { x: inside.x, y: desk.y }, desk]
}

/** One walk-in, wet from the storm, as they come to the desk. */
const walkInAt = (place: Place): Someone => ({
  id: "soaked-guest",
  personality: "ordinary",
  // They stay for the night to come: until the next day.
  checksOut: 1,
  place,
  plan: "wait",
  room: null,
  asked: false,
  moved: false,
  wrong: null,
  looked: 0,
  wet: true,
  sinceMud: 0,
  waited: null,
  unanswered: 0,
})

/**
 * The walk-in at the desk, and the mud from their way there. They walked it
 * before the game's first step, so those steps count down from below zero, and
 * no later mud has the id of any of it.
 */
const walkedIn = (
  world: World,
  config: Config,
): Readonly<{ guest: Someone; mud: GameState["mud"] }> => {
  const [start = world.desk, ...stops] = wayIn(world)
  let guest = walkInAt(start)
  let mud: GameState["mud"] = []
  let step = -1
  for (const stop of stops) {
    while (guest.place.x !== stop.x || guest.place.y !== stop.y) {
      const walked = walkTowards(guest.place, stop, config)
      const tracked = trackMud(guest, walked, mud, step, config)
      guest = { ...guest, place: walked.end, sinceMud: tracked.sinceMud }
      mud = tracked.mud
      step -= 1
    }
  }
  return { guest, mud }
}

/**
 * The guests who are there when a game starts, the walk-in and whoever is
 * asleep, the mud on the floor, and the random numbers after those drawn for
 * when each wakes.
 */
export const openingOf = (
  world: World,
  seeded: number,
  config = CONFIG,
): Pick<GameState, "guests" | "mud" | "random"> => {
  const { guest: walkIn, mud } = walkedIn(world, config)
  const { wake, wakeLate } = config.sleep
  let random = seeded
  const guests = [walkIn, ...sleepersIn(world)].map((guest): Guest => {
    const drawn = firstNight(guest === walkIn ? wakeLate : wake, random)
    random = drawn.random
    return { ...guest, night: drawn.night }
  })
  return { guests, mud, random }
}

/**
 * Whether the bell is heard in a room: in the lobby, where the desk is, and
 * through its doors, in the manager's room and the hallway. Guest rooms are too
 * far off.
 */
export const hearsBell = (world: World, room: string): boolean => {
  const { rooms, desk, guestRooms } = world
  const lobby = roomAt(world, desk)
  return (
    room === lobby ||
    (!Object.hasOwn(guestRooms, room) &&
      rooms[room].doors.some(({ to }) => to.room === lobby))
  )
}
