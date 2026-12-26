import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { minutesAt, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { startOf } from "../ending"
import { isGooseAbout, isLooseGoose, sendGoose } from "@/src/sim/goose"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import {
  createGame,
  type GameState,
  type Goose,
  type Guest,
  type Player,
} from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import {
  isInStreet,
  middleOf,
  roomAt,
  type Place,
  distance,
} from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, HOUR, NOBODY_COMES } from "./saturday"
import { awakeSince, outOfBed } from "./tired"

const { unitsPerTile: TILE, stepsPerSecond: SECOND } = CONFIG
const LOBBY = roomAt(inn, inn.desk)
const FRONT_DOOR = frontDoorOf(inn)!.id
const INSIDE = insideFrontDoor(inn)!
const STREET = inn.rooms[roomAt(inn, inn.wayOut!)]
const IN_STREET = STREET.markers["front-door"]
const [ROOM] = Object.keys(inn.guestRooms)
const { guestDestination: IN_ROOM, hallwayEntrance: IN_HALLWAY } =
  inn.guestRooms[ROOM]
const ROOM_DOOR = inn.rooms[ROOM].doors.find(
  ({ to }) => to.room === roomAt(inn, IN_HALLWAY),
)!.id
const AFTERNOON = 17.5 * HOUR

const game = createGame(inn, { seed: 1, players: ["ann"] })
/** One of those who stay there, up and about on a walk through the inn. */
const walker = (change: Partial<Guest> = {}): Guest => {
  const { doing: _, ...guest } = outOfBed(game.guests[0])
  void _
  const here = { wasHere: true, room: ROOM, waited: 0, wet: false } as const
  const up = { ...guest, ...here, ...awakeSince(CONFIG.startMinute) }
  return { ...up, checksOut: 1, plan: "comeBack", place: INSIDE, ...change }
}
/** One who waits at the desk for a room. */
const { wasHere: _, ...waits } = walker({
  ...{ plan: "wait", room: null, place: inn.desk },
})
void _
type Start = Partial<GameState> & Readonly<{ who?: readonly Partial<Player>[] }>
const inn5PM = ({ who = [{}], ...changes }: Start = {}): GameState =>
  at(
    {
      ...{ ...game, guests: [], mud: [], ...NOBODY_COMES },
      phone: { ...game.phone, day: 0 },
      keys: Object.fromEntries(
        Object.keys(game.keys).map((room) => [room, "rack"]),
      ),
      players: who.map((each, i) => ({
        ...{ id: ["ann", "bob"][i], place: inn.desk },
        ...each,
      })),
      ...changes,
    },
    AFTERNOON,
  )

const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(inn, state, inputs)
/** Every state from one until it is so. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
  seconds = 60,
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > seconds * SECOND) throw new Error("It never is so")
    states.push(step(states.at(-1)!, inputs(states.at(-1)!)))
  }
  return states
}
const gooseOf = ({ goose }: GameState): Goose => {
  if (!isLooseGoose(goose)) throw new Error(`The goose is ${goose}`)
  return goose
}
const does =
  (...what: readonly Goose["does"][]) =>
  ({ goose }: GameState) =>
    isLooseGoose(goose) && what.includes(goose.does)
const isBitten = ({ players }: GameState) =>
  players.some(({ bitten }) => bitten)
/** One that is about in the inn already, after somebody. */
const withGoose = (state: GameState, goose: Partial<Goose> = {}): GameState => {
  const { step: since } = state
  return {
    ...state,
    goose: { ...{ place: INSIDE, does: "stalks", since }, ...goose },
  }
}
const towards = (
  from: Place,
  to: Place,
  more: Partial<PlayerInput> = {},
): PlayerInput => {
  const way = (one: number, other: number) =>
    (Math.abs(other - one) < TILE / 4 ? 0 : Math.sign(other - one)) as
      -1 | 0 | 1
  return {
    ...{ ...NO_INPUT, ...more },
    ...{ moveX: way(from.x, to.x), moveY: way(from.y, to.y) },
  }
}

