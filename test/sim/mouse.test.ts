import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, isInBed, isRising } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import {
  minutesAt,
  MINUTES_PER_DAY,
  playStepAt,
  stepsIn,
} from "@/src/sim/clock"
import { CONFIG, type TraitId } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { MOUSE_SCREAMS } from "@/src/sim/mice"
import { seeOff } from "@/src/sim/mouseOut"
import { innPlan, innWorld } from "@/src/sim/rooms"
import { type GameState, type Guest, type Mouse } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { findRoom, roomAt, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { lyingOnly } from "./lying"
import { awakeSince, onlyResting, outOfBed } from "./tired"
import { isSaidBy } from "@/src/sim/speech"
import { heardAt } from "@/src/sim/hearing"
import { buildWorld } from "@/src/sim/buildWorld"
import { busyMorning } from "./busyMorning"

const { guestRooms, rooms } = innWorld
/** The room with the mouse, and the one that is to be made up as it comes. */
const [ROOM, { mouse: plan }] = Object.entries(guestRooms).find(
  ([, room]) => room.mouse,
)!
const { before: BEFORE } = plan!
const { hallwayEntrance: FRONT, interiorEntrance: INSIDE } = guestRooms[ROOM]
const DOOR = rooms[ROOM].doors.find(({ to }) => to.room === "hallway")!
const TILE = CONFIG.unitsPerTile
const SECOND = CONFIG.stepsPerSecond
const { passTiles, lasts, dashSteps } = CONFIG.panic
const { ready, mouse: COSTS, mouseGoneAtOnce } = CONFIG.stars

const morning = busyMorning(innWorld, { seed: 1, players: ["ann", "bob"] })
/** With nothing planned and hours of sleep to come for each, and nobody at the desk, who would give up and go. */
const game: GameState = {
  ...{ ...morning, ...dusted(innWorld) },
  guests: morning.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest) => ({
      ...onlyResting(guest),
      // Not one who is rested before the night ends
      trait: "ordinary",
      tired: { ...guest.tired, level: Math.max(guest.tired.level, 50_000) },
    })),
}
const FAR = game.players[1].place
const guestIn = ({ guests }: GameState, room = ROOM) =>
  guests.find((guest) => guest.room === room)!
const mouseIn = ({ mice }: GameState) => mice[ROOM]
const isLoose = (state: GameState) => typeof mouseIn(state) === "object"
const roomOf = ({ place }: { place: Place }) => findRoom(innWorld, place)
/** So many tiles from the room's door along the hallway, on the lobby's side. */
const beside = (tiles: number): Place => ({
  x: FRONT.x + tiles * TILE,
  y: FRONT.y,
})
const withPlayers = (state: GameState, ann: Place, bob = FAR): GameState => ({
  ...state,
  players: [
    { id: "ann", place: ann },
    { id: "bob", place: bob },
  ],
})
const withMouse = (state: GameState, mouse: Mouse | "gone"): GameState => ({
  ...state,
  mice: { [ROOM]: mouse },
})
const mouseAt = (place: Place): Mouse => ({
  ...{ place, random: 7, sits: CONFIG.mouse.sits.to },
})
const step = (state: GameState, inputs: Inputs = {}) =>
  tick(innWorld, state, inputs)
const run = (state: GameState, steps: number, inputs: Inputs = {}) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, inputs)
  return now
}
/** Every state from this one to the first of which this is so. */
const statesUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: Inputs = {},
  most = 60 * SECOND,
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > most) throw new Error("It never comes to that")
    states.push(step(states.at(-1)!, inputs))
  }
  return states
}
/** Ann goes along the hallway from where one comes in, past the door. */
const going = (start: GameState, runs: boolean) =>
  statesUntil(
    withPlayers(start, rooms.hallway.markers["lobby-door"]),
    ({ players }) => players[0].place.x <= FRONT.x - 2 * TILE,
    { ann: { ...NO_INPUT, moveX: -1, ...(runs && { runs }) } },
  )
