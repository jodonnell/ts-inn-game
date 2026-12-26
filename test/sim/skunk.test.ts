import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { SMELLS } from "@/src/sim/stench"
import { stayOf } from "@/src/sim/stays"
import { sendSkunk } from "@/src/sim/skunk"
import {
  createGame,
  type GameState,
  type Guest,
  type Player,
  type Skunk,
} from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import {
  distance,
  isInStreet,
  roomAt,
  type Place,
  type World,
} from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { beforeEarly, isSeated, playedUntil, theEarly } from "./earlyMorning"
import { withCoffee } from "./coffeeTime"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR, minutesOf } from "./saturday"
import { HOLD, PRESS } from "./states"
import { EAGER, morning as upstairs, untilSo } from "./downstairs"
import { awakeSince, outOfBed } from "./tired"

const { unitsPerTile: TILE, stepsPerSecond: SECOND, skunk: rules } = CONFIG
const DOOR = frontDoorOf(inn)!
const MAT = inn.rooms[DOOR.to.room].markers[DOOR.to.marker]
const INSIDE = insideFrontDoor(inn)!
const WAY_OUT = inn.wayOut!
const MORNING = 2 * DAY + 11 * HOUR
const [ROOM] = Object.keys(inn.guestRooms)

const game = createGame(inn, { seed: 1, players: ["ann"] })
type Start = Partial<GameState> & Readonly<{ who?: readonly Partial<Player>[] }>
/** An empty inn on a later day. */
const morning = ({ who = [{}], ...changes }: Start = {}): GameState =>
  at(
    {
      ...{ ...game, guests: [], mud: [] },
      // As if it had been drawn already that nobody comes or calls, and nothing goes wrong
      arrivals: { day: 2, came: 0, due: [] },
      phone: { ...game.phone, day: 2 },
      maid: { ...game.maid, day: 2 },
      troubles: { ...game.troubles, day: 2 },
      keys: Object.fromEntries(
        Object.keys(game.keys).map((room) => [room, "rack"]),
      ),
      litter: Object.fromEntries(
        Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
      ),
      players: who.map((each, i) => ({
        ...{ id: ["ann", "bob"][i], place: inn.desk },
        ...each,
      })),
      ...changes,
    },
    MORNING,
  )

/** Every state from one until it is so. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
  seconds = 60,
  world: World = inn,
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > seconds * SECOND) throw new Error("It never is so")
    states.push(frozenTick(world, states.at(-1)!, inputs(states.at(-1)!)))
  }
  return states
}
/** Every state for so many seconds. */
const after = (
  start: GameState,
  seconds: number,
  inputs?: (state: GameState) => Inputs,
) => {
  const end = start.step + seconds * SECOND
  return until(start, ({ step }) => step >= end, inputs, seconds + 1)
}
const skunkOf = ({ skunk }: GameState): Skunk => {
  if (!skunk) throw new Error("There is no skunk")
  return skunk
}
const does =
  (...what: readonly Skunk["does"][]) =>
  ({ skunk }: GameState) =>
    skunk !== undefined && what.includes(skunk.does)
const tiles = (one: Place, other: Place) => distance(one, other) / TILE
const towards = (
  from: Place,
  to: Place,
  more: Partial<PlayerInput> = {},
): PlayerInput => {
  const way = (one: number, other: number) =>
    Math.abs(other - one) < TILE / 4 ? 0 : Math.sign(other - one)
  return {
    ...NO_INPUT,
    moveX: way(from.x, to.x) as -1 | 0 | 1,
    moveY: way(from.y, to.y) as -1 | 0 | 1,
    ...more,
  }
}

/** It sits by the front door, with somebody somewhere, and with a bag if they have one. */
const sitting = (place: Place, hasBag = false, changes: Start = {}) => {
  const came = until(sendSkunk(inn, morning()), does("sits")).at(-1)!
  const bags: GameState["bags"] = hasBag
    ? { [`bag-${ROOM}-1`]: { kind: "carried", by: "ann" } }
    : {}
  const { who = [{}], ...others } = changes
  const players = who.map((each, i) => ({
    ...{ id: ["ann", "bob"][i], place },
    ...each,
  }))
  return { ...came, bags, players, ...others }
}
const spotOf = (state: GameState) => skunkOf(state).place
/** In the street, so many tiles further from the door than it is. */
const past = (state: GameState, far: number): Place => ({
  x: spotOf(state).x + far * TILE,
  y: MAT.y,
})
const OPEN = { doors: { ...game.doors, [DOOR.id]: true } }