describe("a goose", () => {
  it("isn't about before it is sent in, and is sent in once at most", () => {
    const start = inn5PM()
    expect(start.goose).toBe("notYet")
    expect(isGooseAbout(start)).toBe(false)
    const sent = sendGoose(inn, start)
    expect(isGooseAbout(sent)).toBe(true)
    expect(sendGoose(inn, sent)).toBe(sent)
    const gone = { ...start, goose: "gone" } as const
    expect(sendGoose(inn, gone)).toBe(gone)
  })

  it("throws the front door open, and storms into the lobby", () => {
    const start = sendGoose(inn, inn5PM())
    expect(start.doors[FRONT_DOOR]).toBe(true)
    const states = until(start, does("honks"))
    expect(roomAt(inn, gooseOf(states.at(-1)!).place)).toBe(LOBBY)
    expect(states.length).toBeLessThan(2 * SECOND)
  })

  it("goes for a guest in the lobby first, even with a player nearer", () => {
    const start = inn5PM({ guests: [waits], who: [{ place: INSIDE }] })
    const states = until(sendGoose(inn, start), ({ guests }) =>
      guests.some(({ bitten }) => bitten),
    )
    expect(states.some(isBitten)).toBe(false)
    expect(states.length).toBeLessThan(8 * SECOND)
  })

  it("warns before every attack: it stands and hisses for about a second", () => {
    const start = sendGoose(inn, inn5PM())
    const states = until(start, ({ step }) => step > start.step + 40 * SECOND)
    const bites = states.filter(
      (state, i) => isBitten(state) && i > 0 && !isBitten(states[i - 1]),
    )
    expect(bites.length).toBeGreaterThan(1)
    for (const bite of bites) {
      const before = states.slice(0, states.indexOf(bite))
      const charge = before.findLastIndex((state) => !does("charges")(state))
      const hiss = before
        .slice(0, charge + 1)
        .findLastIndex((state) => !does("hisses")(state))
      const hissed = before.slice(hiss + 1, charge + 1)
      expect(hissed.length).toBeGreaterThan(0.6 * SECOND)
      const [first] = hissed
      for (const state of hissed)
        expect(gooseOf(state).place).toEqual(gooseOf(first).place)
    }
  })
})

/** As it bites somebody who stands there. */
const bite = (state: GameState) => until(withGoose(state), isBitten)

