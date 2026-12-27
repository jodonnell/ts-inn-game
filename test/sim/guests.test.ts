import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import {
  box,
  middleOf,
  roomAt,
  type Door,
  type FixturePlan,
  type Place,
  type Point,
  type RoomPlan,
  type World,
} from "@/src/sim/world"
import { quietInn as realInn } from "../quietInn"
import { frozenTick } from "./frozen"
import { heardOut } from "./heard"
import { lyingOnly } from "./lying"
// One room between the desk and all others, for steps that are easy to count
import { innBefore as innWorld } from "./oldHallway"
import { inRoom, isInBedOf } from "../places"
import { atEase, wornOut } from "./tired"
import { dusted } from "../dusted"
import { buildWorld } from "@/src/sim/buildWorld"
import { TAP, withLowFire } from "./states"

const { desk, guestRooms } = innWorld
const { "room-3": one, "room-1": two } = guestRooms

/** On the way from the desk to room 3, which is made up. */
const gus: Guest = {
  id: "gus",
  // So it is known already when they leave
  wasHere: true,
  look: 1,
  personality: "ordinary",
  cameOn: 0,
  checksOut: 1,
  ...{ trait: "ordinary", purpose: "rest", ...wornOut, ...atEase },
  place: desk,
  plan: "walk",
  room: "room-3",

  moved: false,
  wrong: null,
  looked: 0,
  wet: false,
  sinceMud: 0,
  waited: 0,
  unanswered: 0,
}

/** A player in the hallway and one in room 3, who both do nothing. */
const gameOf = (guests: Guest[], change: Partial<GameState> = {}) =>
  withLowFire({
    ...createGame(innWorld, { seed: 1, players: [] }),
    ...dusted(innWorld),
    players: [
      { id: "ann", place: one.hallwayEntrance },
      { id: "bob", place: one.guestDestination },
    ],
    guests,
    ...change,
  })

const after = (
  steps: number,
  start: GameState,
  world: World = innWorld,
  config = CONFIG,
) => {
  let state = start
  for (let i = 0; i < steps; i += 1) {
    state = frozenTick(world, state, {}, config)
  }
  return state
}

const { rooms } = innWorld
const { hallway } = rooms
/** The same inn with the bed that nobody has made in room 3, not room 1. */
const unmadeInOne: World = {
  ...innWorld,
  rooms: {
    ...rooms,
    "room-3": { ...rooms["room-3"], fixtures: rooms["room-1"].fixtures },
    "room-1": { ...rooms["room-1"], fixtures: rooms["room-3"].fixtures },
  },
}

/** So far from the hallway's top left corner. */
const hall = (x: number, y: number): Place =>
  inRoom("hallway", { x, y }, innWorld)
/** Behind the desk, so far along the inn. */
const belowDesk = (x: number): Place => ({ x, y: hallway.y + 28800 })
/** So far along the hallway, from its left. */
const along = (x: number) => hallway.x + x

/** How many steps one takes from inside the door of room 3 to where they settle */
const INSIDE = Math.ceil(
  Math.hypot(
    one.guestDestination.x - one.interiorEntrance.x,
    one.guestDestination.y - one.interiorEntrance.y,
  ) / CONFIG.guestSpeed,
)

describe("a guest with a room", () => {
  const placeAfter = (steps: number, guest = gus, config = CONFIG) =>
    after(steps, gameOf([guest]), innWorld, config).guests[0].place

  it("walks straight to its door, through it, and to their spot inside", () => {
    expect(placeAfter(1)).toEqual({ ...desk, x: along(54000) })
    expect(placeAfter(103)).toEqual(hall(13200, 25600))
    expect(placeAfter(104)).toEqual(one.interiorEntrance)
    // From the door in the front wall straight to their spot
    const { x, y } = one.guestDestination
    const left = Array.from({ length: INSIDE + 1 }, (_, i) => {
      const at = placeAfter(104 + i)
      return Math.hypot(at.x - x, at.y - y)
    })
    expect(left).toEqual(left.toSorted((a, b) => b - a))
    left.slice(1).forEach((far, i) => {
      const step = Math.min(CONFIG.guestSpeed, left[i])
      expect(Math.abs(left[i] - far - step)).toBeLessThan(2)
    })
    expect(left.at(-2)).toBeGreaterThan(0)
    expect(placeAfter(104 + INSIDE)).toEqual(one.guestDestination)
  })

  it("goes to bed once they have settled in", () => {
    const { plan, doing, place } = after(300, gameOf([gus])).guests[0]
    expect({ plan, doing }).toEqual({ plan: "stay", doing: "sleeping" })
    expect(place).toSatisfy(isInBedOf("room-3", innWorld))
  })

  it("goes at the speed in the config, in whole units at any angle", () => {
    const aside = { ...gus, place: hall(12800 + 3000, 25600 + 4000) }
    expect(placeAfter(1, aside)).toEqual(hall(15560, 29280))
    const fast = { ...CONFIG, guestSpeed: 1001 }
    expect(placeAfter(1, aside, fast)).toEqual(hall(15199, 28799))
  })
})

