import { describe, expect, it } from "vitest"
import { innWorld as world } from "@/src/sim/rooms"
import { stepArrivals } from "@/src/sim/arrivals"
import { billOf } from "@/src/sim/checkingOut"
import { CONFIG } from "@/src/sim/config"
import { cupIdsOf } from "@/src/sim/cups"
import { ROOM_5 } from "@/src/sim/dialogue"
import { isFullyClean } from "@/src/sim/faults"
import { linenIdsOf } from "@/src/sim/linen"
import { bagIdOf, isRubbish } from "@/src/sim/litter"
import { towelIdsOf } from "@/src/sim/towels"
import { isFull, otherRoomFor, roomToOffer } from "@/src/sim/freeRooms"
import { NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isToMakeUp } from "@/src/sim/makingUp"
import { dayReportOf } from "@/src/sim/report"
import {
  createGame,
  type GameState,
  type Goose,
  type Guest,
  type Loose,
} from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { stateOf } from "@/src/sim/check"
import { doorOf } from "@/src/sim/doors"
import { stepStormDamage } from "@/src/sim/stormDamage"
import { isOn, middleOf, partWay, roomAt, type Place } from "@/src/sim/world"
import { emptyInn, playUntil, withMess } from "./sallysDay"
import { ALL_REPAIRED, DAY, HOUR } from "./saturday"
import { PRESS } from "./states"

/*
 * The storm gets into some guest rooms, on a day that the world has for each.
 */

const ROOMS = Object.keys(world.guestRooms)
const CLOSING = ROOMS.filter(
  (room) => world.guestRooms[room].closesOn !== undefined,
)
const LASTING = ROOMS.filter((room) => !CLOSING.includes(room))
const dayOfClosing = (room: string) => world.guestRooms[room].closesOn!

/** The inn with nobody staying in it and nothing to do, and no storm damage yet. */
const innOn = (day: number, minute: number): GameState => ({
  ...emptyInn(day, minute),
  stormHit: {},
})

/** Not the first guest, who waits for whichever room is made ready. */
const someone: Guest = {
  ...createGame(world, { seed: 1, players: ["ann"] }).guests.find(
    ({ plan }) => plan === "wait",
  )!,
  id: "somebody",
}
/** The same once they have a key. */
const housed: Guest = { ...someone, waited: 0 }

it("gets into the two rooms at the far end, on the second day", () => {
  expect(CLOSING.map((room) => [room, dayOfClosing(room)])).toEqual([
    ["room-4", 1],
    ["room-5", 1],
  ])
})

describe("who takes a room before the storm gets into it", () => {
  /** They look at a room that is ready, and settle in. */
  const settled = (
    room: string,
    day: number,
    nights: number,
    change: Partial<GameState> = {},
  ) => {
    const empty = { ...innOn(day, 15 * HOUR), ...change }
    const checksOut = day + nights
    const looking: Guest = {
      ...{ ...someone, plan: "inspect", room, cameOn: day, checksOut },
      alarm: checksOut * DAY + 8 * HOUR,
      place: world.guestRooms[room].guestDestination,
    }
    const start: GameState = {
      ...{ ...empty, guests: [looking] },
      keys: { ...empty.keys, [room]: { kind: "guest", id: looking.id } },
    }
    const after = tick(world, start, {})
    const [guest] = after.guests
    expect(guest.plan).toBe("stay")
    return { guest, random: after.random }
  }

  it.each(CLOSING)("stays only until then: %s", (room) => {
    const day = dayOfClosing(room) - 1
    const once = settled(room, day, 1)
    for (const nights of [1, 2, 3]) {
      const { guest, random } = settled(room, day, nights)
      expect(guest).toEqual(once.guest)
      expect(random).toBe(once.random)
      expect(guest.checksOut).toBe(dayOfClosing(room))
      expect(guest.alarm).toBe(dayOfClosing(room) * DAY + 8 * HOUR)
      expect(billOf(guest)).toBe(CONFIG.roomPrices[room])
    }
  })

  it.each(LASTING)("stays as long as they like in others: %s", (room) => {
    for (const nights of [1, 2, 3])
      expect(settled(room, 0, nights).guest.checksOut).toBe(nights)
  })

  it.each(CLOSING)("has a night there also if they are late: %s", (room) => {
    const day = dayOfClosing(room)
    expect(settled(room, day, 2).guest.checksOut).toBe(day + 1)
  })

  it.each(CLOSING)(
    "stays as long as they like once it is repaired: %s",
    (room) => {
      const day = dayOfClosing(room) + 2
      for (const nights of [1, 2, 3])
        expect(settled(room, day, nights, ALL_REPAIRED).guest.checksOut).toBe(
          day + nights,
        )
    },
  )
})