const passing = going(game, false)
const burst = passing.find(isLoose)!
/** They have run out into the hallway, with everybody far from it. */
const alone = withPlayers(burst, FAR)
const panicking = run(alone, 2 * SECOND)
/** The mouse is out of the room, far off, and sits there. */
const chasedOut = withMouse(
  panicking,
  mouseAt({ x: guestRooms["room-1"].hallwayEntrance.x, y: FRONT.y }),
)
const isCalm = (state: GameState) => guestIn(state).doing === "calmsDown"
const goingHome = statesUntil(chasedOut, isCalm)
const home = goingHome.at(-1)!

describe("a mouse in a guest's room", () => {
  it("isn't there as a game starts, nor while nobody comes upstairs", () => {
    expect(game.mice).toEqual({ [ROOM]: "notYet" })
    const later = run(game, 30 * SECOND)
    expect(later.mice).toEqual(game.mice)
    expect(isAsleep(guestIn(later))).toBe(true)
  })

  it("has the guest get up unseen as soon as somebody comes upstairs", () => {
    const [first, second] = going(game, false)
    expect(isAsleep(guestIn(first))).toBe(true)
    expect(isRising(guestIn(second).doing)).toBe(true)
    const waiting = run(second, 10 * SECOND)
    expect(guestIn(waiting).doing).toBe("toDoor")
    expect(roomOf(guestIn(waiting))).toBe(ROOM)
    expect(guestIn(waiting).says).toBeUndefined()
    expect(waiting.doors[DOOR.id]).toBe(false)
    expect(guestIn(run(waiting, SECOND))).toEqual(guestIn(waiting))
  })

  it.each([
    ["walks", false],
    ["runs", true],
  ] as const)(
    "has them burst out screaming in the very step in which somebody who %s passes",
    (_, runs) => {
      const states = going(game, runs)
      const at = states.findIndex(isLoose)
      const [before, now] = [states[at - 1], states[at]]
      const far = (state: GameState) =>
        Math.abs(state.players[0].place.x - FRONT.x)
      expect(far(before)).toBeGreaterThan(passTiles * TILE)
      expect(far(now)).toBeLessThanOrEqual(passTiles * TILE)
      expect(before.doors[DOOR.id]).toBe(false)
      expect(now.doors[DOOR.id]).toBe(true)
      expect(guestIn(before).says).toBeUndefined()
      expect(guestIn(now).says).toEqual({ line: "mouse", since: now.step })
      // The mouse is in there, and they are in the hallway in no time.
      expect(roomOf(mouseIn(now) as Mouse)).toBe(ROOM)
      const out = statesUntil(now, (state) => roomOf(guestIn(state)) !== ROOM)
      expect(out.length).toBeLessThan(SECOND)
    },
  )

  it("comes for whichever of two players is there first, once a game", () => {
    const start = withPlayers(game, FAR, beside(8))
    const ready = run(start, 5 * SECOND)
    const left: Inputs = { bob: { ...NO_INPUT, moveX: -1 } }
    expect(guestIn(statesUntil(ready, isLoose, left).at(-1)!).says?.line).toBe(
      "mouse",
    )
    const over = withMouse(home, "gone")
    expect(mouseIn(run(withPlayers(over, FRONT), 20 * SECOND))).toBe("gone")
  })

  it("waits for the next who passes if they aren't up in time", () => {
    const sudden = run(withPlayers(game, FRONT), 10 * SECOND)
    expect(isLoose(sudden)).toBe(true)
  })

  it("lets them go back to bed if everybody goes down again before that", () => {
    const called = run(withPlayers(game, beside(8)), 10 * SECOND)
    const states = statesUntil(withPlayers(called, FAR), (state) =>
      isAsleep(guestIn(state)),
    )
    expect(mouseIn(states.at(-1)!)).toBe("notYet")
    expect(going(states.at(-1)!, true).some(isLoose)).toBe(true)
  })

  it("doesn't come for who is away, or once the other room is ready", () => {
    const near = withPlayers(game, beside(8))
    const [ann, bob] = near.players
    const gone = { ...near, players: [{ ...ann, away: true as const }, bob] }
    const still: Inputs = { ann: { ...NO_INPUT, away: "briefly" } }
    expect(isAsleep(guestIn(run(gone, 10 * SECOND, still)))).toBe(true)
    const [bed] = rooms[BEFORE].fixtures
    const isReady = {
      litter: lyingOnly(game.litter),
      fixtures: { ...game.fixtures, [bed.id]: { done: true, work: 0 } },
    }
    expect(going({ ...game, ...isReady }, false).some(isLoose)).toBe(false)
  })

  it("doesn't come where nobody stays, or in an inn without one", () => {
    const guests = game.guests.filter(({ room }) => room !== ROOM)
    expect(going({ ...game, guests }, false).some(isLoose)).toBe(false)
    const { mouse: _, ...quiet } = innPlan.guestRooms[ROOM]
    void _
    const world = buildWorld({
      ...innPlan,
      guestRooms: { ...innPlan.guestRooms, [ROOM]: quiet },
    })
    const start = busyMorning(world, { seed: 1, players: ["ann", "bob"] })
    expect(start.mice).toEqual({})
    let state = withPlayers(start, FRONT)
    for (let i = 0; i < 5 * SECOND; i += 1) state = tick(world, state, {})
    expect(isAsleep(guestIn(state))).toBe(true)
  })

  it("brings them from wherever they are in their room by day", () => {
    const chair = rooms[ROOM].furniture.find(
      ({ kind }) => kind === "desk-chair",
    )!
    const { place } = guestIn(game)
    const doings: Partial<Guest>[] = [
      { doing: "reading", busyUntil: 1e4 },
      {
        ...{ doing: "working", busyUntil: 1e4 },
        place: {
          x: chair.x + chair.width / 2,
          y: chair.y + chair.height / 2,
        },
      },
      { doing: "toDesk", place: guestRooms[ROOM].atDesk! },
      { doing: { rises: 3, from: "bed", then: "toDesk" }, place },
      { doing: { upset: 0 }, says: { line: "getOut", since: 0 } },
    ]
    for (const change of doings) {
      const guests = game.guests.map((guest) =>
        guest.room === ROOM
          ? { ...outOfBed(guest), ...awakeSince(12 * 60), ...change }
          : guest,
      )
      const day = stepsIn(12 * 60 - CONFIG.startMinute, CONFIG)
      const states = going({ ...game, step: day, guests }, true)
      expect(states.some(isLoose)).toBe(true)
      for (const state of states.slice(1))
        expect(stateOf(state, innWorld)).toBe(state)
    }
  })
})