describe("a skunk", () => {
  it("comes up the street and sits down by the front door, beside the way in", () => {
    const states = until(sendSkunk(inn, morning()), does("sits"))
    expect(tiles(spotOf(states[0]), WAY_OUT)).toBeLessThan(1)
    expect(does("comes")(states[1])).toBe(true)
    const spot = spotOf(states.at(-1)!)
    expect(tiles(spot, MAT)).toBeGreaterThan(1)
    expect(tiles(spot, MAT)).toBeLessThan(2.5)
    const later = after(states.at(-1)!, 20).at(-1)!
    expect(spotOf(later)).toEqual(spot)
  })

  it("comes on no first day, nor twice at once, nor in the evening", () => {
    const start = morning()
    const first = at(start, 11 * HOUR)
    expect(sendSkunk(inn, first)).toBe(first)
    const late = at(start, 2 * DAY + rules.leavesAt)
    expect(sendSkunk(inn, late)).toBe(late)
    const there = sendSkunk(inn, start)
    expect(sendSkunk(inn, there)).toBe(there)
  })

  it("finds something to eat in the inn, for players to lead it off with", () => {
    const bins = Object.fromEntries(
      Object.keys(game.bins).map((room) => [room, 0]),
    )
    const fed = sendSkunk(inn, morning({ bins }))
    expect(Object.values(fed.bins).filter((count) => count > 0)).toHaveLength(1)
    const full = morning({ bins: { ...bins, [ROOM]: 2 } })
    expect(sendSkunk(inn, full).bins).toBe(full.bins)
  })

  it("follows whoever has rubbish in hand, slower than they walk", () => {
    const start = sitting(MAT)
    const near = sitting(past(start, 3), true)
    const states = until(near, does("follows"), undefined, 3)
    expect(tiles(spotOf(states.at(-1)!), past(start, 3))).toBeLessThan(3.5)
    expect(rules.followSpeed).toBeLessThan(CONFIG.playerSpeed)
    const there = after(states.at(-1)!, 10).at(-1)!
    const left = tiles(spotOf(there), past(start, 3))
    expect(left).toBeLessThan(rules.staysTiles + 0.6)
    expect(left).toBeGreaterThan(0.4)
  })

  it("doesn't care for empty hands, or rubbish behind a shut door or far off", () => {
    const start = sitting(MAT)
    for (const calm of [
      sitting(past(start, 3)),
      sitting(INSIDE, true),
      sitting(inn.desk, true, OPEN),
    ])
      expect(after(calm, 2).every(does("sits"))).toBe(true)
  })

  it("is led off to the end of the street, and is gone for good there", () => {
    const start = sitting(past(sitting(MAT), 2), true)
    const lead = (state: GameState): Inputs => {
      const { place } = state.players[0]
      const isNear = tiles(place, skunkOf(state).place) < 3
      return isNear ? { ann: towards(place, WAY_OUT) } : {}
    }
    const led = until(start, does("leaves"), lead)
    expect(led.at(-1)!.players[0].said?.choice).toBe("goodSkunk")
    expect(led.some(does("warns", "sprays"))).toBe(false)
    const gone = until(led.at(-1)!, ({ skunk }) => !skunk)
    expect(gone.length).toBeLessThan(15 * SECOND)
  })

  it("has whoever watches it say what it is after, now and then", () => {
    const start = sitting(past(sitting(MAT), 2))
    const says = (states: readonly GameState[]) =>
      states.map(({ players }) => players[0].said?.choice)
    expect(says(after(start, 5))).toContain("itIsHungry")
    expect(says(after(sitting(inn.desk), 5))).not.toContain("itIsHungry")
  })

  it("goes back to its place by the door once there is nothing to follow", () => {
    const start = sitting(past(sitting(MAT), 3), true)
    const drawn = after(start, 5).at(-1)!
    expect(tiles(spotOf(drawn), spotOf(start))).toBeGreaterThan(1)
    const back = until(
      { ...drawn, bags: {} },
      (state) => tiles(spotOf(state), spotOf(start)) < 0.6,
    )
    expect(does("leaves")(back.at(-1)!)).toBe(false)
  })

  it("leaves by itself in the evening, through a shut door too", () => {
    const start = at(sitting(inn.desk), 2 * DAY + rules.leavesAt - 1)
    const inside = {
      ...start,
      skunk: { ...skunkOf(start), place: INSIDE },
    }
    for (const state of [start, inside]) {
      const states = until(state, ({ skunk }) => !skunk)
      const last = states.at(-2)!
      expect(isInStreet(inn, spotOf(last))).toBe(true)
      expect(states.some(does("leaves"))).toBe(true)
    }
  })

  it("is out of a doorway that is shut on it", () => {
    const start = sitting(inn.desk)
    const { x, y, width, height } = DOOR.doorway!
    const place = { x: x + width / 2, y: y + height / 2 }
    const caught = { ...start, skunk: { ...skunkOf(start), place } }
    const [, next] = after(caught, 1)
    expect(tiles(spotOf(next), place)).toBeGreaterThan(0.4)
  })

  it("is kept by a save, wherever it is, and must be somewhere", () => {
    const start = sitting(past(sitting(MAT), 3), true)
    for (const state of [start, after(start, 1).at(-1)!]) {
      expect(stateOf(state, inn)).toBe(state)
      const read = readSave(writeSave(state), { world: inn })
      expect(read).toMatchObject({ ok: true, state: { skunk: state.skunk } })
    }
    const nowhere = { ...skunkOf(start), place: { x: -1, y: -1 } }
    expect(stateOf({ ...start, skunk: nowhere }, inn)).toBeNull()
  })
})

