import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { wayToBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { doorOf } from "@/src/sim/doors"
import { DOOR_REMARKS } from "@/src/sim/passingBy"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, HOUR, until } from "./saturday"
import {
  asleepSince,
  asleepUntil,
  atEase,
  awakeSince,
  onlyResting,
  outOfBed,
} from "./tired"
import { PRESS, guestOf } from "./states"
import { busyMorning } from "./busyMorning"

const ROOM = "room-3"
const ID = "pat"
const { hallwayEntrance, interiorEntrance, guestDestination } =
  world.guestRooms[ROOM]
const IN = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
const OUT = -IN as -1 | 1
const DOOR = doorOf(world, ROOM)!
/** Out of the way of all of it. */
const FAR = world.desk
const LONG = CONFIG.leftOpenSteps
const NOON = 12 * HOUR
const game = busyMorning(world, { seed: 1, players: ["ann"] })
const BED = wayToBed(world, game.doors, ROOM, guestDestination, CONFIG)!
const READS = { doing: "reading", place: BED.down } as const

type Places = Readonly<Record<string, Place>>

/** At noon, with this guest alone in the inn, their door open unless it says otherwise. */
const gameWith = (
  places: Places,
  change: Partial<Guest> = READS,
  isOpen = true,
): GameState => {
  const {
    doing: _,
    craving: __,
    ...sleeper
  } = game.guests.find(({ room }) => room === ROOM)!
  void [_, __]
  const { doing, ...others } = change
  const guest: Guest = {
    ...{ ...outOfBed(onlyResting(sleeper)), id: ID, plan: "stay" },
    restless: { ...atEase.restless, at: NOON },
    ...{ cameOn: 0, checksOut: 2, decided: 0, walked: true },
    ...{ busyUntil: NOON + 3 * HOUR, place: guestDestination },
    ...awakeSince(NOON),
    ...{ ...others, ...(doing && { doing }) },
  }
  return {
    ...at(game, NOON),
    ...{ guests: [guest], mud: [] },
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    mice: { ...game.mice, [ROOM]: "gone" },
    doors: { ...game.doors, [DOOR.id]: isOpen },
    arrivals: { day: 0, came: 0, due: [] },
    phone: { ...game.phone, day: 0, calls: [] },
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [
        room,
        room === ROOM ? { kind: "guest", id: ID } : "rack",
      ]),
    ),
  }
}

const withGuest = (state: GameState, change: Partial<Guest>): GameState => ({
  ...state,
  guests: state.guests.map((each) => ({ ...each, ...change })),
})
/** The same with these players somewhere else. */
const moved = (state: GameState, places: Places): GameState => ({
  ...state,
  players: state.players.map((each) => ({
    ...each,
    place: places[each.id] ?? each.place,
  })),
})
const run = (state: GameState, steps: number, inputs: Inputs = {}) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = frozenTick(world, now, inputs)
  return now
}
const isIn = ({ players }: GameState, id: string) =>
  roomAt(world, players.find((each) => each.id === id)!.place) === ROOM
/** The game as these players have just gone through the door, all in one step. */
const cross = (state: GameState, moveY: -1 | 1, ids = ["ann"]) => {
  const input: PlayerInput = { ...NO_INPUT, moveY }
  const inputs = Object.fromEntries(ids.map((id) => [id, input]))
  let now = state
  for (
    let i = 0;
    !ids.every((id) => isIn(now, id) === (moveY === IN));
    i += 1
  ) {
    if (i > 5 * CONFIG.stepsPerSecond) throw new Error("They don't get there")
    now = frozenTick(world, now, inputs)
  }
  return now
}
/** They have gone out, and off along the hallway. */
const walkOut = (state: GameState, id = "ann") =>
  moved(cross(state, OUT, [id]), { [id]: FAR })
/** Whoever stands at the door presses E there. */
const press = (state: GameState, id = "ann") =>
  run(frozenTick(world, state, { [id]: PRESS }), 1)
const isOpen = ({ doors }: GameState) => doors[DOOR.id]
const hasNoticed = (state: GameState) =>
  guestOf(state, ID).doorLeftOpen === true
const INSIDE = { ann: interiorEntrance }

