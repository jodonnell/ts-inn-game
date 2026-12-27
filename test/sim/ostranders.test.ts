import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { wayToBed } from "@/src/sim/beds"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config, type NamedId } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { ownLineOf } from "@/src/sim/named"
import {
  areNeighbors,
  isThroughWall,
  stepOstranders,
  turnedAwayFor,
} from "@/src/sim/ostranders"
import { firstDayOf } from "@/src/sim/pickEvents"
import { takeCall } from "@/src/sim/phone"
import { innWorld as world } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Guest,
  type KeyHolder,
} from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { stepTrouble, withAsked } from "@/src/sim/troubles"
import { stepArrivals } from "@/src/sim/arrivals"
import { greetingOf } from "@/src/sim/talking"
import { at, DAY, HOUR, minutesOf, until } from "./saturday"
import { asleepSince, atEase, awakeSince } from "./tired"

/** The first day on which they may come. */
const fromDay = firstDayOf(LATER_EVENTS, "ostranders", CONFIG)
const named = ({ guests }: GameState, name: "neil" | "carla") =>
  guests.find((guest) => guest.named === name)

/** A game on the morning of their day, shortly before they come. */
const theirDay = () =>
  laterDay(world, { seed: 1, players: ["ann"], event: "ostranders" })

describe("the day of the Ostranders", () => {
  /** That day, as it has been announced who comes. */
  const planned = (state: GameState) => {
    const morning = {
      ...at(state, fromDay * DAY + CONFIG.newDay + 1),
      arrivals: { ...state.arrivals, day: 0 },
    }
    const drawn = { ...morning, ...stepArrivals(world, morning, CONFIG) }
    const asked = withAsked(drawn, "ostranders", fromDay, CONFIG)
    const [{ at: begins }] = asked.troubles.due
    return stepTrouble(world, at(asked, begins), CONFIG)
  }

  it("has the two come first of all, also if only one room is free", () => {
    const game = { ...createGame(world, { seed: 1, players: ["ann"] }) }
    const [sleeper] = game.guests.filter(({ wasHere }) => wasHere)
    const inn = { ...game, stormHit: { "room-4": 0, "room-5": 0 } }
    const rooms = Object.keys(world.guestRooms)
    for (const free of [1, 3]) {
      const guests = rooms
        .slice(free)
        .map((room) => ({ ...sleeper, id: room, room, checksOut: 9 }))
      const { arrivals, troubles } = planned({ ...inn, guests })
      expect(troubles.named).toEqual(["neil", "carla"])
      expect(arrivals.due.length).toBeGreaterThanOrEqual(2)
    }
  })

  it("doesn't have them come to a full inn, or twice in a game", () => {
    const game = createGame(world, { seed: 1, players: ["ann"] })
    const [sleeper] = game.guests
    const guests = Object.keys(world.guestRooms).map((room) => ({
      ...{ ...sleeper, id: room, room, checksOut: 9 },
    }))
    expect(planned({ ...game, guests }).troubles.named).toBeUndefined()
    const arrivals = { ...game.arrivals, met: ["neil", "carla"] as const }
    const again = planned({ ...game, guests: [], arrivals })
    expect(again.troubles.named).toBeUndefined()
  })
})