const PLAYERS = ["ann", "bob"]
/** In the morning of a day, with nobody there but these players, one of them in the way. */
const inn = (day: number, change: Partial<GameState> = {}): GameState => {
  const empty = innOn(day, 9 * HOUR)
  const [{ place }] = empty.players
  return {
    ...{ ...empty, players: PLAYERS.map((id) => ({ id, place })) },
    ...change,
  }
}

describe("a room that the storm is about to get into", () => {
  const heldIn = (day: number, ...rooms: readonly string[]) =>
    inn(day, {
      guests: rooms.map((room): Guest => ({
        ...{ ...someone, id: `guest of ${room}`, plan: "stay", room },
        ...{ checksOut: day + 1, doing: "sleeping" },
        place: world.guestRooms[room].guestDestination,
      })),
    })
  const [room] = CLOSING
  const day = dayOfClosing(room)

  it("is given to nobody from that day on, until it is repaired", () => {
    const offers = (state: GameState) => {
      const given = [roomToOffer(world, state), otherRoomFor(world, state)]
      return CLOSING.some((each) => given.includes(each))
    }
    const full = (on: number, change = {}) => {
      const state = { ...heldIn(on, ...LASTING), ...change }
      return isFull(world, state.guests, state)
    }
    expect(offers(heldIn(day - 1, ...LASTING))).toBe(true)
    expect(offers(heldIn(day, ...LASTING))).toBe(false)
    expect(offers({ ...heldIn(day, ...LASTING), ...ALL_REPAIRED })).toBe(true)
    expect(full(day - 1)).toBe(false)
    expect(full(day)).toBe(true)
    expect(full(day, ALL_REPAIRED)).toBe(false)
  })

  it("isn't named at the desk, though nobody has it", () => {
    // Somebody has to have Room 5 for another to be offered, but not from that day on.
    expect(roomToOffer(world, inn(dayOfClosing(ROOM_5) - 1))).toBeNull()
    expect(LASTING).toContain(roomToOffer(world, inn(dayOfClosing(ROOM_5))))
  })

  it("keeps its key on its hook, and who has that can give it to nobody", () => {
    const { x, y, width, height } = world.guestRooms[room].keySlot
    const atHook: Place = {
      x: x + width / 2,
      y: y + height + CONFIG.playerHalfSize,
    }
    const { behind } = world.counter!
    const across: Place = {
      x: world.desk.x,
      y: behind.y + behind.height - CONFIG.playerHalfSize,
    }
    for (const id of PLAYERS) {
      const at = (state: GameState, place: Place): GameState => ({
        ...state,
        players: state.players.map((each) =>
          each.id === id ? { id, place } : each,
        ),
      })
      const tapOn = (on: number, change = {}) =>
        interactionsOf(
          world,
          at(inn(on, change), atHook),
          { id, place: atHook },
          CONFIG,
        ).tap
      const take = { kind: "takeKey", room }
      expect(tapOn(day - 1)).toEqual(take)
      expect(tapOn(day)).not.toEqual(take)
      expect(tapOn(day, ALL_REPAIRED)).toEqual(take)

      const givenOn = (on: number, change = {}) => {
        const start = at(inn(on, change), across)
        const next = tick(
          world,
          {
            ...{ ...start, guests: [someone] },
            keys: { ...start.keys, [room]: { kind: "player", id } },
          },
          { [id]: PRESS },
        )
        return next.guests[0].room
      }
      expect(givenOn(day - 1)).toBe(room)
      expect(givenOn(day)).toBeNull()
      expect(givenOn(day, ALL_REPAIRED)).toBe(room)
    }
  })

  it("isn't to be made up, nor in the report", () => {
    const left = (on: number, change = {}) => {
      const state = withMess(inn(on, change), [room])
      const { undone } = dayReportOf(world, state, on, CONFIG)
      return [isToMakeUp(world, state, room), undone.includes(room)]
    }
    expect(left(day - 1)).toEqual([true, true])
    expect(left(day)).toEqual([false, false])
    expect(left(day, ALL_REPAIRED)).toEqual([true, true])
  })

  it.each([1, 2, 3, 4, 5])("has nobody come for it, seed %i", (random) => {
    const comes = (change: Partial<GameState>) => {
      const arrivals = { day: day - 1, came: 0, due: [] }
      const start = inn(day, { random, arrivals, ...change })
      return stepArrivals(world, start, CONFIG).arrivals.due.length
    }
    const all = comes(ALL_REPAIRED)
    expect(comes({})).toBe(all - CLOSING.length)
    expect(comes({ closedRooms: CLOSING, ...ALL_REPAIRED })).toBe(comes({}))
  })

  it("has the first step of that day draw only for the others", () => {
    // The step before is still in the night of the day before
    const start = innOn(day, CONFIG.newDay)
    const last = { ...start, step: start.step - 1, random: 1 }
    const before = { ...last, arrivals: { day: day - 1, came: 0, due: [] } }
    const drawn = (change = {}) =>
      stepArrivals(world, { ...before, ...change }, CONFIG).arrivals
    expect(drawn().day).toBe(day)
    expect(drawn().due.length).toBe(
      drawn(ALL_REPAIRED).due.length - CLOSING.length,
    )
  })
})

