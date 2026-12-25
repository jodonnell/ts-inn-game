import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { amountFor } from "@/src/sim/money"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { doorOf } from "@/src/sim/doors"
import { isFreeOf } from "@/src/sim/children"
import {
  haveLeft,
  asleepAt,
  childrenLeftAt,
  isMorningAfter,
  leavingOf,
  sighOf,
} from "@/src/sim/morningAfter"
import { jobsIn } from "@/src/sim/jobs"
import { toDoFor } from "@/src/sim/toDo"
import { litterIn } from "@/src/sim/litter"
import { isReserved } from "@/src/sim/reserved"
import type { GameState, Guest } from "@/src/sim/state"
import { frontDoorOf, visitorAt, withVisitorInBed } from "@/src/sim/visitor"
import { saidByVisitor } from "@/src/sim/visit"
import { VISITOR } from "@/src/sim/ending"
import { findRoom, middleOf, roomAt } from "@/src/sim/world"
import { bookedInn as inn } from "../bookedInn"
import { SERVED } from "../ending"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { awakeSince, outOfBed } from "./tired"
import { heardAt } from "@/src/sim/hearing"

/** Somebody has had the key of the master bedroom. */
const night: GameState = (() => {
  const state = fridayNight(inn)
  const visit = { served: state.playFrom! + SERVED.visit.served }
  const key = { kind: "guest", id: VISITOR } as const
  return { ...state, visit, keys: { ...state.keys, [MASTER_BEDROOM]: key } }
})()
/** The game as it is then, with nobody having played until then. */
const then = (minutes: number): GameState => at(night, minutes)
const childrenIn = (state: GameState) => childrenLeftAt(inn, state, 0, CONFIG)
const MORNING = DAY + 7 * HOUR
const LOBBY = roomAt(inn, inn.desk)

it("is worked out once for each config, as rules may ask by turns", () => {
  const other = { ...CONFIG }
  const [one, two] = [CONFIG, other].map((config) => asleepAt(inn, config))
  expect(one.length).toBeGreaterThan(0)
  expect(asleepAt(inn, CONFIG)).toBe(one)
  expect(asleepAt(inn, other)).toBe(two)
})

/** Every state from the time at which they are about to leave until 9 AM. */
const leaving = (() => {
  const states = [then(DAY + CONFIG.morningAfter.leaves - 1)]
  while (minutesOf(states.at(-1)!) < DAY + 9 * HOUR)
    states.push(frozenTick(inn, states.at(-1)!))
  return states
})()

