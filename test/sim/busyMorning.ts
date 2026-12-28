import { newGuestId } from "@/src/sim/arrivals"
import { settleCravings } from "@/src/sim/coffee"
import { CONFIG } from "@/src/sim/config"
import { ratesIn, traitsFor } from "@/src/sim/meters"
import { soaked, trackMud } from "@/src/sim/mud"
import { purposesFor, settleWork } from "@/src/sim/purposes"
import { settleRestless } from "@/src/sim/restless"
import { withSleepers } from "@/src/sim/sleepers"
import { createGame, type GameOptions } from "@/src/sim/createGame"
import type { GameState, Guest } from "@/src/sim/state"
import { walkTowards } from "@/src/sim/strolling"
import { strewSome } from "@/src/sim/strewing"
import { insideFrontDoor, turnAtDesk } from "@/src/sim/ways"
import type { World } from "@/src/sim/world"

/*
 * A game to test in, with all kinds of things to do from its first step on, which no new game
 * of players has: see newInn.test.ts for that.
 */

/** Who has just walked in out of the rain, wet, and waits at the desk for a room */
export const WALK_IN = newGuestId(1)

/** The room that nobody has got to clean yet, if the plan of the inn has none */
const UNMADE = "room-5"

const walkedIn = (
  world: World,
  state: GameState,
): Pick<GameState, "guests" | "mud" | "random"> => {
  const { startMinute: at, tiredness, wakeToCheckOut } = CONFIG
  const { traits, random: afterTrait } = traitsFor(1, state.random, CONFIG)
  const [trait] = traits
  const { purposes, random: afterPurpose } = purposesFor(
    ...([traits, afterTrait, CONFIG] as const),
  )
  const { rates, random } = ratesIn(CONFIG.traits[trait], afterPurpose)
  const rained = soaked({ innOwns: [] }, CONFIG, random)
  const way = [insideFrontDoor(world), turnAtDesk(world), world.desk]
  const [start = world.desk, ...stops] = way.flatMap((each) => each ?? [])
  const walkIn: Guest = {
    ...{
      id: WALK_IN,
      look: CONFIG.arrivals.looks,
      plan: "walk",
      place: start,
      room: null,
    },
    ...{ personality: "ordinary", trait, purpose: purposes[0] },
    ...{ cameOn: 0, checksOut: 1 },
    ...{ moved: false, wrong: null, looked: 0, waited: null, unanswered: 0 },
    alarm: 24 * 60 + wakeToCheckOut.from,
    tired: { level: tiredness.full, at, isFalling: false, ...rates },
    restless: { level: 0, at, rises: 0 },
    ...rained.soaked,
  }
  let now = { guest: walkIn, mud: [] as GameState["mud"] }
  // Before the first step of the game
  let step = -1
  for (const stop of stops)
    while (now.guest.place.x !== stop.x || now.guest.place.y !== stop.y) {
      const { guest, mud } = now
      const walked = walkTowards(guest.place, stop, CONFIG)
      const moved = { guest: { ...guest, place: walked.end }, mud }
      now = trackMud(world, guest, walked, moved, step, CONFIG)
      step -= 1
    }
  const there: Guest = { ...now.guest, plan: "wait" }
  const settled = settleWork([there], rained.random, CONFIG)
  const thirsty = settleCravings(settled.guests, settled.random, CONFIG)
  const calm = settleRestless(thirsty.guests, thirsty.random, CONFIG)
  return { ...calm, mud: now.mud }
}

/** With a room as a guest left it, if all rooms are ready */
const withUnmade = (world: World, state: GameState): GameState => {
  const beds = Object.keys(world.guestRooms).flatMap((room) =>
    world.rooms[room].fixtures.filter(({ type }) => type === "bed"),
  )
  const room = world.rooms[UNMADE]
  if (!room?.bin || beds.some(({ id }) => !state.fixtures[id].done))
    return state
  const [bed] = room.fixtures
  const lying = room.litter
    .filter(({ kind }) => kind === "towels" || kind === "pillow")
    .map(({ id, x, y }) => [id, { kind: "floor", x, y }] as const)
  const left: GameState = {
    ...state,
    fixtures: { ...state.fixtures, [bed.id]: { done: false, work: 0 } },
    bins: { ...state.bins, [UNMADE]: 1 },
    litter: { ...state.litter, ...Object.fromEntries(lying) },
  }
  const { litter } = strewSome(world, left, UNMADE, 2, CONFIG)
  return { ...left, litter }
}

/**
 * An early morning with one guest at the desk and their mud on the floor, those asleep in
 * their rooms whom the plan of the inn names, and a room to be made up. No room is boarded up any more.
 */
export const busyMorning = (world: World, options: GameOptions): GameState => {
  const game = { ...createGame(world, options), closedRooms: [] }
  const { guests, ...walked } = walkedIn(world, game)
  const slept = withSleepers(world, { ...game, ...walked }, CONFIG)
  // Nobody else comes on the first day, or phones, unless a test has them do so
  const nobodyComes = {
    arrivals: { day: 0, came: 1, due: [] },
    phone: { ...slept.phone, day: 0 },
    bookings: { ...slept.bookings, day: 0 },
  }
  return withUnmade(world, {
    ...slept,
    ...nobodyComes,
    guests: [...guests, ...slept.guests],
  })
}