describe("a guest's door that a player leaves open", () => {
  it("costs their stay a star, once it has been open for a while", () => {
    const start = gameWith(INSIDE)
    const out = walkOut(start)
    expect(hasNoticed(run(out, LONG - 1))).toBe(false)
    const later = run(out, LONG)
    expect(hasNoticed(later)).toBe(true)
    const cost = CONFIG.stars.doorLeftOpen
    expect(cost).toBeLessThan(0)
    expect(happinessOf(guestOf(later, ID))).toBe(
      happinessOf(guestOf(start, ID)) + cost,
    )
    expect(stayOf(guestOf(later, ID))?.reasons).toContain("doorLeftOpen")
    expect(isOpen(later)).toBe(true)
  })

  it("costs nothing if they shut it in time", () => {
    const start = moved(cross(gameWith(INSIDE), OUT), { ann: hallwayEntrance })
    const shut = press(run(start, LONG / 2))
    expect(isOpen(shut)).toBe(false)
    expect(guestOf(run(shut, 2 * LONG), ID)).toEqual(
      expect.not.objectContaining({ doorLeftOpen: true }),
    )
  })

  it.each<[string, Places]>([
    ["one player", {}],
    [
      "a friend in another room",
      { bob: world.guestRooms["room-1"].guestDestination },
    ],
  ])("leaves 7 seconds to come back and shut it, with %s", (_, others) => {
    const left = walkOut(gameWith({ ...INSIDE, ...others }))
    const late = run(left, 7 * CONFIG.stepsPerSecond)
    expect(hasNoticed(late)).toBe(false)
    const shut = press(moved(late, { ann: hallwayEntrance }))
    expect(isOpen(shut)).toBe(false)
    const later = guestOf(run(shut, 2 * LONG), ID)
    expect(later).not.toHaveProperty("doorLeftOpen")
    expect(later).not.toHaveProperty("tellsOfDoor")
    expect(happinessOf(later)).toBe(happinessOf(guestOf(left, ID)))
  })

  it("isn't left yet while somebody is beside it", () => {
    const there = moved(cross(gameWith(INSIDE), OUT), { ann: hallwayEntrance })
    const waited = run(there, 2 * LONG)
    expect(hasNoticed(waited)).toBe(false)
    const off = moved(waited, { ann: FAR })
    expect(hasNoticed(run(off, LONG - 1))).toBe(false)
    expect(hasNoticed(run(off, LONG))).toBe(true)
  })

  it("isn't left yet while somebody could shut it from where they stand", () => {
    const outside = world.rooms.hallway.doors.find(({ id }) => id === DOOR.id)!
    const { x } = hallwayEntrance
    const edge = OUT > 0 ? outside.y + outside.height : outside.y
    const off = (distance: number) => ({
      ann: { x, y: edge + OUT * distance },
    })
    const out = cross(gameWith(INSIDE), OUT)
    const near = run(moved(out, off(CONFIG.closeReach)), 2 * LONG)
    expect(hasNoticed(near)).toBe(false)
    expect(isOpen(press(near))).toBe(false)
    const far = run(moved(out, off(CONFIG.closeReach + 1)), LONG)
    expect(hasNoticed(far)).toBe(true)
    expect(isOpen(press(far))).toBe(true)
  })

  it("isn't left if somebody goes back in", () => {
    const soon = moved(run(walkOut(gameWith(INSIDE)), LONG / 2), {
      ann: hallwayEntrance,
    })
    const back = cross(soon, IN)
    const later = run(back, 2 * LONG)
    expect(hasNoticed(later)).toBe(false)
    expect(guestOf(later, ID)).not.toHaveProperty("doorLeft")
  })

  it("counts too if a player only opens it, and walks off", () => {
    const start = gameWith({ ann: hallwayEntrance }, READS, false)
    const open = press(start)
    expect(isOpen(open)).toBe(true)
    expect(hasNoticed(run(moved(open, { ann: FAR }), LONG))).toBe(true)
  })

  it("is nobody's fault if no player opened it or went out", () => {
    const start = gameWith({ ann: FAR })
    expect(hasNoticed(run(start, 2 * LONG))).toBe(false)
  })

  it("is up to the last of two players to leave", () => {
    const start = gameWith({ ann: interiorEntrance, bob: guestDestination })
    const alone = run(walkOut(start), 2 * LONG)
    expect(hasNoticed(alone)).toBe(false)
    const last = walkOut(moved(alone, { bob: interiorEntrance }), "bob")
    expect(hasNoticed(run(last, LONG - 1))).toBe(false)
    expect(hasNoticed(run(last, LONG))).toBe(true)
  })

  it("counts once for two who leave in the same step", () => {
    const start = gameWith({ ann: interiorEntrance, bob: interiorEntrance })
    const both = cross(start, OUT, ["ann", "bob"])
    const later = run(moved(both, { ann: FAR, bob: FAR }), LONG)
    expect(happinessOf(guestOf(later, ID))).toBe(
      happinessOf(guestOf(start, ID)) + CONFIG.stars.doorLeftOpen,
    )
  })

  it("isn't left by who drops out in the room", () => {
    const start = gameWith(INSIDE)
    const gone = { ann: { ...NO_INPUT, away: "forGood" as const } }
    expect(hasNoticed(run(start, 2 * LONG, gone))).toBe(false)
  })

  it("isn't left while who dropped out in the doorway keeps it from being shut", () => {
    const start = gameWith({ ann: interiorEntrance, bob: hallwayEntrance })
    const ann = { ...NO_INPUT, away: "forGood" as const }
    const tried = run(cross(start, OUT), 1, { ann, bob: PRESS })
    expect(isOpen(tried)).toBe(true)
    const off = moved(tried, { bob: FAR })
    expect(hasNoticed(run(off, 2 * LONG, { ann }))).toBe(false)
  })

  it("isn't left by a guest on their way through it", () => {
    const start = gameWith(
      { ann: FAR },
      { plan: "comeBack", place: hallwayEntrance, doing: undefined },
      false,
    )
    const back = until(
      world,
      start,
      (state) => guestOf(state, ID).doing === "reading",
    )
    expect(back.some(isOpen)).toBe(true)
    for (const state of back)
      expect(guestOf(state, ID).doorLeft).toBeUndefined()
  })

  it("costs once a stay, and is told again only once it has been shut", () => {
    const first = run(walkOut(gameWith(INSIDE)), LONG)
    const { tellsOfDoor: _, ...told } = guestOf(first, ID)
    void _
    const quiet: GameState = { ...first, guests: [told] }
    const again = (state: GameState) => run(walkOut(moved(state, INSIDE)), LONG)
    const still = again(quiet)
    expect(guestOf(still, ID).tellsOfDoor).toBeUndefined()
    const shut = { ...quiet, doors: { ...quiet.doors, [DOOR.id]: false } }
    const open = run(shut, 1)
    const second = again({ ...open, doors: quiet.doors })
    expect(guestOf(second, ID).tellsOfDoor).toBe(true)
    expect(happinessOf(guestOf(second, ID))).toBe(
      happinessOf(guestOf(first, ID)),
    )
  })

  it("is noticed by who sleeps only as they wake", () => {
    const asleep = { ...READS, ...asleepSince(NOON) }
    const night = run(walkOut(gameWith(INSIDE, asleep)), 2 * LONG)
    expect(guestOf(night, ID).doing).toBe("sleeping")
    expect(hasNoticed(night)).toBe(false)
    const wakes = NOON + 30
    const start = gameWith(INSIDE, { ...READS, ...asleepUntil(wakes) })
    const states = until(world, walkOut(start), hasNoticed)
    expect(guestOf(states.at(-1)!, ID).doing).not.toBe("sleeping")
    expect(guestOf(states.at(-2)!, ID).doing).toBe("sleeping")
  })

  it("is nothing to who sleeps if it is shut before they wake", () => {
    const start = gameWith(INSIDE, { ...READS, ...asleepUntil(NOON + 30) })
    const left = run(walkOut(start), LONG)
    const shut = press(moved(left, { ann: hallwayEntrance }))
    expect(isOpen(shut)).toBe(false)
    const up = until(
      world,
      moved(shut, { ann: FAR }),
      (state) => guestOf(state, ID).doing !== "sleeping",
    )
    expect(hasNoticed(run(up.at(-1)!, 2 * LONG))).toBe(false)
  })

  it("is noticed by who was out as they come back to it", () => {
    const out: Partial<Guest> = {
      ...{ plan: "out", place: world.wayOut!, doing: undefined },
      busyUntil: NOON + 30,
    }
    const left = run(walkOut(gameWith(INSIDE, out)), 2 * LONG)
    expect(guestOf(left, ID).plan).toBe("out")
    expect(hasNoticed(left)).toBe(false)
    const states = until(world, left, hasNoticed)
    expect(roomAt(world, guestOf(states.at(-1)!, ID).place)).toBe(ROOM)
    expect(roomAt(world, guestOf(states.at(-2)!, ID).place)).toBe("hallway")
    // Not if somebody has shut it by then
    const shut = { ...left, doors: { ...left.doors, [DOOR.id]: false } }
    const back = until(
      world,
      shut,
      (state) => guestOf(state, ID).plan === "stay",
    )
    expect(hasNoticed(back.at(-1)!)).toBe(false)
  })

  it("is still to be shut by who was told to get out", () => {
    const angry = { ...READS, doing: { upset: 0, then: "reading" } } as const
    expect(hasNoticed(run(walkOut(gameWith(INSIDE, angry)), LONG))).toBe(true)
  })

  it("is noticed only by the guest of that room", () => {
    const start = gameWith(INSIDE)
    const other = game.guests.find(({ room }) => room === "room-2")!
    const sam: Guest = {
      ...{ ...guestOf(start, ID), id: "sam", room: other.room },
      place: other.place,
    }
    const both = { ...start, guests: [...start.guests, sam] }
    const [pats, sams] = run(walkOut(both), LONG).guests
    expect(pats.doorLeftOpen).toBe(true)
    expect(sams.doorLeftOpen).toBeUndefined()
  })

  it("is the least of their worries while there is a mouse in it", () => {
    const change = { doing: "trembles", place: hallwayEntrance } as const
    const start = gameWith(INSIDE, { ...change, mouseSteps: 0 })
    const mouse = { place: guestDestination, random: 1, sits: 1 }
    const mousy = { ...start, mice: { [ROOM]: mouse } }
    const left = run(walkOut(mousy), 2 * LONG)
    expect(guestOf(left, ID).doorLeft).toBeDefined()
    expect(hasNoticed(left)).toBe(false)
  })

  it.each<Guest["plan"]>(["walk", "bringKey"])(
    "is nothing to a guest who hasn't settled in, or is leaving: %s",
    (plan) => {
      const change = { plan, place: world.desk, doing: undefined }
      const start = gameWith(INSIDE, change)
      const next = frozenTick(world, walkOut(start))
      expect(guestOf(next, ID)).not.toHaveProperty("doorLeft")
    },
  )

  it("can be saved at any time of it", () => {
    const states = [walkOut(gameWith(INSIDE))]
    for (let i = 0; i < LONG; i += 1)
      states.push(frozenTick(world, states.at(-1)!))
    expect(guestOf(states[0], ID).doorLeft).toBeDefined()
    expect(hasNoticed(states.at(-1)!)).toBe(true)
    for (const state of [states[0], states[LONG / 2], states.at(-1)!])
      expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  })
})