describe("Neil and Carla Ostrander", () => {
  const start = theirDay()
  const come = until(
    world,
    start,
    (state) => named(state, "carla") !== undefined,
    {
      latest: fromDay * DAY + 20 * HOUR,
    },
  ).at(-1)!
  const [neil, carla] = [named(come, "neil")!, named(come, "carla")!]

  it("come by themselves on the same day, he before her, each as they are", () => {
    for (const guest of [neil, carla]) {
      const { look, personality, trait, purpose } = guest
      expect({ look, personality, trait, purpose }).toEqual({
        look: CONFIG.named[guest.named!].look,
        personality: CONFIG.named[guest.named!].personality,
        trait: CONFIG.named[guest.named!].trait,
        purpose: CONFIG.named[guest.named!].purpose,
      })
      expect(guest.cameOn).toBe(fromDay)
      expect(guest.checksOut).toBe(fromDay + 1)
    }
    expect(neil.look).not.toBe(carla.look)
    expect(come.troubles.named).toBeUndefined()
    expect(come.arrivals.met).toEqual(["neil", "carla"])
  })

  it("say who they are first, however long they have waited", () => {
    const patient = { ...neil, plan: "wait" as const }
    expect(greetingOf(patient, CONFIG)).toBe("neilArrives")
    const { patience } = CONFIG.personalities.hurried
    const steps = Math.floor((patience / DAY) * CONFIG.stepsPerDay) - 1
    const cross = { ...carla, plan: "wait" as const, unanswered: steps }
    expect(greetingOf(cross, CONFIG)).toBe("carlaArrives")
  })

  it("are kept by a save, and are nobody else", () => {
    expect(minutesOf(start)).toBeLessThan(minutesOf(come))
    for (const state of [start, come]) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      expect(read).toMatchObject({ ok: true, state: { guests: state.guests } })
    }
    const withNeil = (change: object) => ({
      ...come,
      guests: come.guests.map((each) =>
        each === neil ? { ...neil, ...change } : each,
      ),
    })
    expect(stateOf(withNeil({ named: "carla" }), world)).toBeNull()
    expect(stateOf(withNeil({ name: "bob" }), world)).toBeNull()
    expect(stateOf(withNeil({ look: 1 }), world)).toBeNull()
    expect(stateOf(withNeil({ name: undefined }), world)).toBeNull()
  })
})

const ROOMS = Object.keys(world.guestRooms)
const pairs = ROOMS.flatMap((one, i) =>
  ROOMS.slice(i + 1).map((other) => [one, other] as const),
)
const near = pairs.filter(([one, other]) => areNeighbors(world, one, other))
const far = pairs.filter(([one, other]) => !areNeighbors(world, one, other))

describe("two rooms", () => {
  it("are neighbors whichever comes first, and none is its own", () => {
    for (const [one, other] of pairs)
      expect(areNeighbors(world, one, other)).toBe(
        areNeighbors(world, other, one),
      )
    for (const room of ROOMS)
      expect(areNeighbors(world, room, room)).toBe(false)
  })

  it("give players something to choose, also while the storm has some closed", () => {
    expect(near.length).toBeGreaterThan(0)
    const isOpen = (room: string) =>
      world.guestRooms[room].closesOn === undefined
    expect(far.some((pair) => pair.every(isOpen))).toBe(true)
    expect(near.some((pair) => pair.every(isOpen))).toBe(true)
  })
})

const NIGHT = fromDay * DAY + CONFIG.ostranders.quarrel.from
/** Every noise that they make wakes whoever is asleep next door. */
const LOUD: Config = {
  ...CONFIG,
  ostranders: { ...CONFIG.ostranders, wakes: 100 },
}

/** The evening of their day, with both of them reading in bed in these rooms. */
const evening = (
  rooms: Partial<Record<NamedId, string>>,
  minutes = NIGHT - 1,
): GameState => {
  const start = theirDay()
  const come = until(
    world,
    start,
    (state) => named(state, "carla") !== undefined,
    { latest: fromDay * DAY + 20 * HOUR },
  ).at(-1)!
  const inn = {
    // Their luggage has long been brought.
    ...{ ...at(come, minutes), mud: [], luggage: {} },
    arrivals: { ...come.arrivals, due: [] },
    // Nobody calls who isn't there any more
    phone: { ...come.phone, calls: [] },
  }
  const guests = inn.guests.flatMap((guest): Guest[] => {
    if (!guest.named) return []
    const room = rooms[guest.named]
    if (!room) return []
    const spot = world.guestRooms[room].guestDestination
    const bed = wayToBed(world, inn.doors, room, spot, CONFIG)!
    return [
      {
        ...{ ...guest, room, plan: "stay", doing: "reading", waited: 0 },
        ...{ place: bed.down, wet: false, ...awakeSince(minutes), ...atEase },
      },
    ]
  })
  const keys = Object.fromEntries(
    ROOMS.map((room): [string, KeyHolder] => {
      const guest = guests.find((each) => each.room === room)
      return [room, guest ? { kind: "guest", id: guest.id } : "rack"]
    }),
  )
  return {
    ...{ ...inn, guests, keys },
    arrivals: { ...inn.arrivals, day: 1000, due: [] },
  }
}

