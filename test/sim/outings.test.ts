import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, isOffFeet } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type PurposeId } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isLoose } from "@/src/sim/mice"
import { bedtimeOf } from "@/src/sim/meters"
import { VISITOR } from "@/src/sim/ending"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { isDownstairs, stayOf } from "@/src/sim/stays"
import { stepOutings } from "@/src/sim/outings"
import { isStuckIn } from "@/src/sim/walking"
import { insideFrontDoor } from "@/src/sim/ways"
import { roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import {
  at,
  DAY,
  HOUR,
  minutesOf,
  PILE_UP_OVER,
  stayingFriday,
  until,
} from "./saturday"
import {
  asleepSince,
  asleepUntil,
  awakeSince,
  onlyResting,
  outOfBed,
} from "./tired"
import { guestOf, withGuest } from "./states"

/** Whoever has slept all night is up by then. */
const MORNING = 11 * HOUR
const STREET = roomAt(world, world.wayOut!)

const guestIn = ({ guests }: GameState, room: string) =>
  guests.find((guest) => guest.room === room)!
/** A new game with nothing to clean, and no mouse to come. */
const tidyGame = (
  seed: number,
  players: readonly string[] = ["ann"],
): GameState => {
  const game = createGame(world, { seed, players })
  const mice = Object.fromEntries(
    Object.keys(game.mice).map((room) => [room, "gone" as const]),
  )
  return { ...game, mice, mud: [] }
}

const ROOM = "room-3"
/** Someone who is awake in bed, just before they go out at 9 AM. */
const beforeOuting = (lasts: number, game = tidyGame(1)): GameState => {
  const { id } = guestIn(game, ROOM)
  const state = at(game, 9 * HOUR - 2)
  return {
    ...state,
    // Without the walk-in, who would leave mud
    guests: state.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) =>
        guest.id === id
          ? {
              ...{
                ...outOfBed(onlyResting(guest)),
                doing: "reading",
                ...awakeSince(8 * HOUR),
              },
              ...{
                busyUntil: DAY,
                decided: 0,
                outing: { at: 9 * HOUR, lasts },
              },
            }
          : // Nobody else is about.
            { ...guest, ...asleepSince(8 * HOUR) },
      ),
  }
}
const planIs = (id: string, plan: Guest["plan"]) => (state: GameState) =>
  // Who has checked out is gone.
  state.guests.some((guest) => guest.id === id && guest.plan === plan)
const isBack = (id: string) => (state: GameState) =>
  guestOf(state, id).plan === "stay" && isOffFeet(guestOf(state, id))
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)

/** The states of a whole trip, up to when they are in bed or at their desk again. */
const tripFrom = (start: GameState, id: string) => {
  const gone = until(world, start, planIs(id, "out"))
  return [
    ...gone.slice(0, -1),
    ...until(world, gone.at(-1)!, isBack(id)),
  ] as const
}

describe("which guests go out", () => {
  /** As everybody but the walk-in gets up, whatever they did last night. */
  const wakeUp = (state: GameState, change: Partial<Guest> = {}) => {
    const guests = state.guests.map(({ hungover: _, ...guest }) => {
      void _
      const sleeps = guest.wasHere && asleepUntil(MORNING)
      return { ...stayingFriday(guest), ...sleeps, ...change }
    })
    return step(at({ ...state, guests }, MORNING))
  }
  const mornings = Array.from({ length: 150 }, (_, seed) =>
    wakeUp(tidyGame(seed)),
  )

  it("is all of who has a reason to, if only to the lobby, and nobody yet who only rests", () => {
    const goes = (purpose: PurposeId) =>
      mornings.filter(({ guests }) =>
        guests.some(
          (each) => each.purpose === purpose && (each.outing ?? each.shift),
        ),
      ).length / mornings.length
    // The day is a Friday.
    for (const purpose of ["work", "vacation", "party"] as const)
      expect(goes(purpose)).toBe(1)
    // They go when they want to: see routine.test.ts.
    expect(goes("rest")).toBe(0)
  })

  it("is soon after they get up if they are late, and never at once", () => {
    for (const { guests } of mornings)
      for (const { purpose, outing } of guests) {
        if (!outing) continue
        expect(outing.at).toBeGreaterThan(MORNING)
        expect(outing.at).toBeLessThan(CONFIG.purposes[purpose].atLatest)
        if (purpose === "work") expect(outing.at).toBeLessThan(MORNING + HOUR)
      }
  })

  it("isn't who came that day, but for the evening, nor who checks out", () => {
    for (const change of [{ cameOn: 0 }, { checksOut: 0, cameOn: -1 }]) {
      const all = Array.from({ length: 30 }, (_, seed) =>
        wakeUp(tidyGame(seed), change),
      )
      const going = all.flatMap(({ guests }) =>
        guests.filter(({ outing }) => outing).map(({ purpose }) => purpose),
      )
      const isLast = "checksOut" in change
      expect(new Set(going)).toEqual(new Set(isLast ? [] : ["party"]))
    }
  })
})