describe("the children on the morning after", () => {
  it("are only there from the start of the second day until they have gone", () => {
    const hours = [22, DAY / HOUR + 3, DAY / HOUR + 5, DAY / HOUR + 8]
    const later = [DAY / HOUR + 9, DAY / HOUR + 20, (2 * DAY) / HOUR + 7]
    const isThere = [...hours, ...later].map((hour) => {
      const state = then(hour * HOUR)
      expect(childrenIn(state).length > 0).toBe(
        isMorningAfter(inn, state, CONFIG),
      )
      return childrenIn(state).length > 0
    })
    expect(isThere).toEqual([false, false, true, true, false, false, false])
  })

  it("sleep all over the lobby and the hallway, and one by the beds of players", () => {
    const children = childrenIn(then(MORNING))
    const roomsOf = children.map(({ place }) => findRoom(inn, place))
    const count = (room: string) =>
      roomsOf.filter((each) => each === room).length
    expect(count(LOBBY)).toBeGreaterThan(8)
    expect(count("hallway")).toBeGreaterThan(2)
    expect(count(roomAt(inn, inn.playerStarts[0]))).toBe(1)
    expect(children.every(({ up }) => up === 0)).toBe(true)
    const on = new Set(children.map((child) => child.on))
    for (const piece of [
      "desk",
      "settee",
      "armchair",
      "cart",
      "games",
      "under",
    ])
      expect(on, piece).toContain(piece)
    // Whoever is on nothing is in nothing.
    for (const { on, place } of children)
      if (on === "floor" && findRoom(inn, place) === LOBBY)
        expect(isFreeOf(inn, place, CONFIG)).toBe(true)
  })

  it("pack the master bedroom, on everything in it, and are in its bathroom too", () => {
    const { bathroom } = inn.guestRooms[MASTER_BEDROOM]
    const all = childrenIn(then(MORNING))
    // As many as ran in
    expect(all).toHaveLength(CONFIG.children.count)
    const inRoom = (room: string) =>
      all.filter(({ place }) => findRoom(inn, place) === room)
    const there = inRoom(MASTER_BEDROOM)
    expect(there.length).toBeGreaterThan(12)
    expect(inRoom(bathroom!).length).toBeGreaterThan(0)
    expect(new Set(there.map(({ on }) => on))).toEqual(
      new Set(["floor", "heap", "bed", "chair"]),
    )
    // Those on the floor lie beside each other, and in nothing.
    const { walls, furniture, fixtures } = inn.rooms[MASTER_BEDROOM]
    const onFloor = there.filter(({ on }) => on === "floor")
    onFloor.forEach(({ place }, i) => {
      for (const { x, y, width, height } of [
        ...walls,
        ...furniture,
        ...fixtures,
      ])
        expect(
          place.x > x &&
            place.x < x + width &&
            place.y > y &&
            place.y < y + height,
        ).toBe(false)
      for (const other of onFloor.slice(i + 1))
        expect(
          Math.hypot(place.x - other.place.x, place.y - other.place.y),
        ).toBeGreaterThan(CONFIG.unitsPerTile / 2)
    })
  })

  it("leave no room without anybody seeing to a door", () => {
    const door = frontDoorOf(inn)!
    for (const { on, place } of childrenIn(then(MORNING))) {
      if (on !== "floor") continue
      const doors = Object.values(inn.rooms).flatMap((room) => room.doors)
      for (const { x, y, width, height } of [door, ...doors])
        expect(
          place.x > x &&
            place.x < x + width &&
            place.y > y &&
            place.y < y + height,
        ).toBe(false)
    }
  })

  it("roll out of the way of who walks over the floor", () => {
    const state = then(MORNING)
    const [child] = childrenIn(state).filter(({ on }) => on === "floor")
    const place = {
      x: Math.round(child.place.x) + 100,
      y: Math.round(child.place.y),
    }
    const beside = { ...state, players: [{ id: "ann", place }] }
    const near = childrenIn(beside)
      .filter(({ on }) => on === "floor")
      .map((each) => Math.hypot(each.place.x - place.x, each.place.y - place.y))
    expect(Math.min(...near) / CONFIG.unitsPerTile).toBeGreaterThan(0.4)
  })

  it("let a game that is saved then load again", () => {
    for (const state of [then(MORNING), ...leaving.slice(0, -1)].filter(
      (_, i) => i % 40 === 0,
    ))
      expect(stateOf(JSON.parse(JSON.stringify(state)), inn)).toEqual(state)
  })
})

describe("how long it is until the children have left", () => {
  const leavingIn = (state: GameState) => leavingOf(inn, state, CONFIG)
  const wakeAt = DAY + CONFIG.bedtime.wakeAt

  it("is told from when players get up until the front door shuts behind the last", () => {
    expect(leavingIn(then(wakeAt - 1))).toBeNull()
    const first = leavingIn(then(wakeAt))!
    expect(first.since).toBe(0)
    const end = leaving.findIndex((state) => leavingIn(state) === null)
    expect(end).toBeGreaterThan(0)
    const door = frontDoorOf(inn)!.id
    expect(leaving[end - 1].doors[door]).toBe(true)
    // None of them goes through it any more, but only Sally, who comes in.
    for (const state of leaving.slice(end)) {
      const isSallys = state.maid.here?.through !== undefined
      if (!isSallys) expect(state.doors[door]).toBe(false)
      expect(leavingIn(state)).toBeNull()
      for (const { place } of childrenIn(state))
        expect(findRoom(inn, place)).toBe(roomAt(inn, inn.wayOut!))
    }
  })

  it("counts down as the time goes by", () => {
    const first = leavingIn(then(wakeAt))!
    for (const state of [then(MORNING), leaving[0]]) {
      const { since, left } = leavingIn(state)!
      const steps = state.step - then(wakeAt).step
      expect(since).toBeCloseTo(steps / CONFIG.stepsPerSecond)
      expect(since + left).toBeCloseTo(first.left)
    }
  })

  it("is not told in the night, on other mornings, or with no children there", () => {
    const state = then(MORNING)
    const asleep = state.players.map((player) => ({ ...player, inBed: 0 }))
    expect(leavingIn({ ...state, players: asleep })).toBeNull()
    expect(leavingIn({ ...state, visit: null })).toBeNull()
    expect(leavingIn({ ...state, playFrom: null })).toBeNull()
    for (const day of [-1, 1, 2])
      expect(leavingIn(then(MORNING + day * DAY))).toBeNull()
  })
})