describe("what a guest says of their door", () => {
  const noticed = { doorLeftOpen: true, tellsOfDoor: true } as const
  const HALL: Place = {
    x: Math.round(
      (hallwayEntrance.x + world.guestRooms["room-1"].hallwayEntrance.x) / 2,
    ),
    y: hallwayEntrance.y,
  }
  const setOff = (plan: Guest["plan"], change: Partial<Guest> = noticed) =>
    gameWith({ ann: HALL }, { plan, doing: undefined, ...change }, false)
  const linesOn = (start: GameState) => {
    const plan = guestOf(start, ID).plan
    const states = until(world, start, ({ guests }) => guests[0]?.plan !== plan)
    const lines = states.flatMap(({ guests }) => guests[0]?.says?.line ?? [])
    return { lines: [...new Set(lines)], end: states.at(-1)! }
  }

  it("is the next thing they say to a player they pass, once", () => {
    const { lines, end } = linesOn(setOff("goOut"))
    expect(lines).toHaveLength(1)
    expect(DOOR_REMARKS).toContain(lines[0])
    expect(guestOf(end, ID)).not.toHaveProperty("tellsOfDoor")
    expect(guestOf(end, ID).doorLeftOpen).toBe(true)
    const next = linesOn(setOff("goOut", { doorLeftOpen: true })).lines
    expect(next).toHaveLength(1)
    expect(DOOR_REMARKS).not.toContain(next[0])
  })

  it("is kept until they meet somebody", () => {
    const start = setOff("goOut")
    const { lines, end } = linesOn({ ...start, players: [] })
    expect(lines).toEqual([])
    expect(guestOf(end, ID).tellsOfDoor).toBe(true)
  })

  it("varies, and asks nothing of players once they give up the room", () => {
    const linesAs = (plan: Guest["plan"]) =>
      new Set(
        Array.from({ length: 6 }, (_, later) => {
          const start = setOff(plan)
          return linesOn({ ...start, step: start.step + later }).lines[0]
        }),
      )
    expect(linesAs("goOut")).toEqual(new Set(DOOR_REMARKS))
    const rest = DOOR_REMARKS.filter((line) => line !== "asksToShutDoor")
    expect(linesAs("bringKey")).toEqual(new Set(rest))
  })
})

describe("the check of a state", () => {
  const isTaken = (state: GameState) => stateOf(state, world) !== null
  const start = gameWith({ ann: FAR })
  const { step } = start

  it.each<[string, Partial<Guest>]>([
    ["left", { doorLeft: step }],
    ["noticed", { doorLeft: "noticed", doorLeftOpen: true, tellsOfDoor: true }],
    ["told of", { doorLeftOpen: true }],
  ])("lets a door be %s", (_, change) => {
    expect(isTaken(withGuest(start, change))).toBe(true)
  })

  it.each<[string, Partial<Guest>]>([
    ["left later than now", { doorLeft: step + 1 }],
    ["noticed at no cost", { doorLeft: "noticed" }],
    ["told of at no cost", { tellsOfDoor: true }],
    [
      "left of who has checked out of it",
      { doorLeft: step, plan: "bringKey", doing: undefined },
    ],
  ])("doesn't let one be %s", (_, change) => {
    expect(isTaken(withGuest(start, change))).toBe(false)
  })

  it("doesn't let a shut one be left open", () => {
    const shut = { ...start, doors: { ...start.doors, [DOOR.id]: false } }
    expect(isTaken(withGuest(shut, { doorLeft: step }))).toBe(false)
  })
})
