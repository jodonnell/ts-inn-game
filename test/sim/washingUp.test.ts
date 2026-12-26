import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { trayIdsOf, traysLeft } from "@/src/sim/cooking"
import { doorOf } from "@/src/sim/doors"
import { wrongIn } from "@/src/sim/faults"
import { interactionsOf } from "@/src/sim/interaction"
import { kindOf, litterIn } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import { stepMinding } from "@/src/sim/minding"
import { stayOf } from "@/src/sim/stays"
import type { GameState, Guest } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import {
  by,
  EATER,
  eaterIn,
  inKitchen,
  KITCHEN,
  MORNING,
  step,
  waiting,
} from "./breakfastTime"
import { DAY, HOUR, minutesOf } from "./saturday"
import { HOLD, PRESS } from "./states"

/*
 * Trays that come back from the rooms, and are washed up: see washingUp.ts.
 */

const { breakfast } = CONFIG
const IDS = trayIdsOf(CONFIG)
const [FIRST] = IDS
const ROOM = "room-2"
const held = { kind: "carried", by: "ann" } as const
const canDo = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG)
const press = (state: GameState) => step(step(state, { ann: PRESS }))
const goalsOf = (state: GameState) =>
  whereItGoes(world, state, state.players[0], CONFIG).goals

/** All that there are, wherever they are. */
const countAll = ({ kitchen, trays, ...state }: GameState) =>
  traysLeft({ ...state, kitchen, trays }, CONFIG) +
  Object.keys(trays).length +
  Object.keys(kitchen?.eaten ?? {}).length +
  (kitchen?.sink ?? 0) +
  (kitchen?.rack ?? 0)

const bed = world.rooms[ROOM].fixtures.find(({ type }) => type === "bed")!
const BY_BED: Place = {
  x: bed.x - CONFIG.playerHalfSize - 1,
  y: bed.y + bed.height,
}
/** Right after somebody has got their breakfast from Ann. */
const served = () => {
  const now = MORNING * DAY + 8 * HOUR
  const start = waiting({ what: "toast", by: now + 30 }, now, {
    players: { ann: BY_BED },
  })
  return press({
    ...start,
    players: [{ id: "ann", place: BY_BED }],
    trays: { [FIRST]: { ...held, toast: "good", since: start.step } },
  })
}
/** Once they have eaten it. */
const eaten = () => {
  let state = served()
  const until = minutesOf(state) + breakfast.eats + 2
  while (minutesOf(state) < until) state = step(state)
  return state
}

describe("a tray that somebody was brought", () => {
  it("is with them while they eat, and then stands beside their door in the hallway", () => {
    const start = served()
    expect(start.trays).toEqual({})
    expect(start.kitchen?.eaten).toMatchObject({ [FIRST]: { room: ROOM } })
    expect(traysLeft(start, CONFIG)).toBe(IDS.length - 1)
    const after = eaten()
    expect(after.kitchen?.eaten).toBeUndefined()
    const { [FIRST]: tray } = after.trays
    expect(kindOf(world, after, FIRST)).toBe("usedTray")
    if (tray.kind !== "floor") throw new Error("It is nowhere to be seen")
    const middle = middleOf({ ...tray, ...breakfast.traySize })
    const hallway = roomAt(world, world.guestRooms[ROOM].hallwayEntrance)
    expect(roomAt(world, middle)).toBe(hallway)
    const door = world.rooms[hallway].doors.find(
      ({ id }) => id === doorOf(world, ROOM)!.id,
    )!
    const far = Math.abs(middle.x - middleOf(door).x)
    expect(far).toBeGreaterThan(door.width / 2)
    expect(far).toBeLessThan(2 * door.width)
  })

  it("comes back from every room without lying on anything there", () => {
    for (const room of Object.keys(world.guestRooms)) {
      const now = { ...eaten() }
      const done = { [FIRST]: { room, until: 0 } }
      const kitchen = { opensOn: 1, eaten: done }
      const { trays } = step({ ...now, trays: {}, kitchen })
      const tray = { ...trays[FIRST], ...breakfast.traySize }
      const { furniture, doors, floors } =
        world.rooms[roomAt(world, world.guestRooms[room].hallwayEntrance)]
      if (tray.kind !== "floor") throw new Error("It is nowhere to be seen")
      const apart = (
        other: (typeof furniture)[number] | (typeof doors)[number],
      ) =>
        tray.x >= other.x + other.width ||
        other.x >= tray.x + tray.width ||
        tray.y >= other.y + other.height ||
        other.y >= tray.y + tray.height
      expect([...furniture, ...doors].every(apart), room).toBe(true)
      const isOnFloor = floors.some(
        (floor) =>
          tray.x >= floor.x &&
          tray.y >= floor.y &&
          tray.x + tray.width <= floor.x + floor.width &&
          tray.y + tray.height <= floor.y + floor.height,
      )
      expect(isOnFloor, room).toBe(true)
    }
  })

  it("comes back as well if they have left meanwhile", () => {
    const start = served()
    let state: GameState = {
      ...start,
      guests: start.guests.filter(({ id }) => id !== EATER),
      keys: { ...start.keys, [ROOM]: "rack" },
    }
    while (state.kitchen?.eaten) state = step(state)
    expect(Object.keys(state.trays)).toEqual([FIRST])
  })

  it("is minded by nobody there, though other things are", () => {
    const after = eaten()
    const { hallwayEntrance: place } = world.guestRooms[ROOM]
    const passes = (state: GameState) => {
      const guests = state.guests
        .filter(({ id }) => id === EATER)
        .map(({ doing: _, busyUntil: __, ...guest }): Guest => {
          void [_, __]
          return { ...guest, plan: "goOut", place }
        })
      let now = { ...state, guests: guests as GameState["guests"] }
      for (let i = 0; i < CONFIG.minds.steps + 5; i += 1)
        now = { ...now, guests: stepMinding(world, now, CONFIG) }
      return stayOf(eaterIn(now), CONFIG)?.reasons
    }
    expect(passes(after)).not.toContain("sawLitter")
    const { x, y } = place
    const full = {
      [FIRST]: { kind: "floor", x, y, toast: "good", since: 0 },
    } as const
    expect(passes({ ...after, trays: full })).toContain("sawLitter")
  })
})

