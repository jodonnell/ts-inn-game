import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, isInBed, isRising } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { minutesAt, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG, type TraitId } from "@/src/sim/config"
import { wrongIn } from "@/src/sim/faults"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isInReach, isWithin } from "@/src/sim/reach"
import { innPlan, innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { heardAt, isSaidBy } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { buildWorld, middleOf, roomAt, type Place } from "@/src/sim/world"
import { isInBedOf } from "../places"
import { lyingOnly } from "./lying"
import { awakeSince, outOfBed } from "./tired"

const { guestRooms, rooms } = innWorld
/** The room that leaks, and the one whose door sets it off. */
const [ROOM, { leak }] = Object.entries(guestRooms).find(
  ([, room]) => room.leak,
)!
const { before: BEFORE, puddle } = leak!
const DOOR = rooms[ROOM].doors.find(({ to }) => to.room === "hallway")!
const TILE = CONFIG.unitsPerTile
const SECOND = CONFIG.stepsPerSecond
const { shoutTiles, upTiles, workSteps, callMinutes } = CONFIG.leak

const game: GameState = {
  ...createGame(innWorld, { seed: 1, players: ["ann", "bob"] }),
  // Which would come as soon as nothing is left to do
  report: null,
}
const FAR = game.players[1].place
const guestIn = ({ guests }: GameState, room = ROOM) =>
  guests.find((guest) => guest.room === room)!
const isDripping = ({ leaks }: GameState) => typeof leaks[ROOM] === "object"

/** So many tiles short of the door that sets it off, along the hallway. */
const away = (tiles: number): Place => {
  const { x, y } = guestRooms[BEFORE].hallwayEntrance
  return { x: x + tiles * TILE, y }
}
const withPlayers = (state: GameState, ann: Place, bob = FAR): GameState => ({
  ...state,
  players: [
    { id: "ann", place: ann },
    { id: "bob", place: bob },
  ],
})
const run = (state: GameState, steps: number, inputs: Inputs = {}) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = tick(innWorld, now, inputs)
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
    states.push(tick(innWorld, states.at(-1)!, inputs))
  }
  return states
}
/** Ann goes along the hallway from where one comes in, to the door. */
const going = (start: GameState, runs: boolean) => {
  const { hallwayEntrance } = guestRooms[BEFORE]
  const way: PlayerInput = { ...NO_INPUT, moveX: -1, ...(runs && { runs }) }
  const from = {
    x: rooms.hallway.markers["lobby-door"].x,
    y: hallwayEntrance.y,
  }
  return statesUntil(
    withPlayers(start, from),
    ({ players }) => players[0].place.x <= hallwayEntrance.x,
    { ann: way },
  )
}
/** Someone waits a little short of the door, until the leak is shouted about. */
const shouted = statesUntil(withPlayers(game, away(shoutTiles)), isDripping)
const shouting = shouted.at(-1)!
const outside = statesUntil(
  shouting,
  (state) => roomAt(innWorld, guestIn(state).place) === "hallway",
).at(-1)!
const atDoor = run(outside, SECOND)
/** Beside the water, where it can be reached. */
const besideLeak: Place = {
  x: puddle.x + puddle.width / 2,
  y: puddle.y + puddle.height + 1700,
}
const HOLD: PlayerInput = { ...NO_INPUT, interactHeld: true }
const PRESS: PlayerInput = { ...HOLD, interactPressed: true }
/** Whoever is named presses and holds E until the leak is fixed. */
const fixing = (start: GameState, ids: readonly string[]) => {
  const all = (input: PlayerInput) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  const pressed = tick(innWorld, start, all(PRESS))
  return [
    start,
    ...statesUntil(pressed, (state) => !isDripping(state), all(HOLD)),
  ]
}
const inside = withPlayers(atDoor, besideLeak)
const waitingInside = run(inside, 3 * SECOND)
const fixed = fixing(waitingInside, ["ann"]).at(-1)!