/** With somebody asleep in this room, too. */
const withSleeper = (state: GameState, room: string): GameState => {
  const { named: _, ...like } = state.guests[0]
  void _
  const spot = world.guestRooms[room].guestDestination
  const bed = wayToBed(world, state.doors, room, spot, CONFIG)!
  const sleeper: Guest = {
    ...{ ...like, id: "sleeper", look: 1, wasHere: true, cameLater: undefined },
    ...{ room, place: bed.down, ...asleepSince(minutesOf(state)) },
  }
  delete (sleeper as { cameLater?: true }).cameLater
  return {
    ...{ ...state, guests: [...state.guests, sleeper] },
    keys: { ...state.keys, [room]: { kind: "guest", id: sleeper.id } },
  }
}
/** Every state for so many minutes. */
const played = (start: GameState, minutes: number, config = CONFIG) => {
  const states = [start]
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
    states.push(tick(world, states.at(-1)!, {}, config))
  return states
}
/** What each of the two shouts, one after another. */
const shoutsIn = (states: readonly GameState[]) =>
  states
    .flatMap(({ guests }) =>
      guests.flatMap(({ named: name, says }) =>
        name && says ? [{ name, says }] : [],
      ),
    )
    .filter(({ says }) => isThroughWall(says.line))
    .filter(
      (each, i, all) =>
        all.findIndex(({ says }) => says.since === each.says.since) === i,
    )