describe("the guest whose room has a mouse", () => {
  it("runs about the hallway, faster than guests walk, and never stands in the way", () => {
    const states = [panicking]
    for (let i = 0; i < 20 * SECOND; i += 1) states.push(step(states.at(-1)!))
    const xs = states.map((state) => guestIn(state).place.x)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(6 * TILE)
    for (const state of states) expect(roomOf(guestIn(state))).toBe("hallway")
    const moved = states.slice(1).map((state, i) => {
      const [one, other] = [state, states[i]].map((each) => guestIn(each).place)
      return Math.hypot(one.x - other.x, one.y - other.y)
    })
    expect(Math.max(...moved)).toBeGreaterThan(1.5 * CONFIG.guestSpeed)
    // To and fro, on both sides of their door, which they leave open
    expect(Math.min(...xs)).toBeLessThan(FRONT.x - TILE)
    expect(Math.max(...xs)).toBeGreaterThan(FRONT.x + TILE)
    expect(states.at(-1)!.doors[DOOR.id]).toBe(true)
    // Somebody walks right through the middle of it as fast as ever.
    const walks = { ann: { ...NO_INPUT, moveX: -1 } } as const
    const across = withPlayers(panicking, beside(4))
    const end = run(across, SECOND, walks).players[0].place
    expect(beside(4).x - end.x).toBe(SECOND * CONFIG.playerSpeed)
  })

  it("screams again and again, in full each time, and it is heard at both ends", () => {
    const states = [burst]
    for (let i = 0; i < 20 * SECOND; i += 1) states.push(step(states.at(-1)!))
    const said = states
      .map((state) => guestIn(state).says!)
      .filter(({ since }, i, all) => since !== all[i - 1]?.since)
    expect(said.length).toBeGreaterThan(4)
    expect(said.filter(({ line }) => line === "mouse").length).toBeGreaterThan(
      2,
    )
    expect(new Set(said.map(({ line }) => line)).size).toBeGreaterThan(1)
    for (const [i, { since, line }] of said.entries()) {
      expect(MOUSE_SCREAMS).toContain(line)
      if (i > 0) expect(isSaidBy(said[i - 1], since, CONFIG)).toBe(true)
    }
    const heard = heardAt(
      ...([innWorld, burst.doors] as const),
      ...([
        guestRooms[BEFORE].hallwayEntrance,
        FRONT,
        CONFIG,
        "mouse",
      ] as const),
    )
    expect(heard).toBeGreaterThan(0.5)
  })

  it("only pleads for it to go when somebody presses E beside them", () => {
    const { place } = guestIn(panicking)
    const near = withPlayers(panicking, place)
    const { tap } = interactionsOf(innWorld, near, near.players[0], CONFIG)
    expect(tap).toEqual({ kind: "calm", guest: guestIn(near).id })
    const PRESS: PlayerInput = {
      ...{ ...NO_INPUT, interactPressed: true, interactHeld: true },
    }
    const asked = step(near, { ann: PRESS })
    expect(guestIn(asked).says).toEqual({ line: "getItOut", since: asked.step })
    expect(asked.players[0].talk).toBeUndefined()
    // In front of a door, a press is for the door.
    const atDoor = withPlayers(near, guestRooms[BEFORE].hallwayEntrance)
    const there = {
      ...atDoor,
      guests: atDoor.guests.map((guest) =>
        guest.room === ROOM
          ? { ...guest, place: atDoor.players[0].place }
          : guest,
      ),
    }
    expect(
      interactionsOf(innWorld, there, there.players[0], CONFIG).tap?.kind,
    ).toBe("door")
  })

  it("ends up trembling near their door if nobody helps, and still screams", () => {
    const spent = run(alone, stepsIn(lasts, CONFIG) + 5 * SECOND)
    expect(guestIn(spent).doing).toBe("trembles")
    const later = run(spent, 20 * SECOND)
    expect(guestIn(later).place).toEqual(guestIn(spent).place)
    const { x, y } = guestIn(later).place
    expect(Math.hypot(x - FRONT.x, y - FRONT.y)).toBeLessThan(3 * TILE)
    expect(guestIn(later).says!.since).toBeGreaterThan(spent.step)
    // The mouse stays in the room meanwhile, and the door open.
    expect(roomOf(mouseIn(later) as Mouse)).toBe(ROOM)
    expect(later.doors[DOOR.id]).toBe(true)
  })

  it("isn't disturbed or woken by who goes in there to help", () => {
    const inside = run(withPlayers(panicking, FRONT), 3 * SECOND, {
      ann: {
        ...NO_INPUT,
        moveY: Math.sign(INSIDE.y - FRONT.y) as 1 | -1,
        runs: true,
      },
    })
    expect(roomOf(inside.players[0])).toBe(ROOM)
    expect(guestIn(inside)).not.toHaveProperty("disturbed")
    expect(guestIn(inside)).not.toHaveProperty("woken")
  })
})