describe("the leak", () => {
  it("is in the ceiling over open floor, in reach and off the ways of guests", () => {
    const room = rooms[ROOM]
    const things = [...room.furniture, ...room.fixtures]
    const isApart = (one: typeof puddle, other: typeof puddle) =>
      one.x + one.width <= other.x ||
      other.x + other.width <= one.x ||
      one.y + one.height <= other.y ||
      other.y + other.height <= one.y
    for (const thing of things) expect(isApart(puddle, thing)).toBe(true)
    expect(isStuckIn(innWorld, game.doors, besideLeak, CONFIG)).toBe(false)
    expect(isInReach(besideLeak, puddle, CONFIG)).toBe(true)
    // Nor is it in reach from the door, for a press there to mean the door
    expect(isInReach(guestRooms[ROOM].interiorEntrance, puddle, CONFIG)).toBe(
      false,
    )
  })

  it("isn't there as a game starts, nor while nobody goes that way", () => {
    expect(game.leaks).toEqual({ [ROOM]: "notYet" })
    const later = run(game, 30 * SECOND)
    expect(later.leaks).toEqual(game.leaks)
    expect(isAsleep(guestIn(later))).toBe(true)
  })

  it("has the guest get up unseen as someone comes along the hallway", () => {
    const near = run(withPlayers(game, away(upTiles - 1)), 1)
    expect(isRising(guestIn(near).doing)).toBe(true)
    const further = run(withPlayers(game, away(upTiles + 1)), SECOND)
    expect(isAsleep(guestIn(further))).toBe(true)
    // They wait behind their door, and say nothing yet.
    const ready = run(near, 10 * SECOND)
    expect(guestIn(ready).place).toEqual(guestRooms[ROOM].interiorEntrance)
    expect(guestIn(ready).says).toBeUndefined()
    expect(ready.doors[DOOR.id]).toBe(false)
    expect(ready.leaks[ROOM]).toBe("notYet")
    expect(guestIn(run(ready, SECOND))).toEqual(guestIn(ready))
  })

  it("has them open their door and shout", () => {
    const last = shouted.at(-2)!
    expect(last.doors[DOOR.id]).toBe(false)
    expect(shouting.doors[DOOR.id]).toBe(true)
    expect(guestIn(shouting).says).toEqual({
      ...{ line: "leak", since: shouting.step },
    })
    // They come out into the open doorway, and stay there.
    expect(guestIn(run(atDoor, 1)).place).toEqual(guestIn(atDoor).place)
    const { place } = guestIn(atDoor)
    expect(isWithin(place, DOOR.doorway!)).toBe(true)
    // As far out as it goes, or its frame would hide them
    const { y, height } = DOOR.doorway!
    const { hallwayEntrance } = guestRooms[ROOM]
    const farOut = [y, y + height].map((each) =>
      Math.abs(each - hallwayEntrance.y),
    )
    expect(Math.abs(place.y - hallwayEntrance.y)).toBe(Math.min(...farOut))
  })

  it.each([
    ["walks", false],
    ["runs", true],
  ] as const)(
    "comes just before someone who %s gets to the other door",
    (_, runs) => {
      const states = going(game, runs)
      const at = states.findIndex(isDripping)
      expect(at).toBeGreaterThan(0)
      const isAtDoor = ({ players }: GameState) =>
        isInReach(
          players[0].place,
          rooms.hallway.doors.find(({ to }) => to.room === BEFORE)!,
          CONFIG,
        )
      const there = states.findIndex(isAtDoor)
      const seconds = (there - at) / SECOND
      // Time to hear it before they press E, and no more than that
      expect(seconds).toBeGreaterThan(0.5)
      expect(seconds).toBeLessThan(2)
      // Nor had they to pass the guest
      expect(guestIn(states[at - 1]).place).toEqual(
        guestRooms[ROOM].interiorEntrance,
      )
    },
  )

  it("is heard clearly in front of the other door, by all who are near", () => {
    const { place } = guestIn(atDoor)
    const heard = (listener: Place, doors = atDoor.doors) =>
      heardAt(innWorld, doors, listener, place, CONFIG, "leak")
    expect(heard(away(shoutTiles))).toBe(1)
    expect(heard(guestRooms[BEFORE].hallwayEntrance)).toBeGreaterThan(0.5)
    expect(heard(guestRooms["room-1"].hallwayEntrance)).toBeGreaterThan(0.5)
    expect(heard(FAR)).toBe(0)
  })

  it("comes for whichever of two players is there first, once a game", () => {
    const both = withPlayers(game, FAR, away(shoutTiles))
    const states = statesUntil(both, isDripping)
    expect(guestIn(states.at(-1)!).says?.line).toBe("leak")
    // Ann comes there too: they go on shouting, no sooner for it.
    const later = run(
      withPlayers(states.at(-1)!, away(shoutTiles), away(1)),
      SECOND,
    )
    expect(guestIn(later).says).toEqual(guestIn(states.at(-1)!).says)
    const again = run(withPlayers(fixed, away(shoutTiles)), 40 * SECOND)
    expect(again.leaks[ROOM]).toBe("fixed")
  })

  describe("whose guest was called, but nobody went on to that door", () => {
    const { awayTiles, waitMinutes } = CONFIG.leak
    const called = run(withPlayers(game, away(upTiles - 1)), 10 * SECOND)
    const [{ id }] = rooms[BEFORE].fixtures
    const isReady = {
      litter: lyingOnly(game.litter),
      fixtures: { ...game.fixtures, [id]: { done: true, work: 0 } },
    }

    it("has them go back to bed, and come again another time", () => {
      expect(guestIn(called).doing).toBe("toDoor")
      const turnedBack: GameState[] = [
        withPlayers(called, away(awayTiles + 1)),
        withPlayers(called, FAR),
        { ...called, ...isReady },
        // Before they are up
        withPlayers(run(withPlayers(game, away(upTiles - 1)), 3), FAR),
      ]
      for (const start of turnedBack) {
        const states = statesUntil(start, (state) => isAsleep(guestIn(state)))
        for (const state of states) {
          expect(state.leaks[ROOM]).toBe("notYet")
          expect(stateOf({ ...state, mud: [] }, innWorld)).not.toBeNull()
        }
        const { litter, fixtures } = game
        const again = { ...states.at(-1)!, litter, fixtures }
        const back = withPlayers(again, away(shoutTiles))
        const shouts = statesUntil(back, isDripping).at(-1)!
        expect(guestIn(shouts).says?.line).toBe("leak")
      }
    })

    it("doesn't have them go to and fro as somebody steps to and fro", () => {
      expect(awayTiles).toBeGreaterThan(upTiles + 3)
      for (const room of Object.keys(guestRooms)) {
        const { x, y } = guestRooms[room].hallwayEntrance
        const door = guestRooms[BEFORE].hallwayEntrance
        const far = Math.hypot(x - door.x, y - door.y) / TILE
        // Nobody who is busy at a door is at either limit.
        for (const limit of [upTiles, awayTiles])
          expect(Math.abs(far - limit)).toBeGreaterThan(1)
      }
      const between = withPlayers(called, away((upTiles + awayTiles) / 2))
      expect(guestIn(run(between, SECOND)).doing).toBe("toDoor")
    })

    it("has them shout all the same once somebody stands about for long", () => {
      const states = statesUntil(called, isDripping)
      expect(guestIn(states.at(-1)!).says?.line).toBe("leak")
      const steps = states.at(-1)!.step - game.step
      expect(steps).toBeGreaterThan(stepsIn(waitMinutes - 2, CONFIG))
      expect(steps).toBeLessThan(stepsIn(waitMinutes + 2, CONFIG))
    })

    it("has them sleep, read and work as others do, days later", () => {
      const guests = called.guests.map((guest) => ({ ...guest, checksOut: 9 }))
      let state = withPlayers({ ...called, guests }, FAR)
      const seen = new Set<string>()
      for (let i = 0; i < 3 * CONFIG.stepsPerDay; i += 1) {
        state = tick(innWorld, state, {})
        const { doing } = guestIn(state)
        const isLater = i >= 2 * CONFIG.stepsPerDay
        if (isLater && typeof doing === "string") seen.add(doing)
      }
      expect([...seen].toSorted()).toEqual([
        ...["reading", "sleeping", "toBed", "toDesk", "working"],
      ])
      expect(state.leaks[ROOM]).toBe("notYet")
    })
  })

  it("doesn't come for who is away, or once that room is ready", () => {
    const near = withPlayers(game, away(shoutTiles))
    const [ann, bob] = near.players
    const gone = { ...near, players: [{ ...ann, away: true as const }, bob] }
    const still: Inputs = { ann: { ...NO_INPUT, away: "briefly" } }
    expect(isAsleep(guestIn(run(gone, 10 * SECOND, still)))).toBe(true)
    const [bed] = rooms[BEFORE].fixtures
    const ready = {
      ...near,
      litter: lyingOnly(game.litter),
      fixtures: { ...game.fixtures, [bed.id]: { done: true, work: 0 } },
    }
    expect(wrongIn(innWorld, ready, BEFORE)).toBeNull()
    expect(run(ready, 10 * SECOND).leaks[ROOM]).toBe("notYet")
  })

  it("doesn't come where nobody stays, or in an inn without one", () => {
    const near = withPlayers(game, away(shoutTiles))
    const guests = game.guests.filter(({ room }) => room !== ROOM)
    expect(run({ ...near, guests }, 5 * SECOND).leaks[ROOM]).toBe("notYet")
    const { leak: _, ...dry } = innPlan.guestRooms[ROOM]
    void _
    const world = buildWorld({
      ...innPlan,
      guestRooms: { ...innPlan.guestRooms, [ROOM]: dry },
    })
    const start = createGame(world, { seed: 1, players: ["ann", "bob"] })
    expect(start.leaks).toEqual({})
    let state = withPlayers({ ...start, report: null }, away(shoutTiles))
    for (let i = 0; i < 5 * SECOND; i += 1) state = tick(world, state, {})
    expect(isAsleep(guestIn(state))).toBe(true)
  })

  it("brings them from wherever they are in their room by day", () => {
    const { atDesk } = guestRooms[ROOM]
    const chair = middleOf(
      rooms[ROOM].furniture.find(({ kind }) => kind === "desk-chair")!,
    )
    const { place } = guestIn(game)
    const doings: Partial<Guest>[] = [
      { doing: "reading", busyUntil: 1e4 },
      { doing: "working", busyUntil: 1e4, place: chair },
      { doing: "toDesk", place: atDesk! },
      { doing: { rises: 3, from: "bed", then: "toDesk" }, place },
      { doing: { upset: 0 }, says: { line: "getOut", since: 0 } },
    ]
    for (const change of doings) {
      const day = stepsIn(12 * 60 - CONFIG.startMinute, CONFIG)
      const guests = game.guests.map((guest) =>
        guest.room === ROOM
          ? { ...outOfBed(guest), ...awakeSince(12 * 60), ...change }
          : guest,
      )
      const start = withPlayers(
        { ...game, step: day, guests },
        away(shoutTiles),
      )
      const states = statesUntil(start, isDripping, {}, 10 * SECOND)
      for (const state of states.slice(1)) {
        expect(guestIn(state).says?.line).not.toBe("getOut")
        expect(stateOf(state, innWorld)).toBe(state)
      }
    }
  })
})