/** Runs back and forth beside it for so many steps, and then stands still. */
const runsFor =
  (steps: number, start: GameState) =>
  (state: GameState): Inputs => {
    const ran = state.step - start.step
    const moveX = ran % 20 < 10 ? 1 : -1
    return ran < steps ? { ann: { ...NO_INPUT, moveX, runs: true } } : {}
  }
const reeks = ({ players }: GameState) => players.map((each) => !!each.reeks)

describe("a skunk that is frightened", () => {
  const beside = () => sitting(past(sitting(MAT), 1.5))

  it("only warns whoever stops running at once, and calms down", () => {
    const start = beside()
    const states = after(start, 10, runsFor(rules.graceSteps - 4, start))
    const warned = states.find(does("warns"))!
    expect(warned.players[0].said?.choice).toBe("easyNow")
    expect(states.some(does("sprays"))).toBe(false)
    expect(does("sits")(states.at(-1)!)).toBe(true)
    expect(spotOf(states.at(-1)!)).toEqual(spotOf(start))
  })

  it("sprays whoever runs on, and all beside them, but nobody far off", () => {
    const start = beside()
    const who = [{}, { place: past(start, 1) }]
    const two = { ...sitting(start.players[0].place, false, { who }) }
    const states = until(two, does("sprays"), runsFor(200, two), 3)
    expect(reeks(states.at(-1)!)).toEqual([true, true])
    expect(states.at(-1)!.players[0].said?.choice).toBe("needABath")
    const far = [{}, { place: inn.desk }]
    const other = { ...sitting(start.players[0].place, false, { who: far }) }
    const alone = until(other, does("sprays"), runsFor(200, other), 3)
    expect(reeks(alone.at(-1)!)).toEqual([true, false])
  })

  it("minds nobody who walks, or who runs behind the shut door", () => {
    const start = beside()
    const walks = after(start, 4, ({ step }): Inputs => {
      const moveX = (step - start.step) % 40 < 20 ? 1 : -1
      return { ann: { ...NO_INPUT, moveX } }
    })
    const indoors = sitting(INSIDE)
    const runs = after(indoors, 4, runsFor(200, indoors))
    for (const states of [walks, runs])
      expect(states.every(does("sits"))).toBe(true)
  })

  it("is frightened by a door that a player shuts, and sprays at the second", () => {
    const start = sitting(INSIDE, false, OPEN)
    const slam = frozenTick(inn, start, { ann: PRESS })
    expect(slam.doors[DOOR.id]).toBe(false)
    expect(does("warns")(slam)).toBe(true)
    expect(reeks(slam)).toEqual([false])
    const open = after(slam, 2, ({ step }): Inputs =>
      step === slam.step + SECOND ? { ann: PRESS } : {},
    ).at(-1)!
    expect(open.doors[DOOR.id]).toBe(true)
    expect(does("warns")(open)).toBe(true)
    const again = frozenTick(inn, open, { ann: PRESS })
    expect(does("sprays")(again)).toBe(true)
    expect(reeks(again)).toEqual([true])
  })

  it("has nothing left for a while once it has sprayed", () => {
    const start = beside()
    const spray = until(start, does("sprays"), runsFor(200, start), 3).at(-1)!
    const clean = {
      ...spray,
      players: spray.players.map(({ reeks: _, ...player }) => {
        void _
        return player
      }),
    }
    const seconds = rules.refillSteps / SECOND - 2
    const states = after(clean, seconds, runsFor(1000, clean))
    expect(states.some((state) => reeks(state)[0])).toBe(false)
    expect(states.some(does("warns"))).toBe(true)
  })
})