describe("once the mouse has been chased out", () => {
  it("they run home, slam the door behind them, and say thank you through it", () => {
    expect(guestIn(goingHome[1]).says?.line).toBe("mouseComes")
    expect(roomOf(guestIn(home))).toBe(ROOM)
    expect(home.doors[DOOR.id]).toBe(false)
    const says = guestIn(home).says!
    expect(says.since).toBe(home.step)
    const { hallwayEntrance } = guestRooms[ROOM]
    const heard = heardAt(
      ...([innWorld, home.doors, hallwayEntrance] as const),
      ...([guestIn(home).place, CONFIG, says.line] as const),
    )
    expect(heard).toBeGreaterThan(0)
    // Then they go on with their day.
    const later = statesUntil(home, (state) => !isCalm(state)).at(-1)!
    expect(isSaidBy(says, later.step, CONFIG)).toBe(true)
    const asleep = statesUntil(later, (state) => isAsleep(guestIn(state)))
    expect(guestIn(asleep.at(-1)!).says).toBeUndefined()
  })

  it("calms down with their door open if somebody stays in the doorway", () => {
    const { doorway } = DOOR
    const inDoorway = {
      x: Math.round(doorway!.x + doorway!.width / 2),
      y: Math.round(doorway!.y + doorway!.height / 2),
    }
    const kept = withPlayers(chasedOut, inDoorway)
    const states = statesUntil(kept, isCalm)
    expect(roomOf(guestIn(states.at(-1)!))).toBe(ROOM)
    expect(states.at(-1)!.doors[DOOR.id]).toBe(true)
    // And goes on with their day.
    const isAbed = (state: GameState) => isInBed(guestIn(state))
    expect(statesUntil(states.at(-1)!, isAbed).length).toBeGreaterThan(1)
  })

  it("opens their door again if somebody has shut it", () => {
    const shut = {
      ...chasedOut,
      doors: { ...chasedOut.doors, [DOOR.id]: false },
    }
    const states = statesUntil(shut, isCalm)
    expect(states.some(({ doors }) => doors[DOOR.id])).toBe(true)
    expect(states.at(-1)!.doors[DOOR.id]).toBe(false)
  })

  it("they run from it, and still get home if it never leaves their door", () => {
    const { x } = FRONT
    const there = withMouse(panicking, mouseAt(FRONT))
    const near = {
      ...there,
      guests: there.guests.map((guest) =>
        guest.room === ROOM
          ? { ...guest, place: { x: x + 2 * TILE, y: FRONT.y } }
          : guest,
      ),
    }
    // They run away from it at first,
    const fled = run(near, CONFIG.mouse.sits.from)
    expect(guestIn(fled).place.x).toBeGreaterThan(x + 3 * TILE)
    // and dash past it in the end.
    let steps = 0
    for (let state: GameState = near; !isCalm(state); steps += 1)
      state = step(withMouse(state, mouseAt(FRONT)))
    expect(steps).toBeGreaterThan(dashSteps)
    expect(steps).toBeLessThan(dashSteps + 10 * SECOND)
  })

  it("begins again if it runs back in before they have shut the door", () => {
    const back = withMouse(
      goingHome[1],
      mouseAt(guestRooms[ROOM].guestDestination),
    )
    expect(guestIn(run(back, 1)).doing).toBe("panics")
    const inside = goingHome.findLast(
      (state) => roomOf(guestIn(state)) === ROOM && state.doors[DOOR.id],
    )!
    const both = withMouse(inside, mouseAt(guestRooms[ROOM].guestDestination))
    const out = statesUntil(both, (state) => roomOf(guestIn(state)) !== ROOM)
    expect(out.length).toBeLessThan(3 * SECOND)
    expect(out.at(-1)!.doors[DOOR.id]).toBe(true)
  })

  it("does no more to them once they are in, wherever it goes", () => {
    const again = withMouse(home, mouseAt(guestRooms[ROOM].guestDestination))
    const later = run(again, 5 * SECOND)
    expect(roomOf(guestIn(later))).toBe(ROOM)
    expect(guestIn(later).mouseSteps).toBe(guestIn(home).mouseSteps)
  })
})