describe("the guest whose room leaks", () => {
  it("shouts now and then while nobody comes, and then goes in", () => {
    const start = withPlayers(atDoor, FAR)
    const states = statesUntil(
      start,
      (state) => guestIn(state).says === undefined,
    )
    const times = [
      ...new Set(states.flatMap((state) => guestIn(state).says?.since ?? [])),
    ]
    expect(times.length).toBeGreaterThan(2)
    for (const [i, time] of times.slice(1).entries())
      expect(time - times[i]).toBe(CONFIG.shoutEvery)
    const minutes =
      (states.at(-1)!.step - shouting.step) *
      (minutesAt(1, CONFIG) - minutesAt(0, CONFIG))
    expect(minutes).toBeGreaterThan(callMinutes - 1)
    expect(minutes).toBeLessThan(callMinutes + 1)
    // The leak and the open door stay, and so do they, on their feet.
    const later = run(states.at(-1)!, 60 * SECOND)
    expect(isDripping(later)).toBe(true)
    expect(later.doors[DOOR.id]).toBe(true)
    expect(guestIn(later).place).toEqual(guestRooms[ROOM].guestDestination)
    expect(guestIn(later).says).toBeUndefined()
  })

  it("goes back in ahead of who comes, and stands clear of the water", () => {
    const guest = guestIn(waitingInside)
    expect(guest.place).toEqual(guestRooms[ROOM].guestDestination)
    expect(isWithin(guest.place, puddle)).toBe(false)
    expect(guest.says).toBeUndefined()
    expect(waitingInside.doors[DOOR.id]).toBe(true)
    // And whoever is in there leaves again: they wait on.
    const alone = run(withPlayers(waitingInside, FAR), 10 * SECOND)
    expect(guestIn(alone).place).toEqual(guest.place)
  })

  it("shouts in full before they go in, also with somebody in there already", () => {
    const { hallwayEntrance, interiorEntrance } = guestRooms[ROOM]
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    const ready = run(withPlayers(game, away(upTiles - 1)), 10 * SECOND)
    const starts: [GameState, Inputs][] = [
      [withPlayers(shouting, besideLeak), {}],
      [
        withPlayers(shouting, hallwayEntrance),
        { ann: { ...NO_INPUT, moveY, runs: true } },
      ],
      // Ann is in there before they have shouted, and Bob comes to the other door.
      [withPlayers(ready, besideLeak, away(shoutTiles)), {}],
    ]
    for (const [start, inputs] of starts) {
      const states = statesUntil(
        start,
        (state) => guestIn(state).doing === "standsBy",
        inputs,
      )
      const last = states.at(-2)!
      const { says } = guestIn(last)
      expect(says?.line).toBe("leak")
      expect(roomAt(innWorld, last.players[0].place)).toBe(ROOM)
      const { step } = states.at(-1)!
      expect(isSaidBy(says!, step, CONFIG)).toBe(true)
      expect(isSaidBy(says!, step - 1, CONFIG)).toBe(false)
    }
  })

  it("isn't disturbed or woken by who comes, runs or uses the door", () => {
    const { hallwayEntrance, interiorEntrance } = guestRooms[ROOM]
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    let state = run(withPlayers(atDoor, hallwayEntrance), 3 * SECOND, {
      ann: { ...NO_INPUT, moveY, runs: true },
    })
    expect(roomAt(innWorld, state.players[0].place)).toBe(ROOM)
    state = run(withPlayers(state, hallwayEntrance), 1, { ann: PRESS })
    expect(state.doors[DOOR.id]).toBe(false)
    expect(guestIn(state).disturbed).toBeUndefined()
    expect(guestIn(state).woken).toBeUndefined()
    // Nor before they have shouted, behind the door that somebody opens
    const ready = run(withPlayers(game, away(upTiles - 1)), 10 * SECOND)
    const opened = run(withPlayers(ready, hallwayEntrance), 1, { ann: PRESS })
    expect(guestIn(opened).says?.line).toBe("leak")
    expect(guestIn(run(opened, SECOND)).disturbed).toBeUndefined()
  })

  it("doesn't sleep, read or work until it is fixed, by night or day", () => {
    let state = withPlayers(waitingInside, FAR)
    for (let i = 0; i < CONFIG.stepsPerDay; i += 1) {
      state = tick(innWorld, state, {})
      expect(guestIn(state).doing).toBe("standsBy")
    }
  })
})

