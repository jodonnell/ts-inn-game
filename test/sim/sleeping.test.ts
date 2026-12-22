import { describe, expect, it } from "vitest"
import { isAsleep } from "@/src/sim/beds"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { isWithin } from "@/src/sim/reach"
import { buildWorld, roomAt, type Sleeper } from "@/src/sim/world"
import { dryInnPlan } from "../dryInn"

const SLEEPERS: Readonly<Record<string, readonly Sleeper[]>> = {
  "room-1": [{ personality: "easygoing", cameOn: -1, checksOut: 1 }],
  "room-3": [
    { personality: "hurried", cameOn: -1, checksOut: 2 },
    { personality: "ordinary", cameOn: -1, checksOut: 3 },
  ],
}

/** The inn with people asleep in some of its rooms, and in no others. */
const world = buildWorld({
  ...dryInnPlan,
  guestRooms: Object.fromEntries(
    Object.entries(dryInnPlan.guestRooms).map(([name, room]) => [
      name,
      { ...room, sleepers: SLEEPERS[name] ?? [] },
    ]),
  ),
})
const game = createGame(world, { seed: 1, players: ["ann"] })
const sleepers = game.guests.filter(isAsleep)
const bedOf = (room: string) =>
  world.rooms[room].fixtures.find(({ type }) => type === "bed")!

/** Ann right by the bed of room 3, with more changed. */
const byBed = (change: Partial<GameState> = {}): GameState => {
  const { x, y, height } = bedOf("room-3")
  const place = { x: x - CONFIG.playerHalfSize, y: y + height / 2 }
  return { ...game, players: [{ id: "ann", place }], ...change }
}

describe("guests who are asleep as a game starts", () => {
  it("are each in a spot of their own in the bed of their room", () => {
    expect(sleepers.map(({ room }) => room).toSorted()).toEqual([
      ...["room-1", "room-3", "room-3"],
    ])
    for (const { room, place } of sleepers) {
      expect(roomAt(world, place)).toBe(room)
      expect(isWithin(place, bedOf(room!))).toBe(true)
    }
    const spots = sleepers.map(({ place: { x, y } }) => `${x}, ${y}`)
    expect(new Set(spots).size).toBe(sleepers.length)
    expect(new Set(game.guests.map(({ id }) => id)).size).toBe(4)
  })

  it("are who the world says, each with a day to check out", () => {
    for (const [room, those] of Object.entries(SLEEPERS)) {
      const inRoom = sleepers.filter((each) => each.room === room)
      expect(inRoom).toMatchObject(those)
    }
  })

  it("have the key of their room, and nobody has the others", () => {
    for (const [room, holder] of Object.entries(game.keys)) {
      const [first] = sleepers.filter((each) => each.room === room)
      expect(holder).toEqual(first ? { kind: "guest", id: first.id } : "rack")
    }
  })

  it("sleep on, whoever comes in", () => {
    let state = byBed()
    const walk = { ann: { ...NO_INPUT, moveY: 1 } } as const
    for (let i = 0; i < 40; i += 1) state = tick(world, state, walk)
    expect(state.guests.filter(isAsleep)).toEqual(sleepers)
  })

  it("are each disturbed by whoever comes into their own room", () => {
    const comers = { ann: "room-1", bob: "room-3" }
    /** Those disturbed once these have walked into their rooms. */
    const disturbedBy = (ids: readonly (keyof typeof comers)[]) => {
      const entrances = ids.map((id) => world.guestRooms[comers[id]])
      let state: GameState = {
        ...game,
        doors: Object.fromEntries(
          Object.keys(game.doors).map((id) => [id, true]),
        ),
        players: ids.map((id, i) => ({
          id,
          place: entrances[i].hallwayEntrance,
        })),
      }
      const inputs = Object.fromEntries(
        entrances.map(({ hallwayEntrance: from, interiorEntrance: to }, i) => [
          ids[i],
          { ...NO_INPUT, moveY: Math.sign(to.y - from.y) as -1 | 1 },
        ]),
      )
      for (let i = 0; i < CONFIG.stepsPerSecond; i += 1)
        state = tick(world, state, inputs)
      const { ready, disturbed, hungover } = CONFIG.stars
      const those = state.guests.filter((guest) => guest.disturbed)
      for (const guest of those)
        expect(stayOf(guest)?.stars).toBe(
          ready + disturbed + (guest.hungover ? hungover : 0),
        )
      return those.map(({ room }) => room).toSorted()
    }
    expect(disturbedBy(["ann"])).toEqual(["room-1"])
    expect(disturbedBy(["ann", "bob"])).toEqual(["room-1", "room-3", "room-3"])
  })

  it("can't be talked to", () => {
    const state = byBed()
    expect(interactionsOf(world, state, state.players[0], CONFIG).tap).toBe(
      null,
    )
  })

  it("make a state that others take, and that is saved as it is", () => {
    expect(stateOf(game, world)).toBe(game)
    const read = readSave(writeSave(game), { world })
    expect(read.ok && read.state).toEqual(game)
  })

  it("are happy with their room, which was ready", () => {
    const { ready } = CONFIG.stars
    for (const sleeper of sleepers)
      expect(stayOf(sleeper)).toEqual({ stars: ready, reasons: [] })
  })

  it("don't keep the report from coming, which isn't of their stay", () => {
    const quiet = { ...game, mud: [], guests: sleepers }
    let state: GameState = quiet
    for (let i = 0; i < CONFIG.reportSteps; i += 1)
      state = tick(world, state, {})
    expect(state.report).toMatchObject({ stay: null })
  })

  it("don't stand in for the guest at the desk in the report", () => {
    const [walkIn] = game.guests.filter((guest) => !isAsleep(guest))
    const { guestDestination: place } = world.guestRooms["room-5"]
    const settled = { ...walkIn, plan: "stay", room: "room-5", place } as const
    let state: GameState = {
      ...game,
      mud: [],
      guests: [...sleepers, { ...settled, waited: 0 }],
    }
    for (let i = 0; i < CONFIG.reportSteps; i += 1)
      state = tick(world, state, {})
    expect(state.report).toMatchObject({ stay: { stars: CONFIG.stars.ready } })
  })
})

