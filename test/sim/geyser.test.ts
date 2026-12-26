import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { floodIn } from "@/src/sim/flood"
import { isErupting, isGeyserPuddle } from "@/src/sim/erupting"
import { startGeyser } from "@/src/sim/geyser"
import type { PlayerInput } from "@/src/shared/sim/input"
import { disturbGuests, startleGuests } from "@/src/sim/intruding"
import { interactionsOf } from "@/src/sim/interaction"
import { toiletIdOf, toiletOf } from "@/src/sim/jobs"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { withAsked } from "@/src/sim/troubles"
import { isStuck } from "@/src/sim/walking"
import { distance, middleOf, roomAt, type Place } from "@/src/sim/world"
import { ALL_REPAIRED, at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { HOLD, PRESS } from "./states"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"

/*
 * A toilet erupts on a later day, and unless it is plunged in time the next one goes too.
 */

const { geyser: rules } = CONFIG
const HALLWAY = roomAt(
  world,
  Object.values(world.guestRooms)[0].hallwayEntrance,
)
const ROOMS = Object.keys(world.guestRooms)
const NOON = 2 * DAY + 12 * HOUR

/** Somewhere to stand beside the toilet of a room. */
const byToilet = (room: string): Place => {
  const inside = world.rooms[world.guestRooms[room].bathroom!]
  const toilet = middleOf(toiletOf(world, room)!)
  const [floor] = inside.floors
  const spots = Array.from({ length: 40 }, (_, down) =>
    Array.from({ length: 40 }, (_, along) => ({
      x: floor.x + Math.round((along * floor.width) / 40),
      y: floor.y + Math.round((down * floor.height) / 40),
    })),
  ).flat()
  return spots
    .filter((place) => !isStuck(place, inside, CONFIG))
    .toSorted(
      (one, other) => distance(one, toilet) - distance(other, toilet),
    )[0]
}

/** Noon on a later day, everybody up and reading in their room. */
const quiet = (...places: readonly Place[]): GameState => {
  const night = fridayNight(world, {
    players: places.length > 0 ? places.map((_, i) => `p${i}`) : ["p0"],
  })
  const noon = at(night, NOON)
  return {
    ...{ ...noon, ...ALL_REPAIRED },
    troubles: { ...noon.troubles, day: 2 },
    phone: { ...noon.phone, calls: [], day: 2 },
    maid: { ...noon.maid, day: 2 },
    players: noon.players.map((player, i) => ({
      ...player,
      place: places[i] ?? player.place,
    })),
    // They want nothing that would have them leave their room.
    guests: noon.guests.map(({ craving: _, ...guest }) => {
      void _
      return {
        ...{ ...onlyResting(outOfBed(guest)), ...awakeSince(NOON) },
        restless: { ...atEase.restless!, at: NOON },
        ...{ checksOut: 9, decided: 2, plan: "stay" },
        ...{ doing: "reading", busyUntil: 1e6 },
        place: world.guestRooms[guest.room!].guestDestination,
      }
    }),
  }
}
const begun = (...places: readonly Place[]) =>
  startGeyser(world, quiet(...places), CONFIG)
const play = (start: GameState, steps: number, input?: PlayerInput) => {
  const states = [start]
  for (let i = 0; i < steps; i += 1) {
    const now = states.at(-1)!
    const inputs = input
      ? Object.fromEntries(now.players.map(({ id }) => [id, input]))
      : {}
    states.push(tick(world, now, inputs))
  }
  return states
}
const eruptingIn = (state: GameState) =>
  ROOMS.filter((room) => isErupting(state, room))
const puddlesIn = ({ mud }: GameState) => mud.filter(isGeyserPuddle)
/** All players at the toilet of the first room, holding until something is so. */
const holdUntil = (start: GameState, isSo: (state: GameState) => boolean) => {
  const states = [tick(world, start, { p0: PRESS, p1: PRESS })]
  while (!isSo(states.at(-1)!)) {
    if (states.length > 1000) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, { p0: HOLD, p1: HOLD }))
  }
  return states
}
const firstRoom = eruptingIn(begun())[0]