describe("a guest who goes out", () => {
  // Back before the wind blows the front door open
  const start = beforeOuting(HOUR)
  const guest = guestIn(start, ROOM)
  const { id } = guest
  const trip = tripFrom(start, id)
  const own = trip.map((state) => guestOf(state, id))
  const during = (plan: Guest["plan"]) =>
    trip.filter((state) => planIs(id, plan)(state))
  const roomsOf = (states: readonly GameState[]) =>
    states
      .map((state) => roomAt(world, guestOf(state, id).place))
      .filter((room, i, all) => room !== all[i - 1])

  it("gets up, walks out by the front door, and later back to bed", () => {
    const plans = own
      .map(({ plan }) => plan)
      .filter((plan, i, all) => plan !== all[i - 1])
    expect(plans).toEqual(["stay", "goOut", "out", "comeBack", "stay"])
    expect(roomsOf(during("goOut"))).toEqual([ROOM, "hallway", "lobby", STREET])
    expect(roomsOf(during("comeBack"))).toEqual([
      ...[STREET, "lobby", "hallway", ROOM],
    ])
    expect(own.at(-1)!.doing).toBe("reading")
  })

  it("is away for as long as they meant to, from the street on", () => {
    const [left, came] = [during("out")[0], during("comeBack")[0]].map(
      minutesOf,
    )
    expect(minutesOf(during("goOut")[0])).toBeGreaterThanOrEqual(9 * HOUR)
    expect(came - left).toBeGreaterThan(HOUR - 2)
    expect(came - left).toBeLessThan(HOUR + 2)
  })

  it("walks round all there is, and shuts the doors behind them", () => {
    trip.slice(1).forEach((state, i) => {
      const [was, is] = [own[i], own[i + 1]]
      if (isOffFeet(is)) return
      expect(isStuckIn(world, state.doors, is.place, CONFIG)).toBe(false)
      if (isOffFeet(was)) return
      const far = Math.hypot(is.place.x - was.place.x, is.place.y - was.place.y)
      expect(far).toBeLessThanOrEqual(CONFIG.guestSpeed + 1)
    })
    for (const state of [during("out")[0], trip.at(-1)!])
      expect(Object.values(state.doors)).not.toContain(true)
  })

  it("keeps their room and key, and a stay to tell of", () => {
    for (const state of trip) {
      expect(guestOf(state, id).room).toBe(ROOM)
      // They have been awake all along.
      expect(guestOf(state, id).tired).toBe(guest.tired)
      expect(state.keys[ROOM]).toEqual({ kind: "guest", id })
    }
    expect(stayOf(guestOf(during("out")[0], id))).toEqual(stayOf(guest))
  })

  it("comes back wet in the rain, and tracks in a little mud from the front door on", () => {
    expect(during("goOut").some((state) => guestOf(state, id).wet)).toBe(false)
    expect(guestOf(during("comeBack")[0], id).wet).toBe(true)
    expect(during("out").at(-1)!.mud).toEqual([])
    // Few leave one more, in the hallway.
    const mud = trip
      .at(-1)!
      .mud.filter((patch) => roomAt(world, patch) !== "hallway")
    expect(mud).toHaveLength(CONFIG.mudPatches)
    // No more than one passes on the way to the first of it
    const inside = insideFrontDoor(world)!
    const [first] = mud
    const far = Math.hypot(first.x - inside.x, first.y - inside.y)
    expect(far).toBeLessThan(2 * CONFIG.mudEvery)
    for (const patch of mud) expect(roomAt(world, patch)).toBe("lobby")
    // Their shoes are clean then, and they are dry once they have been to bed.
    const last = trip.find((state) => state.mud.includes(mud.at(-1)!))!
    expect(guestOf(last, id)).not.toHaveProperty("mudLeft")
    expect(guestOf(last, id).wet).toBe(true)
    expect(planIs(id, "comeBack")(last)).toBe(true)
  })

  it("comes back wet from the rain of a later day, and dry once that is over", () => {
    const now = 2 * DAY + 12 * HOUR
    const out = { ...during("out")[0], step: 0 }
    const back = withGuest(at(out, now), id, { busyUntil: now - 1 })
    const isWetAfter = (rain?: GameState["troubles"]["rain"]) => {
      const troubles = { ...back.troubles, day: 2, ...(rain && { rain }) }
      const { guests } = stepOutings({ ...back, troubles }, CONFIG)
      expect(guestOf({ guests }, id).plan).toBe("comeBack")
      return guestOf({ guests }, id).wet
    }
    expect(isWetAfter()).toBe(false)
    expect(isWetAfter({ from: now - HOUR, until: now + HOUR })).toBe(true)
    expect(isWetAfter({ from: now - 4 * HOUR, until: now - 2 })).toBe(false)
  })

  it("comes back dry, with no mud, once the storm is over", () => {
    const later = beforeOuting(2 * HOUR)
    const late = until(world, later, planIs(id, "out")).at(-1)!
    const morning = at(
      withGuest(late, id, {
        ...awakeSince(DAY + 8 * HOUR),
        busyUntil: DAY + 9 * HOUR,
      }),
      DAY + 9 * HOUR,
    )
    // Only they are there
    const alone = { ...morning, guests: [guestOf(morning, id)] }
    const keys = { ...alone.keys, "room-1": "rack" as const }
    const back = until(world, { ...alone, keys }, isBack(id))
    for (const state of back) expect(guestOf(state, id).wet).toBe(false)
    expect(back.at(-1)!.mud).toEqual([])
  })

  it("makes states that others take, and that are saved as they are", () => {
    for (const state of trip.filter((_, index) => index % 25 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      if (!read.ok) throw new Error("It can't be read")
      expect(read.state).toEqual(state)
    }
  })

  it("comes back from a saved game as from the one that went on", () => {
    const read = readSave(writeSave(during("out")[5]), { world })
    if (!read.ok) throw new Error("It can't be read")
    const states = until(world, read.state, isBack(id))
    expect(states.at(-1)).toEqual(trip.at(-1))
  })

  it("has nothing to say to a player on their way, nor to be met while out", () => {
    for (const plan of ["goOut", "out", "comeBack"] as const) {
      const states = during(plan)
      const state = states[Math.floor(states.length / 2)]
      const ann = { id: "ann", place: guestOf(state, id).place }
      const beside = { ...state, players: [ann] }
      expect(interactionsOf(world, beside, ann, CONFIG).tap?.kind).not.toBe(
        "talk",
      )
      expect(guestOf(step(beside), id)).toEqual(guestOf(step(state), id))
      expect(step(beside).players[0].talk).toBeUndefined()
    }
  })

  it("sees no bag that lies in the street while they are out", () => {
    const [out] = during("out")
    const bags = { bag: { kind: "floor", ...world.wayOut! } } as const
    let state: GameState = { ...out, bags }
    for (let i = 0; i <= CONFIG.minds.steps; i += 1) state = step(state)
    expect(guestOf(state, id).sawLitter).toBeUndefined()
  })

  it("isn't disturbed by who comes in meanwhile, or is there as they return", () => {
    const inside = world.guestRooms[ROOM].guestDestination
    const outside = world.guestRooms[ROOM].hallwayEntrance
    const [out] = during("out")
    const players = [
      { id: "ann", place: outside },
      { id: "bob", place: world.guestRooms["room-5"].hallwayEntrance },
    ]
    const moveY = Math.sign(inside.y - outside.y) as -1 | 1
    let state: GameState = {
      ...{ ...out, players },
      doors: { ...out.doors, [`hallway/${ROOM}`]: true },
    }
    for (let i = 0; i < 2 * CONFIG.stepsPerSecond; i += 1)
      state = step(state, { ann: { ...NO_INPUT, moveY, runs: true } })
    expect(roomAt(world, state.players[0].place)).toBe(ROOM)
    const back = until(world, state, isBack(id)).at(-1)!
    expect(guestOf(back, id).disturbed).toBeUndefined()
    expect(guestOf(back, id).woken).toBeUndefined()
  })
})

describe("a guest who should go out", () => {
  it("is home well before bed, however long they meant to be out", () => {
    const start = beforeOuting(DAY)
    const { id } = guestIn(start, ROOM)
    const bed = bedtimeOf(guestIn(start, ROOM), CONFIG)
    const trip = tripFrom(start, id)
    expect(minutesOf(trip.at(-1)!)).toBeLessThan(bed)
    expect(minutesOf(trip.at(-1)!)).toBeGreaterThan(bed - 2 * HOUR)
  })

  it("doesn't any more once there is too little of the day left", () => {
    const start = beforeOuting(2 * HOUR)
    const { id } = guestIn(start, ROOM)
    const bed = bedtimeOf(guestIn(start, ROOM), CONFIG)
    const late = step(at(start, bed - 2 * HOUR))
    expect(guestOf(late, id).outing).toBeUndefined()
    expect(guestOf(late, id).plan).toBe("stay")
  })

  it("goes from the desk as well", () => {
    const start = beforeOuting(2 * HOUR)
    const { id } = guestIn(start, ROOM)
    const { atDesk } = world.guestRooms[ROOM]
    const chair = world.rooms[ROOM].furniture.find(
      ({ kind }) => kind === "desk-chair",
    )!
    const place: Place = {
      x: chair.x + chair.width / 2,
      y: chair.y + chair.height / 2,
    }
    const working = withGuest(start, id, { doing: "working", place })
    const going = until(world, working, planIs(id, "goOut"))
    expect(guestOf(going.at(-1)!, id).place).not.toEqual(place)
    const far = Math.hypot(
      guestOf(going.at(-1)!, id).place.x - atDesk!.x,
      guestOf(going.at(-1)!, id).place.y - atDesk!.y,
    )
    expect(far).toBeLessThanOrEqual(CONFIG.guestSpeed + 1)
  })
})

describe("a guest held up outside all night, on whose last day it is", () => {
  it("comes to their room, and checks out that morning all the same", () => {
    const start = beforeOuting(2 * HOUR)
    const { id, checksOut } = guestIn(start, ROOM)
    expect(checksOut).toBe(1)
    const { doing: _, busyUntil: __, outing: ___, ...up } = guestOf(start, id)
    void [_, __, ___]
    const dawn = at(start, DAY + 7 * HOUR - 2)
    const alarm = DAY + 7 * HOUR
    const guests = [
      { ...up, alarm, plan: "comeBack" as const, place: world.wayOut! },
    ]
    const alone = { ...dawn, guests }
    const paid = until(world, alone, ({ payments }) => payments.length > 0)
    expect(paid.some(({ guests: [guest] }) => guest.plan === "stay")).toBe(true)
  })
})

describe("the mouse and a guest who goes out", () => {
  const mousy = createGame(world, { seed: 1, players: ["ann", "bob"] })
  // It comes in by no other way either.
  const start = beforeOuting(2 * HOUR, { ...mousy, mud: [], ...PILE_UP_OVER })
  const { id } = guestIn(start, ROOM)
  const byDoor = world.guestRooms[ROOM].hallwayEntrance
  const elsewhere = world.playerStarts[1]
  const withAnn = (state: GameState, place: Place): GameState => ({
    ...state,
    players: [
      { id: "ann", place },
      { id: "bob", place: elsewhere },
    ],
  })

  it("keeps them in all day while it hasn't come, and it still can", () => {
    const evening = bedtimeOf(guestIn(start, ROOM), CONFIG)
    const awake = withGuest(start, id, { busyUntil: 10 * HOUR })
    const states = until(world, awake, (state) => minutesOf(state) >= evening)
    for (const state of states) expect(guestOf(state, id).plan).toBe("stay")
    // They go on with their day meanwhile.
    expect(guestOf(states.at(-1)!, id).outing).toBeUndefined()
    expect(states.some((state) => guestOf(state, id).doing === "working")).toBe(
      true,
    )
    const late = states.find((state) => minutesOf(state) >= 12 * HOUR)!
    until(world, withAnn(late, byDoor), ({ mice }) => isLoose(mice[ROOM]))
  })

  it("keeps them in until it is gone, and then they go", () => {
    const early = at(start, 8 * HOUR)
    const called = until(world, withAnn(early, byDoor), ({ mice }) =>
      isLoose(mice[ROOM]),
    ).at(-1)!
    let state = at(called, 9 * HOUR + 30)
    for (let i = 0; i < stepsIn(HOUR, CONFIG); i += 1) {
      state = step(state)
      expect(guestOf(state, id).plan).toBe("stay")
    }
    const rid = {
      ...state,
      mice: { ...state.mice, [ROOM]: "gone" },
    } as const
    const gone = until(world, rid, planIs(id, "out"))
    expect(minutesOf(gone.at(-1)!)).toBeLessThan(12 * HOUR)
  })
})

/*
 * From the first step to Saturday noon in the real inn, where the players only
 * stand about.
 */
describe.each([
  { seed: 1, players: ["ann"] },
  { seed: 2, players: ["ann", "bob"] },
  { seed: 3, players: ["ann", "bob"] },
])(
  "the first days with $players.length and seed $seed",
  ({ seed, players }) => {
    const start = tidyGame(seed, players)
    const stayers = start.guests.filter(({ wasHere }) => wasHere)
    const states = until(
      world,
      start,
      (state) => minutesOf(state) >= DAY + 12.5 * HOUR,
    )
    const friday = states.filter(
      (state) => minutesOf(state) < DAY + CONFIG.newDay,
    )
    const goers = stayers.filter(({ id }) => friday.some(planIs(id, "out")))

    it("has some go out, who all come back that day", () => {
      expect(goers.length).toBeGreaterThan(0)
      for (const { id } of goers) {
        // In between they may come down to the lobby: see sitting.test.ts.
        const plans = friday
          .map((state) => guestOf(state, id))
          .filter((guest) => !isDownstairs(guest))
          .map(({ plan }) => plan)
          .filter((plan, i, all) => plan !== all[i - 1])
        expect(plans).toEqual(["stay", "goOut", "out", "comeBack", "stay"])
        const went = friday.find(planIs(id, "goOut"))!
        const { purpose } = guestOf(went, id)
        const { leaves, atLatest } = CONFIG.purposes[purpose]
        // That is when they are out of the front door, not of their room.
        expect(minutesOf(went)).toBeGreaterThan(leaves.from - HOUR)
        expect(minutesOf(went)).toBeLessThan(atLatest)
        if (purpose === "party") continue
        const bedtime = bedtimeOf(guestOf(went, id), CONFIG)
        const home = friday[friday.findLastIndex(planIs(id, "comeBack")) + 1]
        expect(minutesOf(home)).toBeLessThan(bedtime)
      }
    })

    it("has everybody in bed at night", () => {
      const night = states.find(
        (state) => minutesOf(state) >= DAY + CONFIG.newDay,
      )!
      const left = stayers.filter(({ checksOut }) => checksOut === 0)
      expect(left.length).toBeGreaterThan(0)
      for (const { id } of left)
        expect(night.guests.some((guest) => guest.id === id)).toBe(false)
      for (const { id, room } of stayers) {
        if (left.some((guest) => guest.id === id)) continue
        const guest = guestOf(night, id)
        expect(isAsleep(guest)).toBe(true)
        expect(roomAt(world, guest.place)).toBe(room)
      }
    })

    it("has them check out on their mornings, the first and the next", () => {
      const leaving = stayers.filter(({ checksOut }) => checksOut <= 1)
      const { payments, doors, guests } = states.at(-1)!
      expect(payments.map(({ guest }) => guest).toSorted()).toEqual(
        // And who came late on the first day, for the room that was reserved
        [...leaving.map(({ id }) => id), VISITOR].toSorted(),
      )
      // None is left open, but somebody who stays on may be in one just then.
      for (const { room } of stayers) {
        const isUsed = guests.some(
          ({ through }) => through?.from === room || through?.to === room,
        )
        if (!isUsed) expect(doors[`hallway/${room}`]).toBe(false)
      }
    })

    it("makes states that others take", () => {
      for (const state of states.filter((_, index) => index % 200 === 0))
        expect(stateOf(state, world)).toBe(state)
    })
  },
)