describe("how the mouse goes", () => {
  it("is for good once it is down the street", () => {
    const end = innWorld.wayOut!
    const out = withMouse(home, mouseAt(end))
    expect(mouseIn(run(out, 2))).toBe("gone")
  })

  it("is with the end of the night at the latest, and nobody is stuck", () => {
    const { newDay, startMinute } = CONFIG
    const nextDay = stepsIn(MINUTES_PER_DAY + newDay - startMinute, CONFIG)
    let state = alone
    const late = state.guests.map(({ trait }) => CONFIG.traits[trait].evening)
    let isHomeBy: number | null = null
    while (isLoose(state)) {
      state = step(state)
      if (isHomeBy === null && roomOf(guestIn(state)) === ROOM)
        isHomeBy = minutesAt(playStepAt(state), CONFIG)
    }
    expect(playStepAt(state)).toBeLessThanOrEqual(nextDay + 1)
    // They have gone in by themselves, long before that.
    expect(isHomeBy).toBeLessThan(Math.max(...late) + 10)
    expect(isAsleep(guestIn(state))).toBe(true)
    expect(state.doors[DOOR.id]).toBe(false)
  })

  it("goes in with everybody's bedtime, whatever the mouse does", () => {
    const abed = {
      ...panicking,
      players: panicking.players.map((player) => ({ ...player, inBed: 0 })),
    }
    // Many steps of the night each
    const states: GameState[] = [abed]
    while (states.length < 30) states.push(step(states.at(-1)!))
    expect(states.some((state) => isAsleep(guestIn(state)))).toBe(true)
  })
})