describe("a player whom it bites", () => {
  const start = inn5PM()

  it("yelps, is pushed on, and can do nothing for about a second", () => {
    const [before, bitten] = bite(start).slice(-2)
    const [ann] = bitten.players
    expect(ann.said).toEqual({ choice: "ouch", since: bitten.step })
    expect(interactionsOf(inn, bitten, ann, CONFIG).tap).toBeNull()
    const over = until(
      bitten,
      (state) => !isBitten(state),
      () => ({ ann: { ...NO_INPUT, moveX: 1, interactPressed: true } }),
    )
    expect(over.length).toBeGreaterThan(0.8 * SECOND)
    expect(over.length).toBeLessThan(2 * SECOND)
    const [from, to] = [before, over.at(-1)!].map(
      ({ players }) => players[0].place,
    )
    expect(distance(from, to)).toBeGreaterThan(TILE / 2)
    expect(distance(from, to)).toBeLessThan(3 * TILE)
    // Away from it, wherever they wanted to go
    const goose = gooseOf(before).place
    expect(distance(goose, to)).toBeGreaterThan(distance(goose, from))
  })

  it("can be saved as it bites who has just answered a guest, whose reply is still to come", () => {
    const bitten = bite(inn5PM({ guests: [waits] })).at(-1)!
    const {
      step,
      guests: [guest],
    } = bitten
    const talk = { guest: guest.id, line: "goodbye", since: step + 5 } as const
    const [ann] = bitten.players
    const state = { ...bitten, players: [{ ...ann, talk }] }
    expect(stateOf(bitten, inn)).toBe(bitten)
    expect(stateOf(state, inn)).toBe(state)
    const tooLate = { ...talk, since: step + CONFIG.replySteps + 1 }
    const never = { ...state, players: [{ ...ann, talk: tooLate }] }
    expect(stateOf(never, inn)).toBeNull()
  })

  it("learns that it follows them, and where it has to go", () => {
    const over = until(bite(start).at(-1)!, (state) => !isBitten(state))
    expect(over.at(-1)!.players[0].said?.choice).toBe("itFollowsMe")
  })

  it("drops what they carry, where it can be picked up again", () => {
    const bags = { "bag-room-1-1": { kind: "carried", by: "ann" } } as const
    const bitten = bite({ ...start, bags }).at(-1)!
    const [bag] = Object.values(bitten.bags)
    expect(bag.kind).toBe("floor")
    expect(stateOf(bitten, inn)).not.toBeNull()
  })

  it("keeps their key, their money and the stars of their guests", () => {
    const keys = {
      ...start.keys,
      [ROOM]: { kind: "player", id: "ann" },
    } as const
    const bitten = bite({ ...start, keys }).at(-1)!
    expect(bitten.keys).toEqual(keys)
    expect(bitten.spent).toEqual(start.spent)
    expect(bitten.payments).toEqual(start.payments)
  })

  it("stops talking and working", () => {
    const guest: Guest = { ...waits, gooseBit: "first" }
    const busy = {
      ...start,
      guests: [guest],
      players: [
        {
          ...start.players[0],
          workIn: 0,
          talk: { guest: guest.id, line: "needsRoom", since: start.step },
        },
      ],
    } as const
    const [ann] = step(bite(busy).at(-1)!).players
    expect(ann.talk).toBeUndefined()
    expect(ann.workIn).toBeUndefined()
  })

  it("is left alone for a few seconds after it, wherever they are", () => {
    const states = until(
      withGoose(start),
      ({ step }) => step > start.step + 40 * SECOND,
    )
    const bites = states.flatMap((state, i) =>
      isBitten(state) && i > 0 && !isBitten(states[i - 1]) ? [i] : [],
    )
    expect(bites.length).toBeGreaterThan(1)
    bites.slice(1).forEach((each, i) => {
      expect(each - bites[i]).toBeGreaterThan(4 * SECOND)
    })
  })

  it("sees it back off, and honk", () => {
    const bitten = bite(start).at(-1)!
    const boasts = until(bitten, does("honks")).at(-1)!
    const { place } = boasts.players[0]
    expect(distance(gooseOf(boasts).place, place)).toBeGreaterThan(2 * TILE)
  })

  it("gets away by running, not by walking", () => {
    // Along the hallway, which is the longest way there is
    const { floors } = inn.rooms[roomAt(inn, IN_HALLWAY)]
    const [floor] = floors
    const y = middleOf(floor).y
    const from = { x: floor.x + floor.width / 2, y }
    const flees = (runs?: true) => {
      const state = withGoose(inn5PM({ who: [{ place: from }] }), {
        place: { x: from.x + 3 * TILE, y },
      })
      const inputs = { ann: { ...NO_INPUT, moveX: -1, runs } } as const
      let now = state
      for (let i = 0; i < 5 * SECOND; i += 1) {
        now = step(now, inputs)
        if (isBitten(now)) return false
      }
      return true
    }
    expect([flees(true), flees()]).toEqual([true, false])
  })

  it("dodges a charge by a step to the side", () => {
    const states = until(withGoose(start), does("charges"))
    // As it gets ready to charge, it looks no more where they are.
    const hissing = states.findLast(does("hisses"))!
    const goose = gooseOf(hissing).place
    const from = hissing.players[0].place
    const isAcross = Math.abs(goose.x - from.x) > Math.abs(goose.y - from.y)
    const aside = { ...NO_INPUT, [isAcross ? "moveY" : "moveX"]: 1 }
    const begins = states[states.length - 1 - CONFIG.goose.locksSteps]
    const dodged = until(begins, does("stalks", "gloats"), () => ({
      ann: { ...aside, runs: true },
    }))
    expect(dodged.some(isBitten)).toBe(false)
  })
})