describe("who has been sprayed", () => {
  const BATHROOM = inn.guestRooms[ROOM].bathroom!
  const BATH = inn.rooms[BATHROOM].furniture.find(
    ({ kind }) => kind === "bath",
  )!
  const byBath = {
    x: BATH.x + BATH.width + CONFIG.playerHalfSize + 1,
    y: BATH.y + BATH.height / 2,
  }
  const reeking = (who: readonly Partial<Player>[]) =>
    morning({
      who: who.map((each) => ({
        ...{ place: byBath, reeks: { left: rules.reekSteps, work: 0 } },
        ...each,
      })),
    })
  const wash = (start: GameState, ids = ["ann"]) => {
    const [first, held] = [PRESS, HOLD].map((input) =>
      Object.fromEntries(ids.map((id) => [id, input])),
    )
    return until(
      start,
      (state) => !state.players[0].reeks,
      ({ step }) => (step === start.step ? first : held),
      20,
    ).length
  }

  it("can wash it off in any bath, sooner with help", () => {
    const start = reeking([{}])
    const { hold } = interactionsOf(inn, start, start.players[0], CONFIG)
    expect(hold?.type).toBe("wash")
    const alone = wash(start)
    expect(alone).toBeGreaterThanOrEqual(rules.washSteps)
    const helped = reeking([{}, { reeks: undefined }])
    const { reeks: _, ...bob } = helped.players[1]
    void _
    const two = { ...helped, players: [helped.players[0], bob] }
    expect(wash(two, ["ann", "bob"])).toBeLessThan(alone * 0.7)
  })

  it("has nothing to wash off otherwise", () => {
    const start = morning({ who: [{ place: byBath }] })
    const { hold } = interactionsOf(inn, start, start.players[0], CONFIG)
    expect(hold?.type).not.toBe("wash")
  })

  it("reeks no more after a few hours, washed or not", () => {
    const start = reeking([{ reeks: { left: 3, work: 0 } }])
    const [now, , , over] = after(start, 1)
    expect(now.players[0].reeks).toBeDefined()
    expect(over.players[0].reeks).toBeUndefined()
  })

  it("is kept by a save", () => {
    const state = reeking([{ reeks: { left: 50, work: 4 } }])
    expect(stateOf(state, inn)).toBe(state)
    for (const wrong of [
      { left: 0, work: 0 },
      { left: 5, work: 5000 },
    ])
      expect(stateOf(reeking([{ reeks: wrong }]), inn)).toBeNull()
  })
})

const REEKS = { reeks: { left: rules.reekSteps, work: 0 } }
const LOBBY = roomAt(inn, inn.desk)
const FUMES = { room: LOBBY, left: rules.fumesSteps }
/** One of those who stay there, on a walk through the inn. */
const walker = (change: Partial<Guest> = {}): Guest => {
  const { doing: _, ...guest } = outOfBed(game.guests[0])
  void _
  const here = { wasHere: true, room: ROOM, waited: 0, wet: false } as const
  const up = { ...guest, ...here, ...awakeSince(MORNING - HOUR) }
  return { ...up, checksOut: 9, plan: "comeBack", place: INSIDE, ...change }
}
/** One who waits at the desk for a room. */
const waiter = () => {
  const { wasHere: _, ...waits } = walker({
    ...{ plan: "wait", room: null, place: inn.desk },
  })
  void _
  return waits
}