describe("washing up", () => {
  const { workSteps } = breakfast.washing
  const start: GameState = {
    ...inKitchen({ ann: by("sink") }),
    trays: { [FIRST]: { ...held, used: true } },
  }

  it("begins with the tray in the sink, and frees both hands", () => {
    expect(canDo(start).tap).toEqual({ kind: "toWash" })
    const after = press(start)
    expect(after.trays).toEqual({})
    expect(after.kitchen?.sink).toBe(1)
    expect(traysLeft(after, CONFIG)).toBe(IDS.length - 1)
    expect(canDo(after)).toMatchObject({ hold: { type: "dishes", workSteps } })
  })

  it("takes a while for each, and puts it on the rack", () => {
    let state: GameState = {
      ...start,
      ...{ trays: {}, kitchen: { opensOn: 1, sink: 2 } },
    }
    const counts: number[] = []
    state = step(state, { ann: PRESS })
    for (let i = 0; i < 2 * workSteps + 2 * CONFIG.tapSteps; i += 1) {
      state = step(state, { ann: HOLD })
      counts.push(state.kitchen?.sink ?? 0)
      expect(countAll(state)).toBe(IDS.length)
    }
    expect(new Set(counts)).toEqual(new Set([2, 1, 0]))
    expect(state.kitchen).toEqual({ opensOn: 1, rack: 2 })
    expect(canDo(state).hold).toBeNull()
  })

  it("leaves it on the rack until somebody takes it from there", () => {
    const washed = { opensOn: 1, rack: IDS.length }
    const atShelf = { ...inKitchen({ ann: by("trays") }), kitchen: washed }
    expect(traysLeft(atShelf, CONFIG)).toBe(0)
    expect(canDo(atShelf).tap?.kind).not.toBe("takeTray")
    const atRack = { ...inKitchen({ ann: by("rack") }), kitchen: washed }
    expect(canDo(atRack).tap).toEqual({ kind: "takeWashed" })
    const taken = press(atRack)
    expect(taken.kitchen?.rack).toBe(IDS.length - 1)
    expect(Object.values(taken.trays)).toEqual([held])
    // To be used, or to go back on the shelf
    expect(goalsOf(taken)).toEqual([{ kind: "trays", id: KITCHEN }])
    const back = press({
      ...taken,
      players: [{ id: "ann", place: by("trays") }],
    })
    expect(traysLeft(back, CONFIG)).toBe(1)
    const last = press({ ...atRack, kitchen: { ...washed, rack: 1 } })
    expect(last.kitchen).toEqual({ opensOn: 1 })
    expect(canDo({ ...last, trays: {} }).tap?.kind).not.toBe("takeWashed")
  })

  it("has the last one on the rack taken by one of two who press at once", () => {
    const both: GameState = {
      ...inKitchen({ ann: by("rack"), bob: by("rack") }),
      kitchen: { opensOn: 1, rack: 1 },
    }
    const after = step(both, { ann: PRESS, bob: PRESS })
    expect(Object.keys(after.trays)).toHaveLength(1)
    expect(countAll(after)).toBe(IDS.length)
  })

  it("needs both hands to take one from the rack, also that for a key", () => {
    const start = inKitchen({ ann: by("rack") })
    const state: GameState = {
      ...start,
      keys: { ...start.keys, [ROOM]: { kind: "player", id: "ann" } },
      kitchen: { opensOn: 1, rack: 1 },
    }
    expect(press(state).trays).toEqual({})
  })

  it("goes twice as fast with two, and slowly back if nobody goes on", () => {
    const two = {
      ...inKitchen({ ann: by("sink"), bob: by("sink") }),
      kitchen: { opensOn: 1, sink: 1 },
    }
    let state: GameState = step(two, { ann: PRESS, bob: PRESS })
    let steps = 0
    while (state.kitchen?.sink) {
      state = step(state, { ann: HOLD, bob: HOLD })
      steps += 1
    }
    expect(steps).toBeLessThan(workSteps / 2 + 2 * CONFIG.tapSteps)
    const left = step({ ...two, kitchen: { opensOn: 1, sink: 1, work: 9 } })
    expect(left.kitchen?.work).toBe(8)
  })

  it("is to be done before a used one is on its shelf again", () => {
    const atShelf = { ...start, players: [{ id: "ann", place: by("trays") }] }
    expect(canDo(atShelf).tap).toEqual({ kind: "notWashed" })
    expect(press(atShelf).trays).toEqual(start.trays)
    const clean = { ...atShelf, trays: { [FIRST]: held } }
    expect(canDo(clean).tap).toEqual({ kind: "returnTray" })
  })

  it("is for what nobody wants any more, too", () => {
    const cold = { ...held, toast: "good", since: 0 } as const
    const state = { ...start, trays: { [FIRST]: cold } }
    expect(canDo(state).tap).toEqual({ kind: "toWash" })
    expect(press(state).kitchen?.sink).toBe(1)
  })

  it("leaves no breakfast without a clean plate", () => {
    const state: GameState = {
      ...inKitchen({ ann: by("trays") }),
      kitchen: { opensOn: 1, sink: IDS.length },
    }
    expect(traysLeft(state, CONFIG)).toBe(0)
    expect(canDo(state).tap).toEqual({ kind: "noTrays" })
  })

  it("is where a used tray goes, and one with what nobody wants", () => {
    const sink = { kind: "sink", id: KITCHEN }
    expect(goalsOf(start)).toEqual([sink])
    const cold = { ...held, toast: "good", since: 0 } as const
    expect(goalsOf({ ...start, trays: { [FIRST]: cold } })).toEqual([sink])
  })
})