describe("who brought the children", () => {
  const bed = inn.rooms[MASTER_BEDROOM].fixtures.find(
    ({ type }) => type === "bed",
  )!
  const inBed = (state: GameState) =>
    withVisitorInBed(inn, state, CONFIG).guests.find(({ id }) => id === VISITOR)

  it("is asleep in the bed of the master bedroom until it is time", () => {
    const { place, doing, room } = inBed(then(MORNING))!
    expect(doing).toBe("sleeping")
    expect(room).toBe(MASTER_BEDROOM)
    expect(place.x > bed.x && place.x < bed.x + bed.width).toBe(true)
    expect(place.y > bed.y && place.y < bed.y + bed.height).toBe(true)
    // They are no guest of the game, and in no other morning.
    expect(then(MORNING).guests.map(({ id }) => id)).not.toContain(VISITOR)
    for (const other of [
      { ...then(MORNING), visit: null },
      then(MORNING + DAY),
    ])
      expect(withVisitorInBed(inn, other, CONFIG)).toBe(other)
  })

  it("gets up beside it, and walks from there", () => {
    const from = then(DAY + CONFIG.morningAfter.leaves - 3)
    const states = [from]
    while (!visitorAt(inn, states.at(-1)!, CONFIG))
      states.push(frozenTick(inn, states.at(-1)!))
    const { doing } = inBed(states.at(-2)!)!
    expect(doing).toMatchObject({ rises: CONFIG.riseSteps, from: "bed" })
    const up = states.at(-1)!
    expect(inBed(up)).toBeUndefined()
    const { place } = visitorAt(inn, up, CONFIG)!
    expect(roomAt(inn, place)).toBe(MASTER_BEDROOM)
    const far = Math.max(bed.x - place.x, place.x - bed.x - bed.width)
    expect(far).toBeGreaterThan(0)
    expect(far).toBeLessThan(CONFIG.unitsPerTile)
  })

  it("has nobody make the bed they lie in, or see what is left to do there", () => {
    const place = inn.guestRooms[MASTER_BEDROOM].interiorEntrance
    const unmade = (state: GameState): GameState => ({
      ...state,
      players: [{ id: "ann", place }],
      fixtures: { ...state.fixtures, [bed.id]: { done: false, work: 0 } },
    })
    const isJob = (state: GameState) =>
      jobsIn(inn, unmade(state), MASTER_BEDROOM, CONFIG).some(
        ({ id }) => id === bed.id,
      )
    const isSeen = (state: GameState) => {
      const now = unmade(state)
      return toDoFor(inn, now, now.players[0], CONFIG).things.length > 0
    }
    const [asleep, gone] = [then(MORNING), then(DAY + 10 * HOUR)]
    expect([isJob(asleep), isJob(gone)]).toEqual([false, true])
    expect([isSeen(asleep), isSeen(gone)]).toEqual([false, true])
  })
})