describe("guests and the smell of a skunk", () => {
  it("mind somebody who reeks near them, once a stay, and say so", () => {
    const start = morning({
      ...{ who: [{ place: INSIDE, ...REEKS }], guests: [walker()] },
    })
    const next = frozenTick(inn, start)
    const [guest] = next.guests
    expect(SMELLS).toContain(guest.says?.line)
    expect(guest.smelledSkunk).toBe(true)
    expect(stayOf(guest)?.reasons).toContain("smelledSkunk")
    expect(stayOf(guest)!.stars).toBeLessThan(stayOf(start.guests[0])!.stars)
    const clean = { ...start, players: morning().players }
    expect(frozenTick(inn, clean).guests[0].smelledSkunk).toBeUndefined()
    expect(stateOf(next, inn)).toBe(next)
  })

  it("don't talk to who reeks, but ask them to keep away", () => {
    const behind = { x: inn.desk.x, y: inn.desk.y - 3 * TILE }
    const talks = ({ players }: GameState) => players.some(({ talk }) => talk)
    const clean = morning({ who: [{ place: behind }], guests: [waiter()] })
    expect(after(clean, 3).some(talks)).toBe(true)
    const [{ place }] = clean.players
    const who = [{ place, ...REEKS }]
    const states = after(
      morning({ who, guests: [waiter()] }),
      15,
      (state): Inputs => (state.step % 20 === 0 ? { ann: PRESS } : {}),
    )
    expect(states.some(talks)).toBe(false)
    const says = states.flatMap(({ guests }) => guests[0]?.says?.line ?? [])
    expect(says).toContain("notSoClose")
  })

  it("get up and leave the lobby, and stay away from it, while it reeks", () => {
    const sits = untilSo(upstairs(), ({ guests }) =>
      guests.some(({ plan }) => plan === "sit"),
    )
    const start = sits.at(-1)!
    const goes = untilSo(
      { ...start, fumes: FUMES },
      ({ guests }) => guests[0].plan === "goUp",
      EAGER,
      2,
    )
    expect(goes.length).toBeGreaterThan(1)
    const up = { ...upstairs(), fumes: FUMES }
    const later = untilSo(up, ({ step }) => step > up.step + 60 * SECOND, EAGER)
    expect(later.every(({ guests }) => guests[0].plan === "stay")).toBe(true)
  })
})

describe("a lobby that a skunk has sprayed in", () => {
  it("reeks for hours, and less long with the front door open", () => {
    const gone = (start: GameState) =>
      until(start, ({ fumes }) => !fumes).length
    const fumes = { ...FUMES, left: 200 }
    const shut = gone(morning({ fumes }))
    expect(shut).toBeGreaterThan(200)
    expect(gone(morning({ fumes, ...OPEN }))).toBeLessThan(shut / 2)
  })

  it("does so once it sprays in there, but not once it does in the street", () => {
    const outside = sitting(past(sitting(MAT), 1.5))
    const inside = {
      ...outside,
      players: outside.players.map((each) => ({ ...each, place: INSIDE })),
      skunk: { ...skunkOf(outside), place: { ...INSIDE, y: INSIDE.y + TILE } },
    }
    const spray = (start: GameState) =>
      until(start, does("sprays"), runsFor(200, start), 3).at(-1)!
    expect(spray(outside).fumes).toBeUndefined()
    const reeking = spray(inside)
    expect(reeking.fumes?.room).toBe(LOBBY)
    expect(stateOf(reeking, inn)).toBe(reeking)
    const read = readSave(writeSave(reeking), { world: inn })
    expect(read).toMatchObject({ ok: true, state: { fumes: reeking.fumes } })
  })
})

describe("a skunk by an open front door", () => {
  it("comes in after a while, and stays in until it is led out", () => {
    const start = sitting(inn.desk, false, OPEN)
    const isIn = (state: GameState) => roomAt(inn, spotOf(state)) === LOBBY
    const states = until(start, isIn, undefined, 30)
    expect(states.length).toBeGreaterThan(5 * SECOND)
    const later = after(states.at(-1)!, 20).at(-1)!
    expect(isIn(later)).toBe(true)
    const bags = { [`bag-${ROOM}-1`]: { kind: "carried", by: "ann" } } as const
    const lead = (state: GameState): Inputs => {
      const { place } = state.players[0]
      const isNear = tiles(place, spotOf(state)) < 2.5
      if (!isNear) return {}
      const x = isInStreet(inn, place) ? WAY_OUT : MAT
      return { ann: towards(place, x) }
    }
    const players = [{ ...later.players[0], place: INSIDE }]
    until({ ...later, bags, players }, does("leaves"), lead, 60)
  })

  it("stays outside of a shut one", () => {
    const states = after(sitting(inn.desk), 30)
    expect(states.every((state) => isInStreet(inn, spotOf(state)))).toBe(true)
  })

  it("is a sight for guests who come past it", () => {
    const start = sitting(inn.desk)
    const place = { x: past(start, 5).x, y: MAT.y }
    const passes = { ...start, guests: [walker({ place })] }
    const says = after(passes, 6).flatMap(
      ({ guests }) => guests[0].says?.line ?? [],
    )
    expect(says).toContain("isThatASkunk")
  })
})