describe("fixing the leak", () => {
  const { hold } = interactionsOf(
    innWorld,
    waitingInside,
    waitingInside.players[0],
    CONFIG,
  )

  it("is a job for E, only while it drips", () => {
    expect(hold).toMatchObject({ type: "leak", workSteps, work: 0, ...puddle })
    for (const leaks of ["notYet", "fixed"] as const) {
      const state = { ...waitingInside, leaks: { [ROOM]: leaks } }
      expect(
        interactionsOf(innWorld, state, state.players[0], CONFIG).hold,
      ).toBeNull()
    }
  })

  it("takes one player its time, and two together half of it", () => {
    const alone = fixing(waitingInside, ["ann"])
    expect(alone.filter(isDripping).at(-1)!.leaks[ROOM]).toEqual({
      work: workSteps - 1,
    })
    expect(alone.length - 1).toBe(workSteps)
    const both = withPlayers(waitingInside, besideLeak, {
      ...besideLeak,
      x: puddle.x,
    })
    expect(fixing(both, ["ann", "bob"]).length - 1).toBe(workSteps / 2)
    // Bob in another room doesn't help.
    const apart = withPlayers(
      waitingInside,
      besideLeak,
      rooms["room-1"].markers.entrance,
    )
    expect(fixing(apart, ["ann", "bob"]).length - 1).toBe(workSteps)
  })

  it("is slowly undone while nobody works on it", () => {
    const half = run(tick(innWorld, waitingInside, { ann: PRESS }), 20, {
      ann: HOLD,
    })
    const { work } = half.leaks[ROOM] as { work: number }
    expect(run(half, 5).leaks[ROOM]).toEqual({ work: work - 5 })
  })

  it("gets a thank you, and then they go to bed if they are still tired", () => {
    expect(guestIn(fixed).says).toEqual({
      line: "leakFixed",
      since: fixed.step,
    })
    const states = statesUntil(fixed, (state) => isAsleep(guestIn(state)))
    expect(states.length).toBeLessThan(10 * SECOND)
    expect(guestIn(states.at(-1)!).place).toSatisfy(isInBedOf(ROOM))
    expect(guestIn(states.at(-1)!).says).toBeUndefined()
    expect(states.at(-1)!.leaks[ROOM]).toBe("fixed")
    // Ann was there all along, so she disturbed nobody.
    expect(guestIn(states.at(-1)!).disturbed).toBeUndefined()
  })

  it("is thanked for in full before they go anywhere", () => {
    const { says, place } = guestIn(fixed)
    const gone = statesUntil(
      fixed,
      (state) => guestIn(state).says === undefined,
    ).at(-1)!
    expect(isSaidBy(says!, gone.step - 1, CONFIG)).toBe(false)
    expect(isSaidBy(says!, gone.step, CONFIG)).toBe(true)
    expect(guestIn(run(fixed, gone.step - fixed.step - 1)).place).toEqual(place)
  })

  it("has them read by day, and noise wakes them again as before", () => {
    const day = 12 * 60
    const step = fixed.playFrom! + stepsIn(day - CONFIG.startMinute, CONFIG)
    const guests = fixed.guests.map((guest) => ({
      ...outOfBed(guest),
      ...(guest.room === ROOM && awakeSince(day)),
    }))
    const states = statesUntil({ ...fixed, step, guests }, (state) =>
      isInBed(guestIn(state)),
    )
    expect(guestIn(states.at(-1)!).doing).toBe("reading")
    expect(minutesAt(playStepAt(states.at(-1)!), CONFIG)).toBeGreaterThan(day)
  })
})