describe("a guest whom it bites", () => {
  const bitten = (guest: Guest) => {
    const start = sendGoose(inn, inn5PM({ guests: [guest] }))
    return until(start, ({ guests }) => guests.some(({ bitten }) => bitten))
  }
  /** On after that until they have got over it. */
  const over = (states: readonly GameState[]) =>
    until(states.at(-1)!, ({ guests }) => !guests.some((each) => each.bitten))

  it("says where the goose belongs, and gives a star less, once a stay", () => {
    const states = bitten(walker({ place: inn.desk, plan: "goOut" }))
    const [before, after] = states.slice(-2)
    const [guest] = after.guests
    expect(guest.says).toEqual({ line: "gooseBitMe", since: after.step })
    expect(stayOf(guest)!.stars - stayOf(before.guests[0])!.stars).toBe(
      CONFIG.stars.gooseBit,
    )
    expect(stayOf(guest)!.reasons).toContain("gooseBit")
    // It leaves them alone from then on.
    const later = withGoose(
      { ...after, players: [{ ...after.players[0], place: IN_ROOM }] },
      { last: { kind: "guest", id: guest.id } },
    )
    const [again] = until(later, does("bangs", "hisses")).slice(-1)
    expect(gooseOf(again).does).toBe("bangs")
  })

  it("costs a star only for the first of them, whether they are still there or not", () => {
    const first: Guest = {
      ...walker({ place: IN_ROOM, plan: "stay" }),
      ...{ id: "first", gooseBit: "first" },
    }
    const next = walker({ place: inn.desk, plan: "goOut" })
    const left = {
      ...{ guest: "first", room: ROOM, amount: 0, fullPrice: 0, stars: 1 },
      paidAt: 1,
      reasons: ["gooseBit"],
    } as const
    for (const change of [
      { guests: [next, first] },
      { guests: [next], payments: [left] },
    ]) {
      const start = sendGoose(inn, inn5PM(change))
      const bitten = until(start, ({ guests }) =>
        guests.some(({ bitten }) => bitten),
      ).at(-1)!
      const [guest] = bitten.guests
      expect(guest.gooseBit).toBe("later")
      expect(stayOf(guest)!.reasons).not.toContain("gooseBit")
      expect(stateOf(bitten, inn)).not.toBeNull()
    }
  })

  it("runs up to their room from a seat in the lobby", () => {
    const [seat] = inn.seats
    const sits = walker({
      ...{ plan: "sit", doing: "sitting", place: seat.down, seat: seat.id },
      busyUntil: AFTERNOON + HOUR,
    })
    const states = bitten(sits)
    const [guest] = states.at(-1)!.guests
    expect(guest).toMatchObject({ plan: "goUp", doing: "toBed" })
    expect(guest.seat).toBeUndefined()
    for (const state of [states.at(-1)!, ...over(states)])
      expect(stateOf(state, inn)).not.toBeNull()
    const [from, to] = [states.at(-1)!, over(states).at(-1)!].map(
      ({ guests }) => guests[0].place,
    )
    expect(distance(from, to)).toBeGreaterThan(5 * TILE)
  })

  it("runs from the desk, and is back there after a while to wait on", () => {
    const states = bitten(waits)
    const run = over(states)
    const far = run.map(({ guests }) => distance(guests[0].place, inn.desk))
    expect(Math.max(...far)).toBeGreaterThan(3 * TILE)
    expect(run.at(-1)!.guests[0]).toMatchObject({
      ...{ plan: "wait", place: inn.desk },
    })
  })

  it("is nobody who is in their own room", () => {
    const reads = walker({ plan: "stay", doing: "reading", place: IN_ROOM })
    const start = inn5PM({
      guests: [reads],
      doors: { ...game.doors, [ROOM_DOOR]: true },
      who: [{ place: IN_STREET }],
    })
    const near = withGoose(start, { place: IN_HALLWAY })
    const after = until(near, does("hisses", "bangs"))
    expect(gooseOf(after.at(-1)!).after?.kind).toBe("player")
  })
})

describe("a shut door", () => {
  /** Ann in a guest room with its door shut, and the goose in the hallway. */
  const hides = withGoose(inn5PM({ who: [{ place: IN_ROOM }] }), {
    place: IN_HALLWAY,
  })

  it("holds it for a while, until it has banged it open", () => {
    const states = until(hides, ({ doors }) => doors[ROOM_DOOR])
    expect(states.at(-2)).toSatisfy(does("bangs"))
    expect(states.length).toBeGreaterThan(3 * SECOND)
    expect(states.length).toBeLessThan(12 * SECOND)
    expect(until(states.at(-1)!, isBitten).length).toBeGreaterThan(1)
  })

  it("shoves it out of the doorway that it is in, to the nearer side", () => {
    const { doorway } = inn.rooms[ROOM].doors.find(
      ({ id }) => id === ROOM_DOOR,
    )!
    const place = middleOf(doorway!)
    const next = step({ ...hides, goose: { ...gooseOf(hides), place } })
    const now = gooseOf(next).place
    expect(stateOf(next, inn)).not.toBeNull()
    expect(distance(now, place)).toBeGreaterThan(0)
    expect(distance(now, place)).toBeLessThan(1.5 * TILE)
  })
})