describe("a geyser", () => {
  it("starts in one bathroom, of somebody who can shout about it", () => {
    const state = begun()
    expect(eruptingIn(state)).toHaveLength(1)
    expect(floodIn(state, firstRoom, CONFIG)).toBe(1)
    const after = play(state, 2).at(-1)!
    const guest = after.guests.find(({ room }) => room === firstRoom)!
    expect(guest.says?.line).toBe("toiletErupts")
  })

  it("leaves closed rooms and blocked toilets alone, and starts once", () => {
    const state = quiet()
    const [kept, ...others] = ROOMS
    const only = startGeyser(world, { ...state, closedRooms: others }, CONFIG)
    expect(eruptingIn(only)).toEqual([kept])
    const all = startGeyser(world, { ...state, closedRooms: ROOMS }, CONFIG)
    expect(all.geyser).toBeUndefined()
    const blocked = {
      ...{ ...state, closedRooms: others },
      guests: state.guests.map((guest) => ({
        ...guest,
        wants: { what: "toilet", since: state.step } as const,
      })),
    }
    expect(startGeyser(world, blocked, CONFIG).geyser).toBeUndefined()
    const once = begun()
    expect(startGeyser(world, once, CONFIG)).toBe(once)
  })

  it("is over once it is plunged in time, by one hold beside the toilet", () => {
    const states = holdUntil(
      begun(byToilet(firstRoom)),
      (state) => !state.geyser,
    )
    expect(states.length).toBeLessThan(rules.plungeSteps + 20)
    const last = states.at(-1)!
    expect(floodIn(last, firstRoom, CONFIG)).toBe(0)
    expect(last.guests.find(({ room }) => room === firstRoom)!.says?.line).toBe(
      "toiletWorks",
    )
    const later = play(last, rules.spreadSteps + 100).at(-1)!
    expect(later.geyser).toBeUndefined()
  })

  it("is plunged by two in half the time, and what is done stays done", () => {
    const place = byToilet(firstRoom)
    const isOver = (state: GameState) => !state.geyser
    const alone = holdUntil(begun(place), isOver).length
    const both = holdUntil(begun(place, place), isOver).length
    expect(both).toBeLessThan(alone * 0.6)
    const half = holdUntil(
      begun(place),
      (state) => floodIn(state, firstRoom, CONFIG) <= 0.5,
    ).at(-1)!
    expect(floodIn(play(half, 100).at(-1)!, firstRoom, CONFIG)).toBe(
      floodIn(half, firstRoom, CONFIG),
    )
  })

  it("goes on to the next bathroom if nobody comes, which gurgles first", () => {
    const states = play(begun(), rules.spreadSteps + 5)
    const gurgles = states.findIndex(({ geyser }) => geyser?.next)
    const spreads = states.findIndex((state) => eruptingIn(state).length === 2)
    expect(gurgles).toBeGreaterThan(0)
    expect(spreads - gurgles).toBe(rules.gurgleSteps)
    const { room } = states[gurgles].geyser!.next!
    expect(eruptingIn(states[spreads])).toContain(room)
    const lines = states
      .slice(gurgles, spreads)
      .flatMap(({ guests }) =>
        guests
          .filter((guest) => guest.room === room)
          .map(({ says }) => says?.line),
      )
    expect(lines).toContain("toiletGurgles")
  })

  it("can be kept from a bathroom that gurgles, which takes less", () => {
    const states = play(begun(), rules.spreadSteps)
    const gurgling = states.find(({ geyser }) => geyser?.next)!
    const { room } = gurgling.geyser!.next!
    const beside = {
      ...gurgling,
      players: gurgling.players.map((player) => ({
        ...player,
        place: byToilet(room),
      })),
    }
    expect(
      interactionsOf(world, beside, beside.players[0], CONFIG).hold,
    ).toMatchObject({ id: toiletIdOf(room), workSteps: rules.soothSteps })
    const soothed = holdUntil(beside, ({ geyser }) => !geyser?.next)
    expect(soothed.length).toBeLessThan(rules.gurgleSteps)
    const after = play(soothed.at(-1)!, rules.gurgleSteps).at(-1)!
    expect(eruptingIn(after)).toEqual(eruptingIn(gurgling))
  })

  it("puts puddles in the hallway for as long as it goes, up to so many", () => {
    const states = play(begun(), rules.lastsSteps - 1)
    const counts = states.map((state) => puddlesIn(state).length)
    expect(Math.max(...counts)).toBeGreaterThan(rules.mindsFrom)
    expect(Math.max(...counts)).toBeLessThanOrEqual(rules.mostPuddles)
    const last = states.at(-1)!
    for (const puddle of puddlesIn(last))
      expect(roomAt(world, middleOf(puddle))).toBe(HALLWAY)
    expect(new Set(last.mud.map(({ id }) => id)).size).toBe(last.mud.length)
    // One is mopped like anything else on the floor.
    const [puddle] = puddlesIn(last)
    const beside = {
      ...last,
      players: last.players.map((player) => ({
        ...player,
        place: middleOf(puddle),
      })),
    }
    expect(
      interactionsOf(world, beside, beside.players[0], CONFIG).hold?.type,
    ).toBe("mud")
  })

  it("bothers guests once a stay as the water is at their door", () => {
    const states = play(begun(), rules.spreadSteps * 2)
    const isBothered = (state: GameState) =>
      state.guests.some(({ wetSlippers }) => wetSlippers)
    const first = states.findIndex(isBothered)
    expect(first).toBeGreaterThan(0)
    expect(puddlesIn(states[first]).length).toBeGreaterThanOrEqual(
      rules.mindsFrom,
    )
    const quick = holdUntil(begun(byToilet(firstRoom)), ({ geyser }) => !geyser)
    expect(quick.some(isBothered)).toBe(false)
  })

  it("ends by itself, with nobody there, and the hallway dries", () => {
    const start = begun()
    const alone = {
      ...start,
      players: start.players.map((player) => ({
        ...player,
        away: true as const,
      })),
    }
    const dries = rules.lastsSteps + (rules.mostPuddles + 2) * rules.driesEvery
    const states = play(alone, dries)
    expect(states[rules.lastsSteps + 1].geyser).toBeUndefined()
    expect(puddlesIn(states.at(-1)!)).toEqual([])
  })

  it("is the same in every step for who loads it", () => {
    const states = play(begun(), rules.spreadSteps + 200)
    for (const state of [
      states[1],
      states[rules.spreadSteps - 10],
      states.at(-1)!,
    ]) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      if (!read.ok) throw new Error(read.problem)
      expect(read.state.geyser).toEqual(state.geyser)
      expect(read.state.mud).toEqual(state.mud)
    }
    const odd = { ...states[1].geyser!, toilets: { nowhere: "clear" as const } }
    expect(stateOf({ ...states[1], geyser: odd }, world)).toBeNull()
  })

  it("has its guest mind nobody who comes in to help, and thank them for a call", () => {
    const { hallwayEntrance, interiorEntrance } = world.guestRooms[firstRoom]
    const door = `hallway/${firstRoom}`
    const comeIn = (state: GameState) => {
      const [player] = state.players
      const outside = { ...player, place: hallwayEntrance }
      const next = tick(
        world,
        {
          ...{ ...state, players: [{ ...player, place: interiorEntrance }] },
          doors: { ...state.doors, [door]: true },
        },
        {},
      )
      return disturbGuests(
        ...([world, [outside], startledIn(next, outside), CONFIG] as const),
      ).find(({ room }) => room === firstRoom)!
    }
    const startledIn = (
      state: GameState,
      outside: GameState["players"][number],
    ) => ({
      ...state,
      guests: startleGuests(world, [outside], state, CONFIG),
    })
    expect(comeIn(quiet()).disturbed).toBe(true)
    expect(comeIn(begun()).disturbed).toBeUndefined()
    expect(comeIn(begun()).says?.line).toBe("toiletErupts")

    const start = begun(byToilet(firstRoom))
    const called = {
      ...start,
      guests: start.guests.map((guest) =>
        guest.room === firstRoom
          ? {
              ...guest,
              wants: { what: "toilet", since: start.step } as const,
            }
          : guest,
      ),
    }
    const states = holdUntil(called, ({ geyser }) => !geyser)
    const wishes = states.map(
      ({ guests }) => guests.find(({ room }) => room === firstRoom)!.wants,
    )
    expect(wishes.at(-2)).toBeDefined()
    expect(wishes.at(-1)).toBeUndefined()
  })

  it("leaves one who sets off at once from the desk time to plunge it", () => {
    const { plungeSteps, spreadSteps } = rules
    for (const room of ROOMS) {
      const { hallwayEntrance } = world.guestRooms[room]
      // Round the corner of the lobby, and through two doors and the room
      const far =
        1.3 *
        (distance(world.desk, hallwayEntrance) +
          distance(hallwayEntrance, byToilet(room)))
      expect(far / CONFIG.playerSpeed + plungeSteps).toBeLessThan(spreadSteps)
    }
  })
})