describe("what the leak costs its guest", () => {
  const { costsAfter, costsMoreAfter } = CONFIG.leak
  const lasting = (minutes: number) => {
    const states = [shouting]
    const most = stepsIn(minutes, CONFIG)
    while (states.length <= most)
      states.push(tick(innWorld, states.at(-1)!, {}))
    return guestIn(states.at(-1)!)
  }

  it("is nothing if it is fixed soon, then a star, and two in the end", () => {
    const { ready, leak } = CONFIG.stars
    expect(leak).toBeLessThan(0)
    expect(happinessOf(lasting(costsAfter - 1))).toBe(ready)
    const some = lasting(costsAfter + 1)
    expect(stayOf(some)).toEqual({ stars: ready + leak, reasons: ["leak"] })
    expect(happinessOf(lasting(costsMoreAfter - 1))).toBe(ready + leak)
    expect(stayOf(lasting(costsMoreAfter + 1))).toEqual({
      ...{ stars: ready + 2 * leak, reasons: ["leak"] },
    })
    expect(happinessOf(lasting(2 * costsMoreAfter))).toBe(ready + 2 * leak)
  })

  it("counts no further once it is fixed, and is nobody else's", () => {
    const later = run(fixed, stepsIn(costsMoreAfter, CONFIG))
    expect(happinessOf(guestIn(later))).toBe(CONFIG.stars.ready)
    expect(guestIn(later).leaked).toBe(guestIn(fixed).leaked)
    for (const guest of later.guests)
      if (guest.room !== ROOM) expect(guest.leaked).toBeUndefined()
  })
})