describe("the Ostranders at night", () => {
  const [[one, other]] = near
  const states = played(evening({ neil: one, carla: other }), 2 * HOUR)

  it("quarrel by turns with a wall between them, and mind it", () => {
    const shouts = shoutsIn(states)
    expect(shouts.length).toBeGreaterThan(6)
    shouts.slice(1).forEach(({ name }, i) => {
      expect(name).not.toBe(shouts[i].name)
    })
    expect(new Set(shouts.map(({ says }) => says.line)).size).toBeGreaterThan(3)
    const end = states.at(-1)!
    for (const name of ["neil", "carla"] as const)
      expect(reasonsOf(named(end, name)!, CONFIG)).toContain("quarreled")
    for (const state of states.filter((_, i) => i % 50 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("wake who sleeps next door to either, who minds it once", () => {
    const next = ROOMS.find(
      (room) =>
        room !== one &&
        room !== other &&
        (areNeighbors(world, room, one) || areNeighbors(world, room, other)),
    )!
    const start = withSleeper(evening({ neil: one, carla: other }), next)
    const end = played(start, HOUR, LOUD).at(-1)!
    const woken = end.guests.find(({ id }) => id === "sleeper")!
    expect(woken.heardQuarrel).toBe(true)
    const reasons = reasonsOf(woken, CONFIG)
    expect(reasons.filter((each) => each === "heardQuarrel")).toHaveLength(1)
    expect(reasons).not.toContain("woken")
  })

  it("sleep far apart, wake nobody, and are happier for it by the morning", () => {
    const [neil, carla] = far[0]
    const start = evening({ neil, carla })
    const night = played(start, 11 * HOUR, LOUD)
    expect(shoutsIn(night)).toEqual([])
    const end = night.at(-1)!
    for (const name of ["neil", "carla"] as const) {
      expect(
        night.some((state) => named(state, name)?.doing === "sleeping"),
      ).toBe(true)
      expect(reasonsOf(named(end, name)!, CONFIG)).toContain("keptApart")
    }
    expect(stateOf(end, world)).toBe(end)
  })

  it("are as anybody else if only one of them has a room", () => {
    const night = played(evening({ neil: one }), 11 * HOUR)
    expect(shoutsIn(night)).toEqual([])
    const reasons = reasonsOf(named(night.at(-1)!, "neil")!, CONFIG)
    expect(reasons).not.toContain("keptApart")
    expect(reasons).not.toContain("quarreled")
  })
})

describe("what the Ostranders say of each other", () => {
  const [[one, other]] = near
  const { guests } = evening({ neil: one, carla: other })
  const guest = (name: "neil" | "carla", change: Partial<Guest> = {}) => ({
    ...guests.find((each) => each.named === name)!,
    ...change,
  })

  it("is how the other is as they leave, unless they had to listen to them", () => {
    expect(ownLineOf(guest("neil"), "goodbyeHappy")).toBe("neilLeaves")
    expect(ownLineOf(guest("carla"), "goodbye")).toBe("carlaLeaves")
    const quarreled = { quarreled: true } as const
    for (const line of ["goodbyeHappy", "goodbye", "goodbyeUnhappy"] as const) {
      expect(ownLineOf(guest("neil", quarreled), line)).toBe("neilLeavesCross")
      expect(ownLineOf(guest("carla", quarreled), line)).toBe(
        "carlaLeavesCross",
      )
    }
    const { named: _, ...nobody } = guest("neil")
    void _
    expect(ownLineOf(nobody, "goodbye")).toBeUndefined()
  })

  it("is said of the last room, if the other has got it", () => {
    const state = evening({ neil: one })
    const carla = { ...guest("carla"), room: null, plan: "wait" as const }
    expect(turnedAwayFor(state.guests, carla)).toBe("carlaTurnedAway")
    expect(turnedAwayFor([], carla)).toBeUndefined()
  })
})

describe("Carla Ostrander on the phone", () => {
  const [neil, carla] = far[0]
  const NOON = fromDay * DAY + 13 * HOUR
  const inn = (): GameState => {
    const state = evening({ neil, carla }, NOON)
    return {
      ...state,
      phone: { random: 1, day: fromDay, calls: [] },
      guests: state.guests.map((guest) =>
        guest.named === "neil"
          ? {
              ...guest,
              calledAt: NOON - 10,
              wants: { what: "towel", since: state.step - 100 },
            }
          : guest,
      ),
    }
  }
  /** Neil without his wish, as somebody has brought him what he wanted. */
  const brought = (state: GameState): GameState => ({
    ...state,
    guests: state.guests.map((guest) => {
      const { wants: _, ...others } = guest
      void _
      return guest.named === "neil" ? others : guest
    }),
  })
  const step = (before: GameState, now: GameState): GameState => ({
    ...now,
    ...stepOstranders(world, before, now, CONFIG),
  })

  it("rings within the hour for what Neil has got", () => {
    const before = inn()
    expect(step(before, before).phone.calls).toEqual([])
    const after = step(before, brought(before))
    const rung = until(world, after, ({ phone }) => phone.rings !== undefined, {
      latest: NOON + HOUR + 1,
    }).at(-1)!
    expect(rung.phone.rings?.by).toBe(named(rung, "carla")!.id)
    expect(stateOf(rung, world)).toBe(rung)
    const { players } = takeCall(rung, "ann", rung.step + 1)
    expect(players[0].talk?.line).toBe("asksForHisTowel")
    const read = readSave(writeSave(rung), { world })
    expect(read).toMatchObject({ ok: true, state: { phone: rung.phone } })
  })

  it("costs a star if nobody ever takes her call, once she gives up", () => {
    const before = inn()
    const states = until(
      world,
      step(before, brought(before)),
      (now) => named(now, "carla")!.leftOut === true,
      { latest: NOON + 7 * HOUR },
    )
    const [rang, over] = [states.at(-2)!, states.at(-1)!]
    expect(rang.phone.calls[0].missed).toBe(CONFIG.phone.tries - 1)
    expect(over.phone.calls.some(({ envies }) => envies)).toBe(false)
    expect(reasonsOf(named(over, "carla")!, CONFIG)).toContain("leftOut")
    expect(CONFIG.stars.leftOut).toBeLessThan(0)
    expect(stateOf(over, world)).toBe(over)
  })

  it("wants nothing because of him if he only checks out, or she isn't there", () => {
    const before = inn()
    const leaving = {
      ...brought(before),
      guests: brought(before).guests.map((guest) =>
        guest.named === "neil"
          ? { ...guest, plan: "bringKey" as const, doing: undefined }
          : guest,
      ),
    }
    expect(step(before, leaving).phone.calls).toEqual([])
    const alone = (state: GameState) => ({
      ...state,
      guests: state.guests.filter(({ named }) => named !== "carla"),
    })
    expect(step(alone(before), alone(brought(before))).phone.calls).toEqual([])
  })

  it("has something to envy, as he rings for a towel once both have settled in", () => {
    const now = { ...brought(inn()) }
    const before = {
      ...now,
      guests: now.guests.map((guest) =>
        guest.named === "carla"
          ? { ...guest, plan: "inspect" as const, doing: undefined }
          : guest,
      ),
    }
    const [call, ...more] = step(before, now).phone.calls
    expect(more).toEqual([])
    expect(call).toMatchObject({ by: named(now, "neil")!.id, what: "towel" })
  })
})