describe("to be rid of it", () => {
  const outside = (
    isOpen: boolean,
    who: Partial<Player> = { place: INSIDE },
  ) => {
    const start = inn5PM({ who: [who] })
    const doors = { ...start.doors, [FRONT_DOOR]: isOpen }
    return withGoose({ ...start, doors }, { place: IN_STREET })
  }

  it("one leads it out of the front door, as it follows", () => {
    const start = inn5PM({ who: [{ place: IN_STREET }] })
    const doors = { ...start.doors, [FRONT_DOOR]: true }
    const states = until(
      withGoose({ ...start, doors }),
      ({ goose }) => isLooseGoose(goose) && isInStreet(inn, goose.place),
    )
    expect(states.length).toBeLessThan(10 * SECOND)
  })

  it("somebody calls for the door as it is out there", () => {
    const start = inn5PM({ who: [{ place: IN_STREET }] })
    const doors = { ...start.doors, [FRONT_DOOR]: true }
    const said = until(
      withGoose({ ...start, doors }, { last: { kind: "player", id: "ann" } }),
      ({ players }) => players[0].said?.choice === "shutTheDoor",
    )
    expect(isInStreet(inn, gooseOf(said.at(-1)!).place)).toBe(true)
  })

  it("is gone for good once that is shut on it", () => {
    const next = step(outside(false))
    expect(isGooseAbout(next)).toBe(false)
    expect(next.players[0].said?.choice).toBe("andStayOut")
    const last = until(next, ({ goose }) => goose === "gone").at(-1)!
    expect(sendGoose(inn, last)).toBe(last)
  })

  it("comes back in for as long as it is open", () => {
    const states = until(outside(true, { place: inn.desk }), isBitten)
    expect(isGooseAbout(states.at(-1)!)).toBe(true)
  })

  it("is gone for good some way down the street, too", () => {
    const start = outside(true, { place: inn.wayOut! })
    const next = step(withGoose(start, { place: inn.wayOut! }))
    expect(isGooseAbout(next)).toBe(false)
  })
})

describe("if nobody manages", () => {
  const LATE = startOf("headlights")
  const leavesAt = CONFIG.goose.leavesAt
  const late = (who: readonly Partial<Player>[]) => {
    const start = inn5PM({ who })
    const step =
      start.playFrom! + stepsIn(leavesAt - CONFIG.startMinute, CONFIG)
    return withGoose({ ...start, step }, { place: IN_ROOM })
  }

  it("struts out of the front door by itself, through shut doors, before the end of the day", () => {
    const start = late([{ place: inn.desk }])
    const states = until(start, ({ goose }) => goose === "gone")
    expect(states.some(does("struts"))).toBe(true)
    expect(states.some(isBitten)).toBe(false)
    expect(playStepAt(states.at(-1)!)).toBeLessThan(LATE)
    const left = states.findLast(({ goose }) => isLooseGoose(goose))!
    expect(isInStreet(inn, gooseOf(left).place)).toBe(true)
  })

  it("is gone by the end in every case", () => {
    const start = late([{ place: inn.desk }])
    const last = { ...start, step: start.playFrom! + LATE - 1 }
    expect(step(last).goose).toBe("gone")
  })
})

it("plays the same for a loaded game, at every moment of it", () => {
  const guest = walker({ place: inn.desk, plan: "goOut" })
  let state = sendGoose(
    inn,
    inn5PM({ guests: [guest], who: [{}, { place: IN_HALLWAY }] }),
  )
  const seen = new Set<string>()
  while (minutesAt(playStepAt(state), CONFIG) < 20 * HOUR) {
    if (isLooseGoose(state.goose)) seen.add(state.goose.does)
    const read = readSave(writeSave(state), { world: inn })
    expect(read).toEqual({ ok: true, state })
    const { place } = state.players[0]
    const inputs = { ann: towards(place, IN_HALLWAY, { runs: true }) }
    state = step(state, inputs)
  }
  expect([...seen]).toEqual(
    expect.arrayContaining(["stalks", "hisses", "charges", "gloats", "struts"]),
  )
}, 60_000)