it("begins at its time on a day that brings it, and once", () => {
  const asked = withAsked(quiet(), "geyser", 2, CONFIG)
  const due = asked.troubles.due[0].at
  const states = play({ ...asked, step: at(asked, due - 1).step }, 200)
  const began = states.findIndex(({ geyser }) => geyser)
  expect(minutesOf(states[began])).toBeGreaterThanOrEqual(due)
  expect(minutesOf(states[began - 1])).toBeLessThan(due)
  expect(stateOf(states[began], world)).toBe(states[began])
  const later = play(at(asked, due + 1), 200)
  expect(later.some(({ geyser }) => geyser)).toBe(false)
})

it("has a save that says of each puddle only when, from where and which one it is", () => {
  const wet = play(begun(), rules.firstPuddle + 5 * rules.puddleEvery).at(-1)!
  const puddles = puddlesIn(wet)
  expect(puddles.length).toBeGreaterThan(3)
  const { state } = JSON.parse(writeSave(wet)) as {
    state: Readonly<{ mud: readonly unknown[] }>
  }
  expect(state.mud).toEqual(
    puddles.map(() => [
      ...[
        expect.any(Number),
        expect.stringMatching(/^geyser-/),
        expect.any(Number),
      ],
    ]),
  )
  expect(readSave(writeSave(wet), { world })).toEqual({ ok: true, state: wet })
  // One that is being mopped says so.
  const [first, ...others] = wet.mud
  const mopped = { ...wet, mud: [{ ...first, work: 1 }, ...others] }
  expect(readSave(writeSave(mopped), { world })).toEqual({
    ...{ ok: true, state: mopped },
  })
})