describe("as the storm gets into a room", () => {
  const [room] = CLOSING
  const { bathroom, hallwayEntrance, interiorEntrance, guestDestination } =
    world.guestRooms[room]
  const day = dayOfClosing(room)
  const door = doorOf(world, room)!
  const inBath = middleOf(world.rooms[bathroom!].floors[0])
  const onHallwaySide = partWay(middleOf(door.doorway!), hallwayEntrance, 0.2)
  const morning = inn(day)
  const after = (state: GameState) => {
    const next = stepStormDamage(world, state, CONFIG)
    expect(stateOf(next, world)).toBe(next)
    return next
  }
  const withPlayer = (id: string, change: Partial<GameState["players"][0]>) =>
    morning.players.map((each) =>
      each.id === id ? { ...each, ...change } : each,
    )

  it("has a doorway that is half in the hallway", () => {
    expect(isOn(onHallwaySide, door.doorway!)).toBe(true)
    expect(roomAt(world, onHallwaySide)).toBe(roomAt(world, hallwayEntrance))
  })

  it("closes it for good, on its day and not before", () => {
    const early = inn(day - 1)
    expect(after(early)).toBe(early)
    const closed = after(morning)
    expect(closed.closedRooms).toEqual(CLOSING)
    expect(closed.stormHit).toEqual(
      Object.fromEntries(CLOSING.map((each) => [each, morning.step])),
    )
    expect(after(closed)).toBe(closed)
    const reopened = { ...closed, closedRooms: [] }
    expect(after(reopened)).toBe(reopened)
    expect(tick(world, morning, {}).closedRooms).toEqual(CLOSING)
  })

  it("shuts its door, and hangs up its key, whoever has that", () => {
    for (const id of PLAYERS) {
      const [other] = LASTING
      const start: GameState = {
        ...{ ...morning, doors: { ...morning.doors, [door.id]: true } },
        keys: { ...morning.keys, [room]: { kind: "player", id } },
      }
      const closed = after(start)
      expect(closed.doors[door.id]).toBe(false)
      expect(closed.keys[room]).toBe("rack")
      const keys = { ...start.keys, [other]: { kind: "player", id } } as const
      const others = after({ ...start, keys: { ...keys, [room]: "rack" } })
      expect(others.keys[other]).toEqual({ kind: "player", id })
    }
  })

  const PLACES: readonly (readonly [string, Place])[] = [
    ["in it", guestDestination],
    ["in its bathroom", inBath],
    ["inside its door", interiorEntrance],
    ["in its doorway", middleOf(door.doorway!)],
    ["in the half of that on the hallway's side", onHallwaySide],
  ]
  describe.each(PLACES)("waits for as long as somebody is %s", (_, place) => {
    it.each(PLAYERS)("who plays: %s", (id) => {
      const start = { ...morning, players: withPlayer(id, { place }) }
      expect(after(start).closedRooms).not.toContain(room)
      const gone = withPlayer(id, { place: hallwayEntrance })
      expect(after({ ...morning, players: gone }).closedRooms).toContain(room)
    })

    it("who is a guest of another room", () => {
      const [own] = LASTING
      const start: GameState = {
        ...morning,
        guests: [{ ...housed, plan: "walk", room: own, place }],
        keys: { ...morning.keys, [own]: { kind: "guest", id: "somebody" } },
      }
      expect(after(start).closedRooms).not.toContain(room)
    })

    it("who is Sally, the handyman, or the goose", () => {
      const shift = { from: day * DAY, until: (day + 1) * DAY }
      const maid = { ...morning.maid, shift, here: { place } }
      expect(after({ ...morning, maid }).closedRooms).not.toContain(room)
      const him = { hired: [], random: 1, day, shift, here: { place } }
      expect(after({ ...morning, handyman: him }).closedRooms) //
        .not.toContain(room)
      const goose = { place, does: "stalks", since: morning.step } as const
      expect(after({ ...morning, goose }).closedRooms).not.toContain(room)
    })
  })

  describe.each(PLACES)(
    "doesn't wait for a player who is away %s",
    (_, place) => {
      const away = { place, away: true as const }
      const playerIn = ({ players }: GameState, id: string) =>
        players.find((each) => each.id === id)!

      it.each(PLAYERS)("but has them out in the hallway: %s", (id) => {
        const start = { ...morning, players: withPlayer(id, away) }
        const closed = after(start)
        expect(closed.closedRooms).toEqual(CLOSING)
        expect(playerIn(closed, id)).toEqual({
          ...{ id, place: hallwayEntrance, away: true },
        })
        const [other] = PLAYERS.filter((each) => each !== id)
        expect(playerIn(closed, other)).toBe(playerIn(start, other))
      })

      it.each(PLAYERS)("who walks on from there once back: %s", (id) => {
        const closed = after({ ...morning, players: withPlayer(id, away) })
        const alongIt = { ...NO_INPUT, moveX: 1 } as const
        const back = tick(world, closed, { [id]: alongIt })
        expect(stateOf(back, world)).toBe(back)
        expect(playerIn(back, id)).toEqual({
          id,
          place: {
            ...hallwayEntrance,
            x: hallwayEntrance.x + CONFIG.playerSpeed,
          },
        })
      })

      it.each(PLAYERS)("but still for one who is there with them: %s", (id) => {
        const both = morning.players.map((each) => ({
          ...{ ...each, place },
          ...(each.id !== id && { away: true as const }),
        }))
        const held = after({ ...morning, players: both })
        expect(held.closedRooms).not.toContain(room)
        expect(held.players).toEqual(both)
        const players = both.map((each) =>
          each.id === id ? { ...each, place: hallwayEntrance } : each,
        )
        const closed = after({ ...morning, players })
        expect(closed.closedRooms).toContain(room)
        for (const each of closed.players)
          expect(each.place).toEqual(hallwayEntrance)
      })

      it("nor loses what they have in hand, whether they come back or not", () => {
        const [other] = LASTING
        const [, id] = PLAYERS
        const inHand = { kind: "carried", by: id } as const
        const holder = { kind: "player", id } as const
        const theirs = world.rooms[other].litter.map((each) => each.id)
        const [towels] = towelIdsOf(world, CONFIG)
        const stock = ({ laundry, towels: about }: GameState) =>
          laundry.towels +
          Object.values(about).reduce((sum, { count }) => sum + count, 0)
        const goes = (
          how: "briefly" | "forGood",
          change: Partial<GameState>,
        ) => {
          const start = {
            ...{ ...morning, players: withPlayer(id, { place }), ...change },
            keys: { ...morning.keys, [other]: holder },
          }
          expect(stateOf(start, world)).toBe(start)
          const inputs = { [id]: { ...NO_INPUT, away: how } }
          const closed = tick(world, start, inputs)
          expect(stateOf(closed, world)).toBe(closed)
          expect(closed.closedRooms).toContain(room)
          expect(playerIn(closed, id).place).toEqual(hallwayEntrance)
          expect(closed.keys[other]).toEqual(
            how === "briefly" ? holder : "rack",
          )
          return closed
        }
        /** Whether somebody can get at it again, or needn't. */
        const isOutside = (at: GameState["litter"][string] | undefined) =>
          at?.kind !== "floor" ||
          roomAt(world, at) === roomAt(world, hallwayEntrance)
        for (const thing of theirs) {
          const litter = { ...morning.litter, [thing]: inHand }
          expect(goes("briefly", { litter }).litter[thing]).toEqual(inHand)
          const left = goes("forGood", { litter }).litter[thing]
          expect(left.kind).not.toBe("carried")
          expect(isOutside(left)).toBe(true)
        }
        const held = { ...inHand, is: "clean", count: 2 } as const
        const start = { towels: { [towels]: held } }
        const kept = goes("briefly", start)
        expect(kept.towels[towels]).toEqual(held)
        const put = goes("forGood", start)
        expect(isOutside(put.towels[towels])).toBe(true)
        for (const each of [kept, put])
          expect(stock(each)).toBe(stock({ ...morning, ...start }))
      })
    },
  )

  it("has who is away out of the door's way too, if they only touch the doorway", () => {
    const { x, y, height } = door.doorway!
    const isBelow = hallwayEntrance.y > y
    const by = CONFIG.playerHalfSize / 2
    const place = {
      x: hallwayEntrance.x,
      y: isBelow ? y + height + by : y - by,
    }
    expect(x).toBeLessThan(place.x)
    expect(isOn(place, door.doorway!)).toBe(false)
    const [id] = PLAYERS
    const here = { ...morning, players: withPlayer(id, { place }) }
    expect(after(here).closedRooms).not.toContain(room)
    const away = withPlayer(id, { place, away: true })
    const closed = after({ ...morning, players: away })
    expect(closed.closedRooms).toContain(room)
    expect(closed.players[0].place).toEqual(hallwayEntrance)
  })

  it("waits for Sally to go through its door, or finish the room, if she has begun", () => {
    const shift = { from: day * DAY, until: (day + 1) * DAY }
    const place = hallwayEntrance
    const hallway = roomAt(world, place)
    const closesWith = (here: NonNullable<GameState["maid"]["here"]>) => {
      const maid = { ...morning.maid, shift, here }
      return after({ ...morning, maid }).closedRooms.includes(room)
    }
    expect(closesWith({ place })).toBe(true)
    expect(closesWith({ place, room })).toBe(false)
    const through = { from: hallway, to: room, shut: true }
    expect(closesWith({ place, through })).toBe(false)
    const handyman = {
      ...{ hired: [], random: 1, day, shift },
      here: { place, through },
    }
    expect(after({ ...morning, handyman }).closedRooms).not.toContain(room)
  })

  it("waits for the goose to stop banging at its door", () => {
    const goose: Goose = {
      ...{ place: hallwayEntrance, does: "bangs" },
      ...{ since: morning.step, door: door.id },
    }
    expect(after({ ...morning, goose }).closedRooms).not.toContain(room)
  })

  it("waits until its guest has checked out", () => {
    const plans = ["stay", "bringKey", "checkOut"] as const
    for (const plan of plans) {
      const start: GameState = {
        ...morning,
        guests: [
          {
            ...{ ...housed, plan, room, cameOn: day - 1, checksOut: day },
            place: world.desk,
          },
        ],
        keys: { ...morning.keys, [room]: { kind: "guest", id: "somebody" } },
      }
      expect(after(start).closedRooms).not.toContain(room)
      const guests = [{ ...start.guests[0], plan: "leave" as const }]
      const left = { ...start, guests, keys: morning.keys }
      expect(after(left).closedRooms).toContain(room)
    }
  })

  it("waits until everybody is up, for nobody to miss it", () => {
    for (const id of PLAYERS) {
      const asleep = { inBed: day - 1 }
      const players = withPlayer(id, asleep)
      expect(after({ ...morning, players }).closedRooms).toEqual([])
      const away = withPlayer(id, { ...asleep, away: true })
      expect(after({ ...morning, players: away }).closedRooms).toEqual(CLOSING)
    }
  })

  it("waits until the children have left on the morning after the first day", () => {
    const visit = { served: 0 }
    expect(
      after({ ...morning, visit, step: innOn(1, 7 * HOUR).step }),
    ).toHaveProperty("closedRooms", [])
    const late = { ...morning, visit, step: innOn(1, 10 * HOUR).step }
    expect(after(late).closedRooms).toEqual(CLOSING)
  })

  it("has a mouse in there slip out under the door", () => {
    const [home] = Object.keys(morning.mice)
    for (const [, place] of PLACES) {
      const way = [guestDestination]
      const mouse = { place, random: 1, sits: 0, way }
      const { mice } = after({ ...morning, mice: { [home]: mouse } })
      expect(mice[home]).toEqual({ place: hallwayEntrance, random: 1, sits: 1 })
    }
    const elsewhere = { place: hallwayEntrance, random: 1, sits: 5 }
    const mice = { [home]: elsewhere }
    expect(after({ ...morning, mice }).mice[home]).toEqual(elsewhere)
  })
  describe("what lies about or is in hand", () => {
    const [other] = LASTING
    const inHand = (by: string) => ({ kind: "carried", by }) as const
    const on = ({ x, y }: Place) => ({ kind: "floor", x, y }) as const
    const PUT_AWAY = { kind: "putAway" }
    const thingIn = (from: string, kind: string) =>
      world.rooms[from].litter.find((each) => each.kind === kind)!.id
    const litterAfter = (litter: GameState["litter"]) =>
      after({ ...morning, litter: { ...morning.litter, ...litter } }).litter
    const INSIDE = [guestDestination, inBath]
    const KINDS = world.rooms[other].litter.map(({ kind }) => kind)

    it.each(KINDS)(
      "goes back to its own room, or it could never be clean: %s",
      (kind) => {
        const theirs = thingIn(other, kind)
        for (const place of INSIDE) {
          const start = {
            ...morning,
            litter: { ...morning.litter, [theirs]: on(place) },
          }
          const closed = after(start)
          expect(closed.litter[theirs]).toEqual(PUT_AWAY)
          expect(isFullyClean(world, closed, other)).toBe(true)
        }
        const outside = on(hallwayEntrance)
        expect(litterAfter({ [theirs]: outside })[theirs]).toEqual(outside)
        for (const id of PLAYERS)
          expect(litterAfter({ [theirs]: inHand(id) })[theirs]).toEqual(
            inHand(id),
          )
      },
    )

    it.each(KINDS)(
      "goes home to the closed one from anywhere else: %s",
      (kind) => {
        const its = thingIn(room, kind)
        const inside = on(guestDestination)
        expect(litterAfter({ [its]: inside })[its]).toEqual(inside)
        const far = [hallwayEntrance, world.guestRooms[other].guestDestination]
        for (const place of far)
          expect(litterAfter({ [its]: on(place) })[its]).toEqual(PUT_AWAY)
        // Any bin will do for rubbish, but the rest can't be brought anywhere any more.
        for (const id of PLAYERS)
          expect(litterAfter({ [its]: inHand(id) })[its]).toEqual(
            isRubbish(kind) ? inHand(id) : PUT_AWAY,
          )
      },
    )

    it("is thrown away if it is a bag or a cup that lies in there", () => {
      const bag = bagIdOf(other, 1)
      const [cup] = cupIdsOf(CONFIG)
      const left = (at: Loose) => {
        const bags = { [bag]: at }
        const closed = after({ ...morning, bags, cups: { [cup]: at } })
        return { bags: closed.bags, cups: closed.cups }
      }
      for (const place of INSIDE)
        expect(left(on(place))).toEqual({ bags: {}, cups: {} })
      const outside = on(hallwayEntrance)
      expect(left(outside)).toEqual({
        bags: { [bag]: outside },
        cups: { [cup]: outside },
      })
      for (const id of PLAYERS) {
        const bags = { [bag]: inHand(id) }
        expect(after({ ...morning, bags }).bags).toEqual(bags)
        const cups = { [cup]: inHand(id) }
        expect(after({ ...morning, cups }).cups).toEqual(cups)
      }
    })

    it.each(["used", "wet", "clean"] as const)(
      "is back on its shelf if it is %s linen that lies in there",
      (is) => {
        const [sheets] = linenIdsOf(world, morning, CONFIG)
        const [towels] = towelIdsOf(world, CONFIG)
        const { laundry } = morning
        const withLinen = (at: Loose) =>
          after({
            ...morning,
            linen: { [sheets]: { ...at, is } },
            towels: { [towels]: { ...at, is, count: 2 } },
          })
        for (const place of INSIDE)
          expect(withLinen(on(place))).toMatchObject({
            ...{ linen: {}, towels: {} },
            laundry: {
              ...{ sheets: laundry.sheets + 1, towels: laundry.towels + 2 },
            },
          })
        const elsewhere = [on(hallwayEntrance), ...PLAYERS.map(inHand)]
        for (const at of elsewhere) {
          const kept = withLinen(at)
          expect(kept.laundry).toEqual(laundry)
          expect(Object.keys(kept.linen)).toEqual([sheets])
          expect(kept.towels[towels].count).toBe(2)
        }
      },
    )

    it("is back on its shelf if its guest was brought it", () => {
      const { laundry } = morning
      const lent = { [room]: 2, [other]: 1 }
      expect(
        after({ ...morning, laundry: { ...laundry, lent } }).laundry,
      ).toEqual({
        ...{ ...laundry, lent: { [other]: 1 } },
        towels: laundry.towels + 2,
      })
    })
  })
})

it("has Sally begin on no such room while it is still open", () => {
  // Players stand in both all day, and nothing else is to be done.
  const { firstDay } = CONFIG.maid
  const [first] = CLOSING
  const start: GameState = {
    ...withMess(inn(firstDay), CLOSING),
    players: CLOSING.map((room, i) => ({
      ...{ id: PLAYERS[i], place: world.guestRooms[room].guestDestination },
    })),
    mud: [
      {
        ...{ id: "mud-1-a", work: 0 },
        ...{ width: CONFIG.mudPatch.width, height: CONFIG.mudPatch.height },
        ...world.guestRooms[first].interiorEntrance,
      },
    ],
  }
  const states = playUntil(start, firstDay * DAY + 15 * HOUR)
  const last = states.at(-1)!
  expect(states.some(({ maid }) => maid.here)).toBe(true)
  expect(last.closedRooms).toEqual([])
  expect(last.mud).toEqual(start.mud)
  for (const { maid } of states) {
    if (!maid.here) continue
    expect(CLOSING).not.toContain(maid.here.room)
    expect(CLOSING).not.toContain(roomAt(world, maid.here.place))
  }
})
