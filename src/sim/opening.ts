import { HOPEFUL } from "./arrivals"
import { BED_SIDES, spotInBed } from "./beds"
import { MINUTES_PER_DAY } from "./clock"
import { CONFIG, type Config, type TimeRange } from "./config"
import { FIRST_GUEST } from "./firstGuest"
import { ratesIn, traitsFor } from "./meters"
import { soaked, trackMud } from "./mud"
import { settleCravings } from "./coffee"
import { settleRestless } from "./restless"
import { isHereToParty, purposesFor, settleWork } from "./purposes"
import { numberIn } from "@/src/shared/sim/random"
import type { GameState, Guest } from "./state"
import { roomAt, type Place, type World } from "./world"
import { insideFrontDoor, turnAtDesk } from "./ways"
import { walkTowards } from "./strolling"

/** A guest before it is drawn what they are like in secret. */
type Someone = Omit<Guest, "trait" | "purpose" | "tired" | "alarm" | "restless">

/** Those who have slept in their rooms all night, and still do. */
const sleepersIn = ({
  rooms,
  guestRooms,
}: World): readonly Omit<Someone, "look">[] =>
  Object.entries(guestRooms).flatMap(([room, { sleepers = [] }]) => {
    if (sleepers.length === 0) return []
    const bed = rooms[room].fixtures.find(({ type }) => type === "bed")
    if (!bed) return []
    return sleepers
      .slice(0, BED_SIDES)
      .map(({ personality, cameOn, checksOut }, side) => ({
        id: `sleeper-${room}-${side + 1}`,
        personality,
        cameOn,
        checksOut,
        place: spotInBed(bed, side),
        plan: "stay" as const,
        doing: "sleeping" as const,
        abed: true as const,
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
 * The way in from right inside the front door to the desk: into the room, and
 * then along the desk, which straight on would lead through. There is none if no
 * door leads from the desk's room to the street.
 */
const wayIn = (world: World): readonly Place[] => {
  const [inside, turn] = [insideFrontDoor(world), turnAtDesk(world)]
  return inside && turn ? [inside, turn, world.desk] : []
}

/** One walk-in, on their way to the desk from here. */
const walkInAt = (place: Place): Someone => ({
  id: FIRST_GUEST,
  look: 0,
  personality: "ordinary",
  // They stay for the night to come: until the next day.
  cameOn: 0,
  checksOut: 1,
  place,
  plan: "walk",
  ...HOPEFUL,
})

/**
 * The walk-in at the desk, and the mud from their way there. They walked it
 * before the game's first step, so those steps count down from below zero, and
 * no later mud has the id of any of it.
 */
const walkedIn = (
  world: World,
  walkIn: Guest,
  config: Config,
): Readonly<{ guest: Guest; mud: GameState["mud"] }> => {
  let now = { guest: walkIn, mud: [] as GameState["mud"] }
  let step = -1
  for (const stop of wayIn(world).slice(1)) {
    while (now.guest.place.x !== stop.x || now.guest.place.y !== stop.y) {
      const { guest, mud } = now
      const walked = walkTowards(guest.place, stop, config)
      const moved = { guest: { ...guest, place: walked.end }, mud }
      now = trackMud(world, guest, walked, moved, step, config)
      step -= 1
    }
  }
  return { ...now, guest: { ...now.guest, plan: "wait" } }
}

/**
 * The guests who are there when a game starts, the walk-in and whoever is
 * asleep, the mud on the floor, and the random numbers after those drawn for
 * what each is like, how tired they are, and the mud. The walk-in hasn't slept
 * all night, and couldn't be more tired.
 */
export const openingOf = (
  world: World,
  seeded: number,
  config = CONFIG,
): Pick<GameState, "guests" | "mud" | "random"> => {
  const { tiredness, wakeToCheckOut, startMinute } = config
  const [start = world.desk] = wayIn(world)
  const all = [
    walkInAt(start),
    // Each looks unlike the next: see people.ts in src/render.
    ...sleepersIn(world).map((each, index) => ({
      ...{ ...each, look: 1 + (index % (config.arrivals.looks - 1)) },
    })),
  ]
  const { traits, random: afterTraits } = traitsFor(all.length, seeded, config)
  // Those who slept there come first, so that each of them is here for something else.
  const [ofWalkIn, ...ofSleepers] = traits
  const { purposes, random: afterPurposes } = purposesFor(
    [...ofSleepers, ofWalkIn],
    afterTraits,
    config,
  )
  let random = afterPurposes
  const draw = (range: TimeRange) => {
    const drawn = numberIn(range, random)
    random = drawn.random
    return drawn.value
  }
  const [dry, ...sleepers] = all.map((guest, index): Guest => {
    const trait = traits[index]
    const purpose = purposes.at(index - 1)!
    const isFalling = guest.abed === true
    const { rates, random: next } = ratesIn(config.traits[trait], random)
    random = next
    // Who is here to party did so last night, unless they have only just come.
    const hungover = isFalling && isHereToParty({ purpose })
    const { atStart } = hungover ? config.hangover : config.traits[trait]
    const level = isFalling ? draw(atStart) : tiredness.full
    const alarm = guest.checksOut * MINUTES_PER_DAY + draw(wakeToCheckOut)
    const tired = { level, at: startMinute, isFalling, ...rates }
    // At a rate of their own, which is drawn last
    const restless = { level: 0, at: startMinute, rises: 0 }
    return {
      ...{ ...guest, trait, purpose, tired, alarm, restless },
      ...(hungover && { hungover }),
    }
  })
  const rained = soaked({ innOwns: [] }, config, random)
  const { guest, mud } = walkedIn(world, { ...dry, ...rained.soaked }, config)
  const settled = settleWork([guest, ...sleepers], rained.random, config)
  const thirsty = settleCravings(settled.guests, settled.random, config)
  return { ...settleRestless(thirsty.guests, thirsty.random, config), mud }
}

/**
 * Whether the bell of the opening scene is heard in a room: in the lobby, where the desk is, and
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