describe("a guest without a room", () => {
  it("waits where they are, once told to", () => {
    const told = { waited: null, answer: "told" } as const
    const guests: Guest[] = [{ ...gus, plan: "wait", room: null, ...told }]
    const start = gameOf(guests)
    expect(after(200, start)).toEqual({ ...start, step: 200 })
    expect(after(1, start).guests).toBe(guests)
  })
})

/** The state after a step with these inputs. */
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(innWorld, state, inputs)

describe("a guest someone is talking to", () => {
  it("stands still from the step of the tap until the talk ends", () => {
    const start = gameOf([{ ...gus, place: hall(20000, 25600) }], {
      players: [
        { id: "ann", place: hall(18000, 25600) },
        { id: "bob", place: one.guestDestination },
      ],
    })
    const tapped = step(start, { ann: TAP })
    expect(tapped.players[0].talk?.guest).toBe("gus")
    const ended = heardOut(innWorld, tapped, "ann")
    const talking = after(ended.step - tapped.step - 1, tapped)
    expect(talking.guests).toBe(start.guests)
    expect(talking.players[0].talk).toBe(tapped.players[0].talk)
    expect(ended.players[0].talk).toBeUndefined()
    expect(ended.guests[0].place).toEqual(hall(19600, 25600))
  })
})

/** Every plan a guest has over some steps, with the step it started on. */
const plansOver = (steps: number, start: GameState, world = innWorld) => {
  const plans: [number, string][] = []
  let state = start
  for (let i = 0; i <= steps; i += 1) {
    const { plan } = state.guests[0]
    if (plan !== plans.at(-1)?.[1]) plans.push([state.step, plan])
    state = frozenTick(world, state)
  }
  return plans
}

/** Nothing is wrong in any room, but for what is said. */
const madeUp = ({
  undone = [],
  lying = [],
}: { undone?: string[]; lying?: string[] } = {}) => ({
  fixtures: Object.fromEntries(
    ["bed-3", "bed-1"].map((id) => [
      id,
      { done: !undone.includes(id), work: 0 },
    ]),
  ),
  litter: lyingOnly(
    createGame(innWorld, { seed: 1, players: [] }).litter,
    (id) => lying.includes(id),
  ),
})

