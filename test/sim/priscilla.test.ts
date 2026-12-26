import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { KEEPSAKES, keepsakeIdOf } from "@/src/sim/keepsakes"
import { innWorld as world } from "@/src/sim/rooms"
import { TAKES_ONE } from "@/src/sim/priscilla"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { distance, roomAt } from "@/src/sim/world"
import { NO_INPUT } from "@/src/shared/sim/input"
import { randomBelow } from "@/src/shared/sim/random"
import { interactionsOf } from "@/src/sim/interaction"
import { laterDay } from "@/src/sim/laterDay"
import { startleGuests } from "@/src/sim/intruding"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { whereItGoes } from "@/src/sim/whereTo"
import { at, minutesOf } from "./saturday"
import { priscillasEvening, stagedEvening } from "./stagedEvening"
import { PRESS } from "./states"

const { keepsakes: rules, troubles } = CONFIG
const HALLWAY = "hallway"

/** Every state from one until something is so, which it must be in so many minutes. */
const untilSo = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  most = 180,
) => {
  const states = [start]
  for (let left = stepsIn(most, CONFIG); !isSo(states.at(-1)!); left -= 1) {
    if (left === 0) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}
const ownerOf = ({ guests, priscilla }: GameState) =>
  guests.find(({ id }) => id === priscilla?.guest)!
const lyingIn = ({ keepsakes }: GameState) =>
  Object.values(keepsakes).filter(({ kind }) => kind === "floor")

const evening = stagedEvening(world, { seed: 1, players: ["ann"] })

describe("an evening of a later day to try things out on", () => {
  it("is one that a game could come to, with guests who are up", () => {
    expect(stateOf(evening, world)).toBe(evening)
    expect(evening.troubles.day).toBeGreaterThanOrEqual(troubles.fromDay)
    expect(evening.guests.length).toBeGreaterThan(2)
    const later = untilSo(
      evening,
      (state) => minutesOf(state) > minutesOf(evening) + 60,
    ).at(-1)!
    expect(stateOf(later, world)).toBe(later)
    expect(later.guests).toHaveLength(evening.guests.length)
  })
})

describe("the evening on which a guest gives her belongings away", () => {
  const start = priscillasEvening(world, { seed: 1, players: ["ann"] })
  const states = untilSo(
    start,
    (state) =>
      state.priscilla !== undefined &&
      state.priscilla.lays === undefined &&
      ownerOf(state).plan === "stay",
  )
  const done = states.at(-1)!

  it("has her walk out and lay them in a row in the hallway, one after another", () => {
    const counts = states.map((state) => lyingIn(state).length)
    expect(counts[0]).toBe(0)
    counts.slice(1).forEach((count, i) => {
      expect(count - counts[i]).toBeLessThanOrEqual(1)
      expect(count).toBeGreaterThanOrEqual(counts[i])
    })
    expect(Object.keys(done.keepsakes)).toEqual(KEEPSAKES.map(keepsakeIdOf))
    const places = lyingIn(done).map((thing) => {
      if (thing.kind !== "floor") throw new Error("It isn't there")
      return thing
    })
    places.forEach((place, i) => {
      expect(roomAt(world, place)).toBe(HALLWAY)
      if (i > 0)
        expect(distance(places[i - 1], place)).toBeGreaterThan(rules.size.width)
    })
    // Each came to lie at her feet.
    const first = states.find((state) => lyingIn(state).length === 1)!
    expect(roomAt(world, ownerOf(first).place)).toBe(HALLWAY)
    expect(ownerOf(first).says?.line).toBe("givesAllAway")
  })

  it("has her back in her room then, and it happens once", () => {
    const owner = ownerOf(done)
    expect(roomAt(world, owner.place)).toBe(owner.room)
    expect(done.priscillaWaits).toBeUndefined()
  })

  it("can be saved at any moment of it", () => {
    for (const state of states.filter((_, i) => i % 40 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      expect(read).toEqual({ ok: true, state })
    }
  })

  it("keeps her for the morning after, if she was to leave on it", () => {
    const today = evening.troubles.day
    const guests = start.guests.map((guest) => ({
      ...guest,
      checksOut: today + 1,
    }))
    const begun = untilSo({ ...start, guests }, ({ priscilla }) =>
      Boolean(priscilla),
    ).at(-1)!
    expect(ownerOf(begun).checksOut).toBe(today + 2)
  })

  it("doesn't come without a guest who is up for it", () => {
    const out = { ...start, guests: [] }
    const later = untilSo(
      out,
      (state) => minutesOf(state) > minutesOf(evening) + 5 + rules.waits,
    ).at(-1)!
    expect(later.priscilla).toBeUndefined()
    expect(later.keepsakes).toEqual({})
    expect(later.priscillaWaits).toBeUndefined()
  })

  it("waits for a guest who is up for it", () => {
    const { guests, keys } = start
    const onRack = Object.keys(keys).map((room) => [room, "rack"] as const)
    const out = { ...start, guests: [], keys: Object.fromEntries(onRack) }
    const waits = untilSo(
      out,
      (state) => minutesOf(state) > minutesOf(start) + 20,
    ).at(-1)!
    expect(waits.priscilla).toBeUndefined()
    expect(waits.priscillaWaits).toBeGreaterThan(minutesOf(waits))
    expect(stateOf(waits, world)).toBe(waits)
    expect(readSave(writeSave(waits), { world })).toEqual({
      ...{ ok: true, state: waits },
    })
    const begun = tick(world, { ...waits, guests, keys }, {})
    expect(begun.priscilla).toBeDefined()
    expect(begun.priscillaWaits).toBeUndefined()
  })

  it.each([1, 2, 3])(
    "can be tried out from shortly before: game %i",
    (seed) => {
      const options = { seed, players: ["ann"], event: "priscilla" }
      const begun = laterDay(world, options)
      expect(stateOf(begun, world)).toBe(begun)
      expect(begun.priscilla).toBeUndefined()
      const gives = untilSo(
        begun,
        (state) => lyingIn(state).length === KEEPSAKES.length,
      ).at(-1)!
      expect(ownerOf(gives).look).toBe(rules.look)
      expect(stateOf(gives, world)).toBe(gives)
    },
  )
})

describe("the guests who help themselves", () => {
  const start = priscillasEvening(world, { seed: 1, players: ["ann"] })
  const holders = ({ keepsakes }: GameState) =>
    Object.values(keepsakes).flatMap((at) =>
      at.kind === "carried" ? [at.by] : [],
    )
  const roomsWithThem = ({ keepsakes }: GameState) =>
    Object.values(keepsakes).flatMap((at) =>
      at.kind === "floor" && roomAt(world, at) !== HALLWAY
        ? [roomAt(world, at)]
        : [],
    )
  const states = untilSo(
    start,
    (state) => roomsWithThem(state).length === rules.takers,
    300,
  )
  const done = states.at(-1)!

  it("come out one at a time, pick one up and carry it home", () => {
    for (const state of states)
      expect(holders(state).length).toBeLessThanOrEqual(1)
    const carrying = states.find((state) => holders(state).length > 0)!
    const [id] = holders(carrying)
    const taker = carrying.guests.find((guest) => guest.id === id)!
    expect(id).not.toBe(carrying.priscilla!.guest)
    expect(roomAt(world, taker.place)).toBe(HALLWAY)
    expect(TAKES_ONE).toContain(taker.says?.line)
    expect(stateOf(carrying, world)).toBe(carrying)
  })

  it("take one each, and leave some where they lie", () => {
    const rooms = roomsWithThem(done)
    expect(new Set(rooms).size).toBe(rooms.length)
    expect(rooms).not.toContain(ownerOf(done).room)
    expect(lyingIn(done)).toHaveLength(KEEPSAKES.length)
    expect(rooms.length).toBeLessThan(KEEPSAKES.length)
  })

  it("find nothing if players have put it all away", () => {
    const out = states.find(
      (state) => lyingIn(state).length === KEEPSAKES.length,
    )!
    const own = world.playerStarts[0]
    const keepsakes = Object.fromEntries(
      Object.keys(out.keepsakes).map((id) => [
        id,
        { kind: "floor", x: own.x - 800, y: own.y - 700 } as const,
      ]),
    )
    const later = untilSo(
      { ...out, keepsakes },
      (state) => minutesOf(state) > minutesOf(done),
      300,
    )
    for (const state of later) expect(holders(state)).toEqual([])
    expect(later.at(-1)!.guests.map(({ plan }) => plan)).not.toContain("potter")
  })

  it("turn back if somebody was quicker, and put down what they can't take home", () => {
    const setOut = states.find(({ guests, priscilla }) =>
      guests.some(
        ({ id, plan }) => plan === "potter" && id !== priscilla!.guest,
      ),
    )!
    const taker = setOut.guests.find(
      ({ id, plan }) => plan === "potter" && id !== setOut.priscilla!.guest,
    )!
    const gone = { ...setOut, keepsakes: {} }
    const back = untilSo(
      gone,
      ({ guests }) => guests.find(({ id }) => id === taker.id)!.plan === "stay",
      60,
    )
    expect(back.every((state) => holders(state).length === 0)).toBe(true)
    const carrying = states.find((state) => holders(state).length > 0)!
    const guests = carrying.guests.map((guest) =>
      guest.id === holders(carrying)[0]
        ? { ...guest, plan: "bringKey" as const, doing: undefined }
        : guest,
    )
    const next = tick(world, { ...carrying, guests }, {})
    expect(holders(next)).toEqual([])
    expect(lyingIn(next)).toHaveLength(lyingIn(carrying).length + 1)
  })
})

describe("the morning after", () => {
  const evening = priscillasEvening(world, { seed: 1, players: ["ann"] })
  const { day } = evening.troubles
  const tomorrow = (day + 1) * MINUTES_PER_DAY
  const begun = untilSo(evening, ({ priscilla }) => priscilla !== undefined)
  // Nothing else is to come on the day after.
  const start: GameState = {
    ...begun.at(-1)!,
    troubles: { ...evening.troubles, day: day + 1, due: [] },
  }
  const states = untilSo(
    start,
    (state) =>
      state.priscilla?.wants === true && ownerOf(state).plan === "potter",
    15 * 60,
  )
  const asks = untilSo(
    states.at(-1)!,
    (state) => ownerOf(state).says?.line === "wantsItBack",
    60,
  ).at(-1)!
  const owner = ownerOf(asks)
  const [ann] = asks.players
  const [ID] = Object.keys(asks.keepsakes)
  /** Ann is beside her, with one of her things in hand. */
  const withOne = (state: GameState): GameState => ({
    ...state,
    players: [{ ...ann, place: ownerOf(state).place }],
    keepsakes: {
      ...state.keepsakes,
      [ID]: { kind: "carried", by: ann.id },
    },
  })
  const memoriesOf = (state: GameState) =>
    state.guests.find(({ id }) => id === owner.id)!

  it("has her stand by her door, and want it all back", () => {
    const from = states.findIndex(({ priscilla }) => priscilla?.wants)
    expect(minutesOf(states[from])).toBeGreaterThanOrEqual(
      tomorrow + rules.wantsFrom,
    )
    expect(minutesOf(asks)).toBeLessThan(tomorrow + rules.wantsUntil - 90)
    expect(owner.place).toEqual(world.guestRooms[owner.room!].hallwayEntrance)
    expect(Object.keys(asks.keepsakes)).toHaveLength(KEEPSAKES.length)
    for (const state of states.filter((_, i) => i % 500 === 0))
      expect(stateOf(state, world)).toBe(state)
    expect(stateOf(asks, world)).toBe(asks)
    const read = readSave(writeSave(asks), { world })
    expect(read).toEqual({ ok: true, state: asks })
  })

  it("has her want it back with a hangover too, if she was out to sing that night", () => {
    const duet = { with: "somebody", back: tomorrow + 60 }
    const guests = asks.guests.map((guest) => {
      if (guest.id !== owner.id) return guest
      // Coffee isn't what she comes out for.
      const { craving: _, ...her } = guest
      void _
      return { ...her, duet, hungover: true as const }
    })
    const ownerIn = (state: GameState) =>
      state.guests.find(({ id }) => id === owner.id)!
    // Until she has given up on it, and is back in her room
    const morning = untilSo(
      { ...asks, guests },
      (state) => ownerIn(state).plan === "stay",
      15 * 60,
    )
    const plans = new Set(morning.map((state) => ownerIn(state).plan))
    expect([...plans]).toEqual(["potter", "goUp", "stay"])
    for (const state of morning.filter((_, i) => i % 20 === 0))
      expect(stateOf(state, world), ownerIn(state).plan).toBe(state)
  })

  it("has until ten, as she says", () => {
    expect(rules.wantsUntil).toBe(10 * 60)
  })

  it("has a press beside her hand one over, but not the evening before", () => {
    const state = withOne(asks)
    const [player] = state.players
    const { tap } = interactionsOf(world, state, player, CONFIG)
    expect(tap).toEqual({ kind: "giveKeepsake", id: ID, guest: owner.id })
    const next = tick(world, state, { ann: PRESS })
    expect(Object.keys(next.keepsakes)).toHaveLength(KEEPSAKES.length - 1)
    expect(next.keepsakes[ID]).toBeUndefined()
    expect(ownerOf(next).says?.line).toBe("hasOneBack")
    const { wants: _, ...before } = state.priscilla!
    void _
    const early = { ...state, priscilla: before }
    const then = interactionsOf(world, early, player, CONFIG).tap
    expect(then?.kind).not.toBe("giveKeepsake")
  })

  it("shows where what is in hand goes, and with empty hands where there is more", () => {
    const state = withOne(asks)
    const [player] = state.players
    expect(whereItGoes(world, state, player, CONFIG).goals).toEqual([
      { kind: "guest", id: owner.id },
    ])
    const inLobby = { ...player, place: world.desk }
    const empty = { ...asks, players: [inLobby] }
    const { door } = whereItGoes(world, empty, inLobby, CONFIG)
    expect(door).toBe("hallway/lobby")
    const nothing = { ...empty, keepsakes: {} }
    expect(whereItGoes(world, nothing, inLobby, CONFIG).door).toBeNull()
  })

  it("pleases her once she has the last of it back, and is over", () => {
    const keepsakes = { [ID]: asks.keepsakes[ID] }
    const next = tick(world, withOne({ ...asks, keepsakes }), { ann: PRESS })
    expect(next.priscilla).toBeUndefined()
    const her = memoriesOf(next)
    expect(reasonsOf(her, CONFIG)).toContain("keepsakesBack")
    expect(happinessOf(her)).toBe(
      happinessOf(owner) + CONFIG.stars.keepsakesBack,
    )
    expect(her.says?.line).toBe("hasAllBack")
    expect(stateOf(next, world)).toBe(next)
    const home = untilSo(next, (state) => memoriesOf(state).plan === "stay", 60)
    expect(roomAt(world, memoriesOf(home.at(-1)!).place)).toBe(owner.room)
  })

  it("costs if anything is missing by the time she said, and is over too", () => {
    const states = untilSo(
      { ...asks, players: [{ ...ann, place: world.playerStarts[0] }] },
      ({ priscilla }) => !priscilla,
      200,
    )
    const next = states.at(-1)!
    expect(minutesOf(next)).toBeGreaterThanOrEqual(tomorrow + rules.wantsUntil)
    expect(next.keepsakes).toEqual({})
    const her = memoriesOf(next)
    expect(reasonsOf(her, CONFIG)).toContain("keepsakesLost")
    expect(her.says?.line).toBe("leavesTheRest")
    expect(stateOf(next, world)).toBe(next)
  })

  it("has those who took one mind nobody who comes for it, but only then", () => {
    const [taker, at] = asks.guests.flatMap((guest) => {
      const thing = Object.values(asks.keepsakes).find(
        (each) => each.kind === "floor" && roomAt(world, each) === guest.room,
      )
      return thing ? [guest] : []
    })
    void at
    const { room } = taker
    const { interiorEntrance, hallwayEntrance } = world.guestRooms[room!]
    const awake = {
      ...asks,
      guests: asks.guests.map((guest) =>
        guest.id === taker.id
          ? {
              ...{ ...guest, plan: "stay" as const, doing: "reading" as const },
              place: world.guestRooms[room!].guestDestination,
            }
          : guest,
      ),
    }
    const comeIn = (state: GameState) => {
      const before = {
        ...state,
        players: [{ ...ann, place: hallwayEntrance }],
      }
      const after = {
        ...state,
        players: [{ ...ann, place: interiorEntrance }],
      }
      return startleGuests(world, before.players, after, CONFIG)
    }
    expect(comeIn(awake)).toBe(awake.guests)
    expect(comeIn({ ...awake, keepsakes: {} })).not.toBe(awake.guests)
  })

  it("is over with nothing said if she has gone", () => {
    const guests = asks.guests.filter(({ id }) => id !== owner.id)
    const next = tick(world, { ...asks, guests }, {})
    expect(next.priscilla).toBeUndefined()
    expect(next.keepsakes).toEqual({})
  })
})

describe("Priscilla herself", () => {
  const evening = priscillasEvening(world, { seed: 1, players: ["ann"] })
  const { day } = evening.troubles
  const noon = day * MINUTES_PER_DAY + 12 * 60
  const { look } = rules
  /** Two come in on the day of it, or of nothing. */
  const twoCome = (troubles: GameState["troubles"]): GameState => ({
    ...at(evening, noon),
    guests: [],
    keys: Object.fromEntries(
      Object.keys(evening.keys).map((room) => [room, "rack" as const]),
    ),
    fire: { fed: noon, work: 0 },
    players: [
      {
        id: "ann",
        place: { x: world.desk.x, y: world.desk.y + CONFIG.unitsPerTile },
      },
    ],
    troubles,
    arrivals: { day, came: 0, due: [noon + 1, noon + 50] },
  })
  const both = (start: GameState) =>
    untilSo(start, ({ guests }) => guests.length === 2).at(-1)!

  it("is the first to come in on that day, and stays for the morning after", () => {
    const state = both(twoCome(evening.troubles))
    const [first, second] = state.guests
    expect(first.look).toBe(look)
    expect(first.checksOut).toBeGreaterThan(day + 1)
    expect(second.look).toBeLessThan(CONFIG.arrivals.looks)
    expect(stateOf(state, world)).toBe(state)
    const none = { ...evening.troubles, due: [] }
    for (const guest of both(twoCome(none)).guests)
      expect(guest.look).toBeLessThan(CONFIG.arrivals.looks)
  })

  it("says at the desk what she has come for, and can be offered a room", () => {
    const states = untilSo(
      twoCome(evening.troubles),
      ({ players: [{ talk }] }) => talk !== undefined,
    )
    const [ann] = states.at(-1)!.players
    expect(ann.talk?.line).toBe("comesToDie")
  })

  it("is who gives her belongings away, if she is there", () => {
    expect(evening.guests.filter((guest) => guest.look === look)).toHaveLength(
      1,
    )
    const guests = evening.guests.toReversed()
    const begun = untilSo({ ...evening, guests }, ({ priscilla }) =>
      Boolean(priscilla),
    ).at(-1)!
    expect(ownerOf(begun).look).toBe(look)
  })
})

it("comes to an end whatever players do meanwhile, also if one leaves with something", () => {
  for (const seed of [1, 2]) {
    let state = priscillasEvening(world, { seed, players: ["ann", "bob"] })
    const end = (state.troubles.day + 1) * MINUTES_PER_DAY + rules.wantsUntil
    let random = seed
    const draw = (max: number) => {
      const drawn = randomBelow(random, max)
      random = drawn.random
      return drawn.value
    }
    /** They walk one way for a while, and press now and then. */
    let ways = [0, 0, 0, 0]
    for (let i = 0; minutesOf(state) <= end + 1; i += 1) {
      if (i % 25 === 0) ways = ways.map(() => draw(3) - 1)
      const [ax, ay, bx, by] = ways as (-1 | 0 | 1)[]
      const isLeaving = minutesOf(state) > end - 60
      state = tick(world, state, {
        ann: { ...(draw(15) === 0 ? PRESS : NO_INPUT), moveX: ax, moveY: ay },
        bob: isLeaving
          ? { ...NO_INPUT, away: "forGood" }
          : { ...(draw(15) === 0 ? PRESS : NO_INPUT), moveX: bx, moveY: by },
      })
      if (i % 100 === 0 && stateOf(state, world) !== state)
        expect.fail(`No such state, with seed ${seed} at step ${state.step}`)
    }
    expect(state.priscilla).toBeUndefined()
    expect(state.keepsakes).toEqual({})
    expect(state.guests.map(({ pottersTo }) => pottersTo)).not.toContainEqual(
      expect.anything(),
    )
  }
}, 60_000)