describe("the report", () => {
  /** All is done, but for the leak. */
  const doneIn = (state: GameState): GameState => ({
    ...{ ...state, mud: [], report: 0 },
    guests: state.guests.filter(({ wasHere }) => wasHere),
    players: state.players.map(({ id, place }) => ({ id, place })),
  })

  it("waits until a leak that has started is fixed", () => {
    const steps = 2 * CONFIG.reportSteps
    expect(run(doneIn(atDoor), steps).report).toBe(0)
    expect(run(doneIn(game), steps).report).toBeTypeOf("object")
    expect(run(doneIn(fixed), steps).report).toBeTypeOf("object")
  })
})

describe.each(Object.keys(CONFIG.traits) as TraitId[])(
  "the first morning, whose guest in the room that leaks is secretly: %s",
  (trait) => {
    const seeds = Array.from({ length: 200 }, (_, seed) => seed).filter(
      (seed) =>
        guestIn(createGame(innWorld, { seed, players: ["ann"] })).trait ===
        trait,
    )
    const start: GameState = {
      ...createGame(innWorld, { seed: seeds[0], players: ["ann", "bob"] }),
      report: null,
    }

    it.each([0, 1, 2, 4])(
      "has them come to their door and shout, %i hours on",
      (hours) => {
        const later = run(start, stepsIn(hours * 60, CONFIG))
        const near = withPlayers(later, away(shoutTiles))
        const states = statesUntil(near, isDripping, {}, 10 * SECOND)
        expect(guestIn(states.at(-1)!).says?.line).toBe("leak")
        for (const state of [later, states.at(-1)!])
          expect(stateOf(state, innWorld)).toBe(state)
      },
    )

    it("has them go back to bed once it is fixed, or stay up if nearly rested", () => {
      const calm = statesUntil(
        {
          ...fixed,
          guests: fixed.guests.map((guest) =>
            guest.room === ROOM
              ? { ...guest, trait, tired: guestIn(start).tired }
              : guest,
          ),
        },
        (state) => isInBed(guestIn(state)),
      ).at(-1)!
      const { level } = guestIn(start).tired
      const isTired = level > CONFIG.tiredness.nearlyRestedAt
      expect(guestIn(calm).doing).toBe(isTired ? "sleeping" : "reading")
    })

    it("has the report come once all is done, with everybody settled in", () => {
      const done: GameState = {
        ...{ ...start, mud: [], report: 0 },
        guests: start.guests.filter(({ wasHere }) => wasHere),
      }
      expect(run(done, 2 * CONFIG.reportSteps).report).toBeTypeOf("object")
    })
  },
)

it("makes states that others take, and that are saved as they are", () => {
  const all = [...shouted, outside, atDoor, waitingInside, fixed]
  const goingIn = statesUntil(inside, (state) => {
    const { place } = guestIn(state)
    return place.y === guestRooms[ROOM].guestDestination.y
  })
  const goingToBed = statesUntil(fixed, (state) => isInBed(guestIn(state)))
  for (const each of [...all, ...goingIn, ...goingToBed]) {
    // The walk-in left mud where no save keeps it.
    const state = { ...each, mud: [] }
    expect(stateOf(state, innWorld)).toBe(state)
    const read = readSave(writeSave(state), { world: innWorld })
    if (!read.ok) throw new Error("It can't be read")
    expect(read.state).toEqual(state)
  }
})