describe("a guest inspecting their room", () => {
  const gusInTwo: Guest = { ...gus, room: "room-1" }
  const looking: Guest = {
    ...gusInTwo,
    place: two.guestDestination,
    plan: "inspect",
  }
  const settled: Guest = {
    ...looking,
    plan: "stay",
    // From now on they are in there.
    restless: { ...gus.restless, at: expect.any(Number) as number },
  }

  it("stays if it is ready, whatever the other room needs", () => {
    const lying = rooms["room-1"].litter.map(({ id }) => id)
    const start = gameOf([gus], madeUp({ undone: ["bed-1"], lying }))
    expect(plansOver(400, start)).toEqual([
      [0, "walk"],
      [104 + INSIDE, "inspect"],
      [105 + INSIDE, "stay"],
    ])
    expect(after(400, start).guests[0].doing).toBe("sleeping")
  })

  it("goes back to the desk after 3.6 seconds if it isn't, and complains", () => {
    const start = gameOf([gusInTwo])
    expect(plansOver(400, start)).toEqual([
      [0, "walk"],
      [56, "inspect"],
      [128, "return"],
      [184, "complain"],
    ])
    expect(after(128, start).guests[0].place).toEqual(two.guestDestination)
    expect(after(144, start).guests[0].place).toEqual(two.hallwayEntrance)
    expect(after(184, start).guests[0]).toStrictEqual({
      ...gusInTwo,
      plan: "complain",
      wrong: "both",
    })
    // They keep the room and its key until they are given another. Two players are there.
    const impatiently = Math.ceil(216 * (1 + CONFIG.forTwo.waitsFaster / 100))
    expect(after(400, start).guests[0]).toStrictEqual({
      ...gusInTwo,
      plan: "complain",
      wrong: "both",
      ...{ waited: impatiently, kept: impatiently },
    })
  })

  it.each<[string, Parameters<typeof madeUp>[0]]>([
    ["an unmade bed", { undone: ["bed-1"] }],
    ["something on its floor", { lying: ["room-1-tray"] }],
  ])("goes back to the desk from %s just like that", (_, wrong) => {
    const start = gameOf([gusInTwo], madeUp(wrong))
    expect(plansOver(400, start)).toEqual([
      [0, "walk"],
      [56, "inspect"],
      [128, "return"],
      [184, "complain"],
    ])
    // But they settle in if it is put right in time.
    const late = { ...after(71, gameOf([looking], madeUp(wrong))), ...madeUp() }
    expect(after(1, late).guests[0]).toStrictEqual(settled)
  })

  it("stays if it is made up within those seconds", () => {
    const start = gameOf([looking])
    const late = { ...after(71, start), ...madeUp() }
    expect(late.guests[0].plan).toBe("inspect")
    expect(after(1, late).guests[0]).toStrictEqual(settled)
    expect(after(300, late).guests[0].plan).toBe("stay")
  })

  it("stays if the bed is made in the very last step of them", () => {
    const work = innWorld.rooms["room-1"].fixtures[0].workSteps - 1
    const beside = inRoom("room-1", { x: 44500, y: 30400 }, innWorld)
    const start = gameOf([{ ...looking, looked: 71 }], {
      players: [{ id: "ann", place: beside, workIn: 0 }],
      ...madeUp(),
      fixtures: { ...madeUp().fixtures, "bed-1": { done: false, work } },
    })
    const next = step(start, { ann: { ...NO_INPUT, interactHeld: true } })
    expect(next.fixtures["bed-1"].done).toBe(true)
    expect(next.guests[0].plan).toBe("stay")
    expect(step(start).guests[0].plan).toBe("return")
  })

  it("complains even if it is made up while they walk back", () => {
    const start = { ...after(73, gameOf([looking])), ...madeUp() }
    expect(start.guests[0].plan).toBe("return")
    expect(after(200, start).guests[0].plan).toBe("complain")
  })

  it.each<[Parameters<typeof madeUp>[0], Guest["wrong"]]>([
    [{ undone: ["bed-1"] }, "bed"],
    [{ lying: ["room-1-tray"] }, "floor"],
    [{ undone: ["bed-1"], lying: ["room-1-tray"] }, "both"],
  ])(
    "keeps in mind what was wrong as they gave up, whatever is done then: %#",
    (wrong, seen) => {
      const start = after(71, gameOf([looking], madeUp(wrong)))
      expect(start.guests[0]).toMatchObject({ plan: "inspect", wrong: null })
      const left = after(1, start)
      expect(left.guests[0]).toMatchObject({ plan: "return", wrong: seen })
      const back = after(100, { ...left, ...madeUp() }).guests[0]
      expect(back).toMatchObject({ plan: "complain", wrong: seen })
    },
  )

  it("has how long they look in the config", () => {
    const config = { ...CONFIG, inspectSteps: 2 }
    const planAfter = (steps: number) =>
      after(steps, gameOf([looking]), innWorld, config).guests[0].plan
    expect([planAfter(1), planAfter(2)]).toEqual(["inspect", "return"])
  })

  it("goes by the bed of their own room, whatever it is called", () => {
    const last = (guest: Guest) =>
      plansOver(
        400,
        gameOf([guest], madeUp({ undone: ["bed-1"] })),
        unmadeInOne,
      ).at(-1)?.[1]
    expect([last(gus), last(gusInTwo)]).toEqual(["complain", "stay"])
  })

  it("isn't stopped by someone talking to them, though they then wait", () => {
    const talk = { guest: "gus", line: "reassigned", since: 0 } as const
    const players = [{ id: "ann", place: two.guestDestination, talk }]
    const later = after(90, gameOf([looking], { players }))
    expect(later.guests[0]).toStrictEqual({
      ...{ ...looking, plan: "return", wrong: "both" },
    })
    const ended = heardOut(innWorld, later, "ann")
    expect(ended.guests[0].place).toEqual({
      ...looking.place,
      y: rooms["room-1"].y + 35600,
    })
  })
})