describe("how the children leave", () => {
  it("is with who brought them, out of the master bedroom to the desk", () => {
    const seen = leaving.flatMap((state) => {
      const visitor = visitorAt(inn, state, CONFIG)
      return visitor ? [{ state, place: visitor.place }] : []
    })
    expect(roomAt(inn, seen[0].place)).toBe(MASTER_BEDROOM)
    const [speaks] = seen.filter(({ state }) =>
      saidByVisitor(inn, state, CONFIG),
    )
    expect(roomAt(inn, speaks.place)).toBe(LOBBY)
    expect(saidByVisitor(inn, speaks.state, CONFIG)!.line).toBe("sleptWell")
    expect(roomAt(inn, seen.at(-1)!.place)).toBe(roomAt(inn, inn.wayOut!))
  })

  it("has them all up and out of the front door by 9, without a jump", () => {
    let last = childrenIn(leaving[0])
    const count = last.length
    const gone = new Set<number>()
    const through = new Set<number>()
    for (const state of leaving) {
      const children = childrenLeftAt(inn, state, 0, CONFIG)
      children.forEach(({ which, place }) => {
        const before = last.find((each) => each.which === which)!
        const far = Math.hypot(
          place.x - before.place.x,
          place.y - before.place.y,
        )
        expect(far / CONFIG.unitsPerTile).toBeLessThan(0.5)
        if (findRoom(inn, place) === roomAt(inn, inn.wayOut!))
          through.add(which)
      })
      const there = new Set(children.map(({ which }) => which))
      for (const { which } of last) if (!there.has(which)) gone.add(which)
      last = children
    }
    expect(last).toEqual([])
    expect(gone.size).toBe(count)
    expect(through.size).toBe(count)
  })

  it("wakes nobody before they are told", () => {
    const [speaks] = leaving.filter((state) =>
      saidByVisitor(inn, state, CONFIG),
    )
    expect(childrenIn(speaks).every(({ up }) => up === 0)).toBe(true)
  })

  it("opens the doors on their way, and shuts them behind the last", () => {
    const doors = [frontDoorOf(inn)!.id, doorOf(inn, MASTER_BEDROOM)!.id]
    for (const door of doors) {
      expect(leaving.some((state) => state.doors[door])).toBe(true)
      const left = leaving.find((state) => haveLeft(inn, state, CONFIG))!
      expect(left.doors[door]).toBe(false)
    }
    // Nobody walks through a shut one.
    for (const state of leaving)
      for (const { id, doorway } of Object.values(inn.rooms).flatMap(
        (room) => room.doors,
      )) {
        const { x, y, width, height } = doorway!
        const isThrough = childrenIn(state).some(
          ({ up, place }) =>
            up === 1 &&
            place.x > x &&
            place.x < x + width &&
            place.y > y &&
            place.y < y + height,
        )
        if (isThrough) expect(state.doors[id], id).toBe(true)
      }
  })

  it("is no more to come once they are gone, nor in a game without their visit", () => {
    let state = leaving.at(-1)!
    for (let i = 0; i < CONFIG.answerSteps; i += 1)
      state = frozenTick(inn, state)
    expect(state.visit).toBeNull()
    const without = { ...then(MORNING), visit: null }
    expect(childrenIn(without)).toEqual([])
    expect(isReserved(inn, without, MASTER_BEDROOM)).toBe(false)
  })

  it("leaves the key on its hook", () => {
    expect(leaving[0].keys[MASTER_BEDROOM]).not.toBe("rack")
    expect(leaving.at(-1)!.keys[MASTER_BEDROOM]).toBe("rack")
  })

  it("pays for the master bedroom, once, and more than its price, as they are very pleased", () => {
    const [before, after] = [leaving[0], leaving.at(-1)!]
    const price = CONFIG.roomPrices[MASTER_BEDROOM]
    expect(amountFor(price, CONFIG.stars.most, CONFIG)).toBeGreaterThan(price)
    const paid = after.payments.slice(before.payments.length)
    expect(paid.filter(({ room }) => room === MASTER_BEDROOM)).toMatchObject([
      {
        amount: amountFor(price, CONFIG.stars.most, CONFIG),
        ...{ fullPrice: price, stars: CONFIG.stars.most },
      },
    ])
  })
})

it("pays for no room whose guest has not left yet", () => {
  const { room, id } = night.guests[0]
  const keys = {
    ...night.keys,
    [MASTER_BEDROOM]: { kind: "guest", id } as const,
  }
  expect(room).not.toBeNull()
  let state: GameState = {
    ...then(DAY + CONFIG.morningAfter.leaves - 1),
    ...{ keys, payments: [] },
  }
  while (isMorningAfter(inn, state, CONFIG)) state = frozenTick(inn, state)
  expect(state.payments.map(({ guest }) => guest)).not.toContain(VISITOR)
  expect(state.keys[MASTER_BEDROOM]).toEqual(keys[MASTER_BEDROOM])
})

describe("the mess that the children have made", () => {
  const states = [then(DAY + CONFIG.newDay - 1)]
  while (!isMorningAfter(inn, states.at(-1)!, CONFIG))
    states.push(frozenTick(inn, states.at(-1)!))
  const [before, after] = states.slice(-2)
  const lying = (state: GameState) =>
    [LOBBY, "hallway"].flatMap((room) => litterIn(inn, state, room, CONFIG))

  it("is there as the day begins, on the floor that anybody can get to", () => {
    expect(before.mud).toEqual([])
    expect(lying(before)).toEqual([])
    expect(after.mud.length).toBeGreaterThan(3)
    expect(lying(after).length).toBeGreaterThan(2)
    for (const each of [...after.mud, ...lying(after)])
      expect(isFreeOf(inn, middleOf(each), CONFIG)).toBe(true)
    expect(stateOf(after, inn)).toEqual(after)
  })

  it("is made once, and stays as players leave it", () => {
    const tidied = { ...after, mud: [], litter: before.litter }
    const next = frozenTick(inn, tidied)
    expect(next.mud).toEqual([])
    expect(lying(next)).toEqual([])
  })

  it("takes nothing out of anybody's hands", () => {
    const [thing] = lying(after)
    const carried = { kind: "carried", by: "ann" } as const
    const litter = { ...before.litter, [thing.id]: carried }
    const next = frozenTick(inn, { ...before, litter })
    expect(next.litter[thing.id]).toEqual(carried)
  })

  it("is no more in a game that was not played on that day", () => {
    const later = frozenTick(inn, then(2 * DAY + CONFIG.newDay - 1))
    expect(lying(later)).toEqual([])
  })

  it("is nothing that a guest minds", () => {
    const [thing] = lying(after).filter(
      ({ x, y }) => roomAt(inn, { x, y }) === LOBBY,
    )
    const guest = after.guests[0]
    const seen = (start: GameState) => {
      const looks: Guest = {
        ...outOfBed(guest),
        ...{ plan: "wait", answer: "told", place: middleOf(thing) },
        ...awakeSince(minutesOf(start)),
      }
      let state: GameState = { ...start, guests: [looks] }
      for (let i = 0; i <= CONFIG.minds.steps; i += 1)
        state = frozenTick(inn, state)
      return state.guests[0].sawLitter === true
    }
    expect(seen(at(after, MORNING))).toBe(false)
    // On any other day they do.
    expect(seen(at(after, MORNING + DAY))).toBe(true)
  })
})