describe("a skunk on a day in the inn", () => {
  it("comes up the street once it is time, and once", () => {
    const options = { seed: 1, players: ["ann"], event: "skunk" }
    let state = laterDay(innWorld, options)
    const [{ at: comesAt }] = state.troubles.due
    while (!state.skunk) {
      expect(minutesOf(state)).toBeLessThan(comesAt + 1)
      state = tick(innWorld, state, {})
    }
    expect(minutesOf(state)).toBeGreaterThanOrEqual(comesAt)
    expect(stateOf(state, innWorld)).toBe(state)
    const { skunk: _, ...gone } = state
    void _
    let later: GameState = gone
    for (let i = 0; i < 5 * SECOND; i += 1) later = tick(innWorld, later, {})
    expect(later.skunk).toBeUndefined()
  })

  it("lets who came far too early look round no more often in the smell", () => {
    const seated = playedUntil(beforeEarly(), isSeated).at(-1)!
    const room = roomAt(innWorld, theEarly(seated).place)
    // With no coffee to get up for, and cobwebs and broken boards to speak of
    const reeking: GameState = {
      ...{ ...withCoffee(seated, false), webs: {}, boards: {} },
      fumes: { room, left: rules.fumesSteps },
    }
    const states: GameState[] = [reeking]
    for (let i = 0; i < 30 * SECOND; i += 1)
      states.push(tick(innWorld, states.at(-1)!, {}))
    const early = states.map(theEarly)
    expect(early.at(-1)!.smelledSkunk).toBe(true)
    // They sit on, and say one thing at a time.
    expect(early.every(({ doing }) => doing === "sitting")).toBe(true)
    const told = Object.values(early.at(-1)!.early!.told ?? {})
    expect(told.length).toBeGreaterThan(1)
    const apart = CONFIG.earlyGuest.looksEvery
    told
      .toSorted((a, b) => a - b)
      .forEach((at, i, all) => {
        if (i > 0) expect(at - all[i - 1]).toBeGreaterThanOrEqual(apart)
      })
  })

  it("can be led off alone, with the rubbish of a guest", () => {
    const day = laterDay(innWorld, {
      seed: 1,
      players: ["ann"],
      event: "skunk",
    })
    const ann = day.players[0]
    // At the door of the street with the bag, as fetching that is like on any day
    const bags = { [`bag-${ROOM}-1`]: { kind: "carried", by: "ann" } } as const
    const start = { ...day, bags, players: [{ ...ann, place: INSIDE }] }
    let state: GameState = start
    let isOver = false
    for (let i = 0; i < 90 * SECOND && !isOver; i += 1) {
      const { place, talk } = state.players[0]
      const { skunk, doors } = state
      const isOut = isInStreet(innWorld, place)
      const isFar = skunk && tiles(place, skunk.place) > 2.5
      const waits = !skunk || skunk.does === "comes" || (isOut && isFar)
      const goes = isOut && place.x > MAT.x - TILE / 4 ? WAY_OUT : MAT
      const opens = !doors[DOOR.id] && !waits && !isOut && !talk
      const input = opens ? PRESS : waits ? NO_INPUT : towards(place, goes)
      const next = frozenTick(innWorld, state, { ann: input })
      isOver = state.skunk !== undefined && next.skunk === undefined
      state = next
    }
    expect(isOver).toBe(true)
    expect(reeks(state)).toEqual([false])
  })

  it("does no harm if nobody ever sees to it, and is gone by night", () => {
    let state = laterDay(innWorld, {
      seed: 2,
      players: ["ann"],
      event: "skunk",
    })
    const end = todayOf(state, CONFIG) * DAY + 20 * HOUR
    while (minutesOf(state) < end) {
      state = tick(innWorld, state, {})
      if (state.step % 400 === 0) expect(stateOf(state, innWorld)).toBe(state)
    }
    expect(state.skunk).toBeUndefined()
    expect(reeks(state)).toEqual([false])
  })
})