describe("two guests at the desk", () => {
  const pat: Guest = { ...gus, id: "pat", room: "room-3" }
  /** On the desk's row, so far along the inn. */
  const returning = (guest: Guest, x: number): Guest => ({
    ...guest,
    plan: "return",
    place: { x, y: desk.y },
  })
  const beside = { ...desk, x: desk.x + CONFIG.guestSize }
  const placesIn = (state: GameState) => state.guests.map(({ place }) => place)

  it.each<Guest["plan"]>(["wait", "complain"])(
    "stand side by side when one is there with the plan to %s",
    (plan) => {
      const room = plan === "wait" ? null : "room-1"
      const there: Guest = { ...gus, plan, room, place: desk }
      for (const guests of [
        [there, returning(pat, along(48000))],
        [returning(pat, along(48000)), there],
      ]) {
        const later = after(50, gameOf(guests))
        const places = later.guests.map(({ id, place }) => [id, place])
        expect(Object.fromEntries(places)).toEqual({ gus: desk, pat: beside })
        expect(later.guests.find(({ id }) => id === "pat")?.plan).toBe(
          "complain",
        )
      }
    },
  )

  it("stand side by side when they come back on the same step", () => {
    const both = [returning(gus, along(54000)), returning(pat, along(54000))]
    expect(placesIn(after(1, gameOf(both)))[0]).toEqual(desk)
    const later = after(20, gameOf(both))
    expect(placesIn(later)).toEqual([desk, beside])
    expect(later.guests.map(({ plan }) => plan)).toEqual([
      "complain",
      "complain",
    ])
    // So a player alone can talk to either.
    const tapFrom = (x: number) => {
      const ann = { id: "ann", place: belowDesk(x) }
      return step({ ...later, players: [ann] }, { ann: TAP }).players[0].talk
    }
    expect(tapFrom(desk.x)?.guest).toBe("gus")
    expect(tapFrom(beside.x)?.guest).toBe("pat")
  })

  it("stand side by side while one there is still talking about a new key", () => {
    const ann = { id: "ann", place: belowDesk(desk.x) }
    const start = gameOf(
      [
        { ...gus, plan: "complain", room: "room-1", place: desk },
        returning({ ...pat, room: "room-5" }, along(48000)),
      ],
      {
        keys: {
          "room-3": { kind: "player", id: "ann" },
          "room-1": { kind: "guest", id: "gus" },
        },
        players: [ann],
      },
    )
    const given = step(start, { ann: TAP })
    expect(given.guests[0]).toMatchObject({ plan: "walk", place: desk })
    const later = after(50, given)
    expect(placesIn(later)).toEqual([desk, beside])
    expect(later.guests[1].plan).toBe("complain")
  })

  it("go on past a spot they are exactly on, to a free one nearer", () => {
    const later = after(1, gameOf([returning(pat, beside.x)]))
    expect(later.guests[0]).toMatchObject({
      plan: "return",
      place: { x: beside.x - 400 },
    })
    expect(after(1, gameOf([returning(pat, desk.x)])).guests[0]).toMatchObject({
      plan: "complain",
      place: desk,
    })
  })

  it("don't give up a spot that someone else only walks over", () => {
    const there: Guest = { ...gus, id: "cat", plan: "complain", place: desk }
    const passing: Guest = { ...gus, plan: "walk", place: beside }
    const third = beside.x + CONFIG.guestSize
    const start = gameOf([there, returning(pat, third + 200), passing])
    expect(after(1, start).guests[1]).toMatchObject({
      plan: "return",
      place: { x: third - 200 },
    })
    expect(after(20, start).guests[1]).toMatchObject({
      plan: "complain",
      place: beside,
    })
  })

  it("take the spot of one who has left it", () => {
    const left: Guest = { ...gus, plan: "walk", place: desk }
    const later = after(50, gameOf([left, returning(pat, along(48000))]))
    expect(later.guests[1].place).toEqual(desk)
  })
})

/** Only so much mud on their shoes, from the rain. */
const WET = { wet: true, mudLeft: CONFIG.mudPatches }