it("keeps the master bedroom for them until they have gone", () => {
  expect(isReserved(inn, then(MORNING), MASTER_BEDROOM)).toBe(true)
  expect(isReserved(inn, then(DAY + 10 * HOUR), MASTER_BEDROOM)).toBe(false)
})

it("has the places of who sleeps on furniture, for no guest to sit down there", () => {
  expect(asleepAt(inn, CONFIG).length).toBeGreaterThan(11)
})

describe("the sigh once they are gone", () => {
  const morning = then(MORNING)
  const { left } = leavingOf(inn, morning, CONFIG)!
  /** So many seconds after the front door has shut behind the last of them. */
  const after = (seconds: number): GameState => ({
    ...morning,
    step: morning.step + Math.ceil((left + seconds) * CONFIG.stepsPerSecond),
  })

  it("comes in the silence after the door, and only once", () => {
    expect(sighOf(inn, after(-1), CONFIG)).toBeNull()
    expect(sighOf(inn, after(0), CONFIG)).toBeNull()
    const { since } = sighOf(inn, after(2), CONFIG)!
    expect(since).toBeGreaterThan(after(0).step)
    expect(since).toBeLessThan(after(2).step)
    expect(sighOf(inn, after(10), CONFIG)).toBeNull()
    expect(sighOf(inn, { ...after(2), visit: null }, CONFIG)).toBeNull()
  })

  it("is heard out before the game forgets that anybody was there", () => {
    let state = after(0)
    let steps = 0
    while (state.visit !== null && steps < 20 * CONFIG.stepsPerSecond) {
      if (sighOf(inn, state, CONFIG)) steps += 1
      state = frozenTick(inn, state)
    }
    const { since, says } = sighOf(inn, after(2), CONFIG)!
    expect(steps).toBe(says + CONFIG.answerSteps - since)
    expect(state.visit).toBeNull()
  })

  it("is followed by Sally, who comes in and doesn't care what she has missed", () => {
    let state = morning
    const saysIt = () => state.maid.here?.says?.line === "whatDidIMiss"
    const { says } = sighOf(inn, after(2), CONFIG)!
    for (let i = 0; i < 90 * CONFIG.stepsPerSecond && !saysIt(); i += 1)
      state = frozenTick(inn, state)
    expect(saysIt()).toBe(true)
    // Not into their word, and before anybody has turned to something else
    expect(state.step).toBeGreaterThan(says + CONFIG.answerSteps / 2)
    expect(state.step).toBeLessThan(after(12).step)
    expect(roomAt(inn, state.maid.here!.place)).toBe(LOBBY)
    // Heard all over the lobby, also behind the desk
    const { place } = state.maid.here!
    for (const listener of [inn.desk, middleOf(inn.counter!.behind)])
      expect(
        heardAt(inn, {}, listener, place, CONFIG, "whatDidIMiss"),
      ).toBeGreaterThan(0.9)
    expect(stateOf(state, inn)).toBe(state)
    // And then she goes out again for a smoke, until she is due.
    const { from } = state.maid.shift!
    let hasSmoked = false
    while (minutesOf(state) < from - 1) {
      state = frozenTick(inn, state)
      expect(state.maid.here!.busy).toBeUndefined()
      hasSmoked ||= typeof state.maid.here!.smokes === "number"
    }
    expect(hasSmoked).toBe(true)
  })

  it("has a word to it, once most of the air is out", () => {
    const { since, says } = sighOf(inn, after(2), CONFIG)!
    expect(says).toBeGreaterThan(since)
    const before = { ...after(2), step: says - 1 }
    expect(sighOf(inn, before, CONFIG)).not.toBeNull()
    const read = { ...after(2), step: says + CONFIG.answerSteps - 1 }
    expect(sighOf(inn, read, CONFIG)).not.toBeNull()
  })
})