describe("a guest who has settled in", () => {
  const room = "room-5"
  const bed = bedOf(room)
  const [walkIn] = game.guests.filter((guest) => !isAsleep(guest))
  const { guestDestination, hallwayEntrance } = world.guestRooms[room]
  const door = world.rooms.hallway.doors.find(({ to }) => to.room === room)!
  /**
   * In their room, which was ready, with Ann in the hallway and Bob far off, and
   * no report to come that would keep them from walking.
   */
  const settled: GameState = {
    ...game,
    fixtures: { ...game.fixtures, [bed.id]: { done: true, work: 0 } },
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    report: null,
    players: [
      { id: "ann", place: hallwayEntrance },
      { id: "bob", place: world.desk },
    ],
    doors: { ...game.doors, [door.id]: true },
    keys: { ...game.keys, [room]: { kind: "guest", id: walkIn.id } },
    guests: [
      ...sleepers,
      { ...walkIn, plan: "stay", room, place: guestDestination, waited: 0 },
    ],
  }
  const guestIn = ({ guests }: GameState) =>
    guests.find(({ id }) => id === walkIn.id)!
  /** Every state until they are asleep, if they ever are. */
  const untilAsleep = (start: GameState) => {
    const states = [start]
    while (!isAsleep(guestIn(states.at(-1)!)) && states.length < 400)
      states.push(tick(world, states.at(-1)!, {}))
    return states
  }
  const inBed = untilAsleep(settled).at(-1)!

  it("walks to the side of their bed, and then sleeps in it", () => {
    const states = untilAsleep(settled).map(guestIn)
    const last = states.pop()!
    expect(isAsleep(last)).toBe(true)
    expect(isWithin(last.place, bed)).toBe(true)
    for (const [i, { place }] of states.entries()) {
      expect(isWithin(place, bed)).toBe(false)
      const before = states[i - 1]?.place ?? place
      expect(
        Math.hypot(place.x - before.x, place.y - before.y),
      ).toBeLessThanOrEqual(CONFIG.guestSpeed + 1)
    }
    // No further from it than one who stands right beside it
    const { x, y } = states.at(-1)!.place
    const beside = CONFIG.playerHalfSize + CONFIG.guestSpeed
    expect(x).toBeGreaterThanOrEqual(bed.x - beside)
    expect(x).toBeLessThanOrEqual(bed.x + bed.width + beside)
    expect(y).toBeGreaterThanOrEqual(bed.y - beside)
    expect(y).toBeLessThanOrEqual(bed.y + bed.height + beside)
  })

  it("stays up in a room without a bed", () => {
    const { [room]: own, ...others } = world.rooms
    const bare = {
      ...world,
      rooms: { ...others, [room]: { ...own, fixtures: [] } },
    }
    const next = tick(bare, settled, {})
    expect(guestIn(next)).toEqual(guestIn(settled))
  })

  it("gets in from the far side if something stands at the near one", () => {
    const own = world.rooms[room]
    const middle = bed.x + bed.width / 2
    const [near] = untilAsleep(settled).slice(-2).map(guestIn)
    expect(near.place.x).toBeLessThan(middle)
    const { width, height } = bed
    const chest = { x: bed.x - width, y: bed.y, width, height }
    const furniture = [
      ...own.furniture,
      { ...chest, kind: "wardrobe" as const },
    ]
    const blocked = {
      ...world,
      rooms: { ...world.rooms, [room]: { ...own, furniture } },
    }
    let state = settled
    for (let i = 0; i < 400 && !isAsleep(guestIn(state)); i += 1)
      state = tick(blocked, state, {})
    expect(isAsleep(guestIn(state))).toBe(true)
    expect(guestIn(state).place.x).toBeGreaterThan(middle)
  })

  it("sleeps on, and still has their key, room and stay", () => {
    let state: GameState = { ...inBed, mud: [], report: 0 }
    for (let i = 0; i < 100; i += 1) state = tick(world, state, {})
    expect(guestIn(state)).toEqual(guestIn(inBed))
    expect(state.keys[room]).toEqual({ kind: "guest", id: walkIn.id })
    expect(stayOf(guestIn(state))).toEqual(stayOf(guestIn(settled)))
    expect(state.report).toMatchObject({ stay: { stars: CONFIG.stars.ready } })
  })

  it("stays up while somebody talks to them", () => {
    const talk = { guest: walkIn.id, line: "settledIn", since: 0 } as const
    const [ann, bob] = settled.players
    const place = guestDestination
    let state: GameState = {
      ...settled,
      players: [{ ...ann, place, talk }, bob],
    }
    for (let i = 0; i < CONFIG.stepsPerSecond; i += 1)
      state = tick(world, state, {})
    expect(state.players[0].talk).toBeDefined()
    expect(guestIn(state).place).toEqual(guestDestination)
    expect(isAsleep(guestIn(state))).toBe(false)
  })

  it("is disturbed in their sleep by whoever comes in, and by nobody else", () => {
    expect(guestIn(inBed).disturbed).toBeUndefined()
    const { interiorEntrance } = world.guestRooms[room]
    const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
    let state = inBed
    for (let i = 0; i < CONFIG.stepsPerSecond; i += 1)
      state = tick(world, state, { ann: { ...NO_INPUT, moveY } })
    expect(roomAt(world, state.players[0].place)).toBe(room)
    expect(guestIn(state)).toEqual({ ...guestIn(inBed), disturbed: true })
    expect(state.guests.filter(({ id }) => id !== walkIn.id)).toEqual(sleepers)
  })

  it("can't be talked to in bed", () => {
    const place = {
      x: bed.x - CONFIG.playerHalfSize,
      y: bed.y + bed.height / 2,
    }
    const [ann, bob] = inBed.players
    const state = { ...inBed, players: [{ ...ann, place }, bob] }
    expect(interactionsOf(world, state, state.players[0], CONFIG).tap).toBe(
      null,
    )
  })

  it("sees no bag that is put down in their room while they sleep", () => {
    const { x, y } = guestDestination
    const bags = { "bag-a": { kind: "floor", x, y } } as const
    let next: GameState = { ...inBed, bags }
    for (let i = 0; i <= CONFIG.minds.steps; i += 1)
      next = tick(world, next, {})
    expect(guestIn(next).sawLitter).toBeUndefined()
  })

  it("makes a state that others take, and that is saved as it is", () => {
    expect(stateOf(inBed, world)).toBe(inBed)
    const read = readSave(writeSave(inBed), { world })
    expect(read.ok && read.state).toEqual(inBed)
  })
})

describe("offering a room to a guest", () => {
  const { place, id } = game.guests.find(({ plan }) => plan === "wait")!
  /** What Ann can answer once the guest has asked, with these others there. */
  const choicesWith = (others: readonly Guest[]) => {
    const talk = { guest: id, line: "needsRoom", since: 0 } as const
    const state = {
      ...game,
      step: 1000,
      players: [{ id: "ann", place, talk }],
      guests: [...game.guests.filter((guest) => !isAsleep(guest)), ...others],
    }
    return toldTo(world, state, "ann")!.choices
  }

  it("leaves out the master bedroom while somebody has it", () => {
    expect(choicesWith([])).toContain("offerMaster")
    expect(choicesWith([])).toContain("letThemChoose")
    expect(choicesWith(sleepers)).not.toContain("offerMaster")
    expect(choicesWith(sleepers)).not.toContain("letThemChoose")
    expect(choicesWith(sleepers)).toContain("noRoomTonight")
  })
})