describe("mud from a guest", () => {
  const { mudEvery, mudPatch, mudPatches, guestSpeed } = CONFIG
  const wetGus: Guest = { ...gus, ...WET }
  /** The steps they take from one patch to the next. */
  const between = Math.ceil(mudEvery / guestSpeed)

  it("is left as they walk through the room with the desk, around their feet, until it is used up", () => {
    const start = gameOf([wetGus])
    expect(after(between - 1, start).mud).toBe(start.mud)
    const first = after(between, start).mud
    const { width, height } = mudPatch
    const patchAt = (far: number) => ({
      id: expect.any(String) as string,
      ...{ x: desk.x - far + mudPatch.x, y: desk.y + mudPatch.y },
      ...{ width, height, work: 0 },
    })
    expect(first).toEqual([patchAt(mudEvery)])
    expect(after(between + 1, start).mud).toEqual(first)
    const last = after(400, start)
    expect(last.mud).toEqual(
      Array.from({ length: mudPatches }, (_, i) => patchAt((i + 1) * mudEvery)),
    )
    expect(last.guests[0]).not.toHaveProperty("mudLeft")
  })

  it("comes only from one who still has some on their shoes", () => {
    const pat = { ...gus, id: "pat", room: "room-1" }
    expect(after(400, gameOf([gus, { ...pat, wet: true }])).mud).toEqual([])
    expect(after(400, gameOf([wetGus, pat])).mud).toHaveLength(mudPatches)
  })

  it("isn't left on the way back", () => {
    const { mud, guests } = after(500, gameOf([wetGus]), unmadeInOne)
    expect(guests[0].plan).toBe("complain")
    expect(mud).toHaveLength(mudPatches)
  })

  it("lies where they were at that distance, between two steps", () => {
    const start = gameOf([
      { ...wetGus, place: hall(22400, 32800), sinceMud: 100 },
    ])
    const { guests, mud } = after(between, start)
    expect(mud).toHaveLength(1)
    // Along a slope of 3 to 4
    const far = mudEvery - 100
    const spot = hall(
      22400 - 0.8 * far + mudPatch.x,
      32800 - 0.6 * far + mudPatch.y,
    )
    expect(Math.abs(mud[0].x - spot.x)).toBeLessThanOrEqual(2)
    expect(Math.abs(mud[0].y - spot.y)).toBeLessThanOrEqual(2)
    expect(guests[0].sinceMud).toBe(100)
  })

  it("counts only what they walk in a short last step", () => {
    const start = gameOf([
      { ...wetGus, place: hall(12800 + mudEvery + 100, 25600) },
    ])
    const { guests, mud } = after(between + 1, start)
    expect(guests[0].place).toEqual(one.interiorEntrance)
    expect(mud).toHaveLength(1)
    expect(guests[0].sinceMud).toBe(100)
  })

  it("stops while someone talks to them", () => {
    const talk = { guest: "gus", line: "assigned", since: 0 } as const
    // Beside them, so they stay in earshot.
    const players = [{ id: "ann", place: wetGus.place, talk }]
    expect(after(50, gameOf([wetGus], { players })).mud).toEqual([])
  })

  it("has an id of its own, with two guests and some already cleaned", () => {
    // Ahead by as much as a patch is wide, so that neither's lies over the other's
    const place = { ...desk, x: desk.x - mudPatch.width }
    const pat = { ...wetGus, id: "pat", room: "room-1", place }
    let state = gameOf([wetGus, pat])
    const ids: string[] = []
    for (let i = 0; i < 300; i += 1) {
      state = step(state)
      ids.push(...state.mud.map(({ id }) => id))
      // Someone cleans all of it at once.
      state = { ...state, mud: [] }
    }
    expect(ids.length).toBeGreaterThan(mudPatches)
    const others = Object.keys(state.fixtures)
    const all = new Set([...ids, ...others])
    expect(all.size).toBe(ids.length + others.length)
  })

  it("is added after what is there, which keeps its work", () => {
    const old = {
      ...{ ...desk, width: 2400, height: 1200 },
      id: "old",
      work: 30,
    }
    const { mud } = after(between, gameOf([wetGus], { mud: [old] }))
    expect(mud).toHaveLength(2)
    // A bit of it is lost in each step in which nobody goes on.
    expect(mud[0]).toEqual({ ...old, work: old.work - between })
  })

  it("has its distance, size and offset in the config", () => {
    const mudPatch = { x: -10, y: -20, width: 30, height: 40 }
    const config = { ...CONFIG, mudEvery: 600, mudPatch }
    const { mud } = after(3, gameOf([wetGus]), innWorld, config)
    expect(mud).toMatchObject([
      { ...hall(53790, 25580), width: 30, height: 40 },
      { ...hall(53190, 25580), width: 30, height: 40 },
    ])
  })
})

/** Holding the key of a room, ann stands between the desk and the spot beside. */
const withKey = (room: string, state: GameState): GameState => ({
  ...state,
  keys: { ...state.keys, [room]: { kind: "player", id: "ann" } },
  players: [
    { id: "ann", place: belowDesk(desk.x) },
    { id: "bob", place: one.guestDestination },
  ],
})