describe("what the mouse costs its guest", () => {
  const { costsAfter, costsMoreAfter, atOnceMinutes } = CONFIG.panic
  const lasting = (minutes: number) => {
    const states = [burst.step].map(() => alone)
    for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
      states.push(step(states.at(-1)!))
    return states.at(-1)!
  }

  it("is nothing if it is soon out, then a star, and two in the end", () => {
    expect(COSTS).toBeLessThan(0)
    expect(happinessOf(guestIn(lasting(costsAfter - 1)))).toBe(ready)
    expect(stayOf(guestIn(lasting(costsAfter + 1)))).toEqual({
      ...{ stars: ready + COSTS, reasons: ["mouse"] },
    })
    const most = guestIn(lasting(costsMoreAfter + 1))
    expect(happinessOf(most)).toBe(ready + 2 * COSTS)
    expect(happinessOf(guestIn(lasting(2 * costsMoreAfter)))).toBe(
      ready + 2 * COSTS,
    )
  })

  it("counts until it is out of the room, and pleases them if that was at once", () => {
    const outAfter = (minutes: number) => {
      const { place } = mouseIn(chasedOut) as Mouse
      const states = statesUntil(
        withMouse(lasting(minutes), mouseAt(place)),
        isCalm,
      )
      return guestIn(states.at(-1)!)
    }
    const soon = outAfter(atOnceMinutes - 1)
    expect(stayOf(soon)).toEqual({
      ...{ stars: ready + mouseGoneAtOnce, reasons: ["mouseGoneAtOnce"] },
    })
    expect(soon.says?.line).toBe("mouseOutAtOnce")
    const late = outAfter(atOnceMinutes + 1)
    expect(happinessOf(late)).toBe(ready)
    expect(late.says?.line).toBe("mouseOut")
    for (const guest of home.guests)
      if (guest.room !== ROOM) expect(guest.mouseSteps).toBeUndefined()
  })
})