describe("trays in a state", () => {
  const NOW = MORNING * DAY + 7 * HOUR
  const start = inKitchen({ ann: by("sink") })
  const state: GameState = {
    ...start,
    kitchen: {
      ...{ opensOn: 1, sink: 1, work: 3 },
      eaten: { [IDS[1]]: { room: ROOM, until: Math.floor(NOW) } },
    },
    trays: { [FIRST]: { ...held, used: true } },
  }

  it("are saved and read back", () => {
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.kitchen).toEqual(state.kitchen)
    expect(read.ok && read.state.trays).toEqual(state.trays)
    const washed = { ...state, trays: {}, kitchen: { opensOn: 1, rack: 2 } }
    const again = readSave(writeSave(washed))
    expect(again.ok && again.state.kitchen).toEqual(washed.kitchen)
  })

  it("are never more than there are, nor in two places", () => {
    const { kitchen } = state
    const wrong: Partial<GameState>[] = [
      { kitchen: { ...kitchen!, sink: IDS.length } },
      {
        kitchen: { ...kitchen!, eaten: { [FIRST]: { room: ROOM, until: 1 } } },
      },
      { kitchen: { opensOn: 1, work: 3 } },
      { kitchen: { opensOn: 1, rack: 0 } },
      { kitchen: { opensOn: 1, sink: 1, rack: IDS.length } },
      { kitchen: { opensOn: 1, sink: 1, work: breakfast.washing.workSteps } },
      { trays: { [FIRST]: { ...held, used: true, toast: "good", since: 1 } } },
      {
        kitchen: {
          ...kitchen!,
          eaten: { [IDS[1]]: { room: ROOM, until: NOW + breakfast.eats + 5 } },
        },
      },
    ]
    for (const change of wrong)
      expect(stateOf({ ...state, ...change }, world)).toBeNull()
  })

  it("keep a room from being ready only if they lie in there", () => {
    const inRoom = world.guestRooms["room-1"].guestDestination
    const clean = wrongIn(world, { ...start }, "room-1")
    const lying = { kind: "floor", ...inRoom, used: true } as const
    const dirty = { ...start, trays: { [FIRST]: lying } }
    expect(clean).toBeNull()
    expect(wrongIn(world, dirty, "room-1")).toBe("floor")
    expect(litterIn(world, dirty, "room-1")).toHaveLength(1)
  })
})

it("never loses or doubles a tray, whatever two players do in the kitchen", () => {
  const places = (["trays", "toaster", "cooker", "sink", "rack"] as const).map(
    by,
  )
  let state = inKitchen({ ann: places[0], bob: places[1] })
  let random = 7
  const draw = (max: number) => {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0
    return Math.floor((random / 2 ** 32) * max)
  }
  for (let i = 0; i < 1500; i += 1) {
    if (i % 7 === 0)
      state = {
        ...state,
        players: state.players.map((player) => {
          const { workIn: _, ...idle } = player
          void _
          return { ...idle, place: places[draw(places.length)] }
        }),
      }
    const inputs = { ann: [PRESS, HOLD][draw(2)], bob: [PRESS, HOLD][draw(2)] }
    state = step(state, inputs)
    expect(countAll(state)).toBe(IDS.length)
  }
})