describe("a guest moved to another room", () => {
  const complaining: Guest = { ...gus, plan: "complain", room: "room-1" }
  const gusHasTwo = { kind: "guest", id: "gus" } as const

  it("walks there from the desk, and stays", () => {
    const keys = { "room-3": "rack", "room-1": gusHasTwo } as const
    const start = withKey("room-3", gameOf([complaining], { keys }))
    const given = step(start, { ann: TAP })
    expect(given.guests[0]).toStrictEqual({
      ...gus,
      room: "room-3",
      moved: true,
    })
    const ended = heardOut(innWorld, given, "ann")
    const { place, ...settled } = after(200, ended).guests[0]
    expect(place).toSatisfy(isInBedOf("room-3", innWorld))
    const { place: _, ...asBefore } = gus
    void _
    expect(settled).toStrictEqual({
      ...asBefore,
      plan: "stay",
      moved: true,
      ...{ doing: "sleeping", abed: true },
      tired: {
        ...{ ...gus.tired, isFalling: true },
        at: expect.any(Number) as unknown,
      },
      restless: {
        ...{ at: expect.any(Number) as unknown, rises: gus.restless.rises },
        level: expect.any(Number) as unknown,
      },
    })
  })

  it("comes back again if that one isn't ready either", () => {
    const keys = { "room-3": gusHasTwo, "room-1": "rack" } as const
    const inOne: Guest = { ...complaining, room: "room-3" }
    const start = withKey("room-1", gameOf([inOne], { keys }))
    const moved = heardOut(innWorld, step(start, { ann: TAP }), "ann")
    expect(plansOver(400, moved).map(([, plan]) => plan)).toEqual([
      "walk",
      "inspect",
      "return",
      "complain",
    ])
    const again = withKey("room-3", after(400, moved))
    const back = heardOut(innWorld, step(again, { ann: TAP }), "ann")
    expect(back.keys).toEqual({ "room-3": gusHasTwo, "room-1": "rack" })
    const [settled] = after(200, back).guests
    expect(settled).toMatchObject({ plan: "stay", doing: "sleeping" })
    expect(settled.place).toSatisfy(isInBedOf("room-3", innWorld))
  })

  it("leaves the room they are in by its door", () => {
    const inTwo: Guest = { ...gus, place: two.guestDestination }
    const start = gameOf([inTwo])
    expect(after(16, start).guests[0].place).toEqual(two.hallwayEntrance)
    // 16 steps out, 64 along the hallway, and then in.
    expect(after(79 + INSIDE, start).guests[0].plan).toBe("walk")
    expect(after(80 + INSIDE, start).guests[0]).toMatchObject({
      plan: "inspect",
      place: one.guestDestination,
    })
  })
})

describe("two guests at once", () => {
  it("walk to their own rooms, and one comes back while the other stays", () => {
    const pat: Guest = { ...gus, id: "pat", room: "room-1", ...WET }
    const start = gameOf([gus, pat])
    const early = after(64, start).guests
    expect(early.map(({ plan }) => plan)).toEqual(["walk", "inspect"])
    const { guests, mud } = after(400, start)
    expect(guests).toMatchObject([
      { plan: "stay", doing: "sleeping" },
      { plan: "complain", place: desk },
    ])
    expect(guests[0].place).toSatisfy(isInBedOf("room-3", innWorld))
    // As much as there is on the way to the door of room 1
    const far = desk.x - two.hallwayEntrance.x
    expect(mud).toHaveLength(
      Math.min(CONFIG.mudPatches, Math.floor(far / CONFIG.mudEvery)),
    )
  })

  it("can be helped by two players at once, one complaining and one new", () => {
    const beside = { ...desk, x: desk.x + CONFIG.guestSize }
    const { wasHere: _, ...another } = gus
    void _
    const pat: Guest = {
      ...another,
      id: "pat",
      plan: "wait",
      room: null,
      place: desk,
    }
    const complaining: Guest = {
      ...gus,
      plan: "complain",
      room: "room-1",
      place: beside,
    }
    const start = gameOf([pat, complaining], {
      keys: {
        "room-3": { kind: "player", id: "bob" },
        "room-1": { kind: "guest", id: "gus" },
      },
      players: [
        { id: "ann", place: belowDesk(desk.x) },
        { id: "bob", place: belowDesk(beside.x) },
      ],
    })
    const next = step(start, { ann: TAP, bob: TAP })
    expect(next.players.map(({ talk }) => talk)).toEqual([
      { guest: "pat", line: "needsRoomByDay", since: next.step },
      { guest: "gus", line: "reassigned", since: next.step },
    ])
    const ended = heardOut(innWorld, next, "bob")
    const later = after(200, ended)
    expect(later.guests).toMatchObject([
      { id: "pat", plan: "wait", place: desk },
      { id: "gus", plan: "stay", doing: "sleeping" },
    ])
    expect(later.guests[1].place).toSatisfy(isInBedOf("room-3", innWorld))
  })
})