describe.each(Object.keys(CONFIG.traits) as TraitId[])(
  "the first morning, whose guest with the mouse is secretly: %s",
  (trait) => {
    const seed = Array.from({ length: 200 }, (_, each) => each).find(
      (each) =>
        guestIn(busyMorning(innWorld, { seed: each, players: ["ann"] }))
          .trait === trait,
    )!
    const start: GameState = {
      ...busyMorning(innWorld, { seed, players: ["ann", "bob"] }),
      ...dusted(innWorld),
    }

    it.each([0, 1, 2, 4])("has them burst out, %i hours on", (hours) => {
      const states = going(run(start, stepsIn(hours * 60, CONFIG)), true)
      const first = states.find(isLoose)!
      expect(guestIn(first).says?.line).toBe("mouse")
      expect(stateOf(first, innWorld)).toBe(first)
    })
  },
)

it("makes states that others take, and that are saved as they are", () => {
  const spent = run(alone, stepsIn(lasts, CONFIG) + SECOND)
  const all = [...passing, panicking, ...goingHome, spent]
  // By chance it is running somewhere in some of them.
  const running = statesUntil(burst, (state) => {
    const mouse = mouseIn(state)
    return typeof mouse === "object" && mouse.way !== undefined
  })
  for (const each of [...all, ...running]) {
    const state = { ...each, mud: [] }
    expect(stateOf(state, innWorld)).toBe(state)
    const read = readSave(writeSave(state), { world: innWorld })
    if (!read.ok) throw new Error("It can't be read")
    expect(read.state).toEqual(state)
  }
  expect(roomAt(innWorld, guestIn(home).place)).toBe(ROOM)
})

describe("a mouse that gets out of the front door", () => {
  const markerOf = (from: string, to: string) => {
    const door = rooms[from].doors.find((each) => each.to.room === to)!
    return { door, there: rooms[to].markers[door.to.marker] }
  }
  const { door: front, there: beyond } = markerOf("lobby", "street")
  const { there: inFront } = markerOf("street", "lobby")
  /** It is about to run out of the open door, with Ann behind it and Bob far off. */
  const leaving: GameState = {
    ...withPlayers(chasedOut, { x: inFront.x, y: inFront.y + TILE }, FAR),
    doors: { ...chasedOut.doors, [front.id]: true },
    mice: {
      [ROOM]: {
        ...{ place: inFront, random: 7, sits: 0, flees: true },
        way: [beyond],
      },
    },
  }
  const isInTheStreet = (state: GameState) => {
    const mouse = mouseIn(state)
    return isLoose(state) && roomOf(mouse as Mouse) === "street"
  }

  it("is seen off by whoever is nearest, once", () => {
    const states = statesUntil(leaving, isInTheStreet)
    const now = states.at(-1)!
    const said = { choice: "andStayOut", since: now.step }
    expect(now.players.map((player) => player.said)).toEqual([said, undefined])
    expect(states.at(-2)!.players[0].said).toBeUndefined()
    const later = statesUntil(now, (state) => mouseIn(state) === "gone")
    for (const { players } of later) {
      const word = players[0].said
      expect(word === undefined || word.since === now.step).toBe(true)
    }
  })

  it("isn't by who talks to a guest, who would lose what they said", () => {
    const talk = {
      guest: guestIn(leaving).id,
      line: "mouse",
      since: 0,
    } as const
    const [ann, bob] = leaving.players
    const talking = { ...leaving, players: [{ ...ann, talk }, bob] }
    const now = seeOff(innWorld, talking.mice, {
      ...talking,
      mice: { [ROOM]: { ...(mouseIn(leaving) as Mouse), place: beyond } },
    })
    expect(now.map(({ said }) => said?.choice)).toEqual([
      undefined,
      "andStayOut",
    ])
  })

  it("isn't by who is away", () => {
    const [ann, bob] = leaving.players
    const alone = {
      ...leaving,
      players: [{ ...ann, away: true as const }, bob],
    }
    const still: Inputs = { ann: { ...NO_INPUT, away: "briefly" } }
    const now = statesUntil(alone, isInTheStreet, still).at(-1)!
    expect(now.players[0].said).toBeUndefined()
  })
})