describe("a guest whose room is further than through one door", () => {
  const door = (room: string, marker: string): Door => ({
    ...box(0, 0, 1, 1),
    to: { room, marker },
  })
  const roomWith = (
    at: Point,
    markers: Record<string, Point>,
    doors: Door[],
    fixtures: FixturePlan[] = [],
  ): RoomPlan => ({
    ...{ at, width: 20, height: 20, walls: [], furniture: [], floors: [] },
    ...{ windows: [], lamps: [], markers, doors, fixtures },
  })
  /**
   * The front room leads to the hall, which leads to the den. There is a longer
   * way around through the cellar, and the attic leads nowhere.
   */
  const world = buildWorld({
    rooms: {
      front: roomWith(
        { x: 0, y: 0 },
        {
          desk: { x: 5, y: 10 },
          "by-cellar": { x: 5, y: 12 },
          "by-hall": { x: 8, y: 10 },
        },
        [door("cellar", "by-front"), door("hall", "by-front")],
      ),
      cellar: roomWith(
        { x: 20, y: 0 },
        { "by-front": { x: 2, y: 2 }, "by-hall": { x: 4, y: 2 } },
        [door("front", "by-cellar"), door("hall", "by-cellar")],
      ),
      attic: roomWith({ x: 40, y: 0 }, { "by-hall": { x: 2, y: 2 } }, [
        door("hall", "by-attic"),
      ]),
      hall: roomWith(
        { x: 0, y: 20 },
        {
          "by-front": { x: 2, y: 5 },
          "by-cellar": { x: 2, y: 9 },
          "by-attic": { x: 4, y: 5 },
          "by-den": { x: 10, y: 5 },
        },
        [
          door("attic", "by-hall"),
          door("cellar", "by-hall"),
          door("front", "by-hall"),
          door("den", "by-hall"),
        ],
      ),
      den: roomWith(
        { x: 20, y: 20 },
        { "by-hall": { x: 3, y: 3 }, middle: { x: 3, y: 6 } },
        [door("hall", "by-den")],
        [
          {
            ...box(8, 8, 1, 1),
            ...{ id: "cot", type: "bed", seconds: 4, startsDone: false },
          },
        ],
      ),
    },
    playerStarts: [{ room: "attic", marker: "by-hall" }],
    desk: { room: "front", marker: "desk" },
    guestRooms: {
      den: {
        hallwayEntrance: { room: "hall", marker: "by-den" },
        interiorEntrance: "by-hall",
        guestDestination: "middle",
        keySlot: { ...box(6, 8, 1, 1), room: "front", label: "1" },
      },
    },
  })
  const start: GameState = {
    ...createGame(world, { seed: 1, players: ["ann"] }),
    guests: [{ ...gus, place: world.desk, room: "den", ...WET, hallMud: 50 }],
  }
  /** Where they come into each room, over so many steps. */
  const arrivals = (steps: number) => {
    const places = [start.guests[0].place]
    let state = start
    for (let i = 0; i < steps; i += 1) {
      state = frozenTick(world, state, {})
      const { place } = state.guests[0]
      const was = roomAt(world, places.at(-1)!)
      if (roomAt(world, place) !== was) places.push(place)
    }
    return places.slice(1)
  }
  const { markers } = world.rooms.hall

  it("goes the shortest way through every room between, and back by it", () => {
    // 3 tiles in the front room, 8 in the hall and 3 in the den
    expect(plansOver(400, start, world)).toEqual([
      [0, "walk"],
      [112, "inspect"],
      [184, "return"],
      [296, "complain"],
    ])
    expect(arrivals(400)).toEqual([
      markers["by-front"],
      world.guestRooms.den.interiorEntrance,
      markers["by-den"],
      world.rooms.front.markers["by-hall"],
    ])
    expect(after(400, start, world).guests[0].place).toEqual(world.desk)
  })

  it("leaves mud in the room with the desk, and seldom one patch in the next", () => {
    const { mud } = after(400, start, world)
    const muddy = mud.map((each) => roomAt(world, middleOf(each)))
    expect(muddy).toEqual(["front", "hall"])
  })

  it("stays where they are if no way leads there", () => {
    const { hall } = world.rooms
    const shut: World = {
      ...world,
      rooms: { ...world.rooms, hall: { ...hall, doors: [] } },
    }
    expect(after(200, start, shut).guests[0]).toMatchObject({
      plan: "walk",
      place: world.desk,
    })
  })
})

/** At 400 units a step, until they step into the room. */
describe("a wet guest's whole trip", () => {
  it.each<[string, string[]]>([
    [
      "room-3",
      [
        "0: walk in hallway",
        "103: walk in room-3",
        `${103 + INSIDE}: inspect in room-3`,
        `${104 + INSIDE}: stay in room-3`,
      ],
    ],
    [
      "room-1",
      [
        "0: walk in hallway",
        "39: walk in room-1",
        "55: inspect in room-1",
        "115: return in room-1",
        "131: return in hallway",
        "171: complain in hallway",
      ],
    ],
  ])("to %s", (room, expected) => {
    let state = gameOf([{ ...gus, room, ...WET }])
    // They look at what isn't ready for 3 seconds.
    const config = { ...CONFIG, inspectSteps: 60 }
    const changes: string[] = []
    let before = ""
    for (let step = 0; step < 300; step += 1) {
      state = frozenTick(innWorld, state, {}, config)
      const { place, plan } = state.guests[0]
      const now = `${plan} in ${roomAt(innWorld, place)}`
      if (now !== before) changes.push(`${step}: ${now}`)
      before = now
    }
    expect(changes).toEqual(expected)
  })
})

describe("a guest who comes to a door", () => {
  const inn = realInn
  const start = (doors: GameState["doors"] = {}): GameState => {
    const game = createGame(inn, { seed: 1, players: [] })
    return {
      ...game,
      doors: { ...game.doors, ...doors },
      guests: [{ ...gus, place: inn.desk }],
    }
  }
  /** What happens to the doors, and where the guest ends, in so many steps. */
  const trip = (state: GameState, steps = 400) => {
    const changes: string[] = []
    for (let i = 0; i < steps; i += 1) {
      const next = frozenTick(inn, state, {})
      for (const [id, open] of Object.entries(next.doors)) {
        if (open !== state.doors[id])
          changes.push(`${id} ${open ? "opens" : "closes"}`)
      }
      state = next
    }
    return { changes, guest: state.guests[0] }
  }

  it("opens it if it is closed, goes through, and shuts it behind them", () => {
    const { changes, guest } = trip(start())
    expect(changes).toEqual([
      "hallway/lobby opens",
      "hallway/lobby closes",
      "hallway/room-3 opens",
      "hallway/room-3 closes",
    ])
    expect(guest).toMatchObject({ plan: "stay", doing: "sleeping" })
    expect(guest.place).toSatisfy(isInBedOf("room-3", inn))
  })

  it("goes through it and leaves it open if it is open", () => {
    const open = { "hallway/lobby": true, "hallway/room-3": true }
    const { changes, guest } = trip(start(open))
    expect(changes).toEqual([])
    expect(guest).toMatchObject({ plan: "stay" })
  })

  it("never goes through it closed, and only through its doorway", () => {
    let state = start()
    for (let i = 0; i < 400; i += 1) {
      state = frozenTick(inn, state, {})
      const [{ place }] = state.guests
      const room = inn.rooms[roomAt(inn, place)]
      const isOnFloor = room.floors.some(
        (floor) =>
          place.x >= floor.x &&
          place.x <= floor.x + floor.width &&
          place.y >= floor.y &&
          place.y <= floor.y + floor.height,
      )
      const doorway = room.doors.find(
        ({ doorway }) =>
          doorway &&
          place.x >= doorway.x &&
          place.x <= doorway.x + doorway.width &&
          place.y >= doorway.y &&
          place.y <= doorway.y + doorway.height,
      )
      expect(isOnFloor || (doorway && state.doors[doorway.id])).toBe(true)
    }
  })

  it("waits to shut it until nobody stands in it", () => {
    // Bob stands in the lobby's doorway, in the way.
    const { doorway } = inn.rooms.hallway.doors.find(
      ({ id }) => id === "hallway/lobby",
    )!
    const inIt = middleOf(doorway!)
    const state = { ...start(), players: [{ id: "bob", place: inIt }] }
    const { changes, guest } = trip(state, 150)
    expect(changes).toEqual(["hallway/lobby opens"])
    expect(guest).toMatchObject({
      plan: "walk",
      place: inn.rooms.hallway.markers["lobby-door"],
    })
    // Once he goes, they shut it and go on.
    const gone = trip(
      { ...state, players: [{ id: "bob", place: inn.desk }] },
      400,
    )
    expect(gone.changes.slice(0, 2)).toEqual([
      "hallway/lobby opens",
      "hallway/lobby closes",
    ])
    expect(gone.guest).toMatchObject({ plan: "stay" })
  })

  it("opens it again if someone shuts it before they are through", () => {
    let state = start()
    let shut = false
    for (let i = 0; i < 400; i += 1) {
      state = frozenTick(inn, state, {})
      // The step it opens, somebody shuts it again: once.
      if (!shut && state.doors["hallway/lobby"]) {
        shut = true
        state = { ...state, doors: { ...state.doors, "hallway/lobby": false } }
      }
    }
    expect(state.guests[0]).toMatchObject({ plan: "stay" })
    expect(state.doors).toMatchObject({
      "hallway/lobby": false,
      "hallway/room-3": false,
    })
  })
})
