import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedOf, wayToBed, wayToDesk } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { doorOf } from "@/src/sim/leaks"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR } from "./saturday"
import { towelsOf } from "./towelsOf"
import { awakeSince, outOfBed } from "./tired"

const ROOM = "room-3"
const ID = "pat"
const HOLD = { ...NO_INPUT, interactHeld: true }
const PRESS = { ...HOLD, interactPressed: true }

type Places = Readonly<Record<string, Place>>

/** A quiet morning with only this guest in the inn, and players at these places. */
const gameWith = (
  places: Places,
  change: Partial<Guest>,
  minutes = 9 * HOUR,
): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann"] })
  const { doing: _, ...sleeper } = game.guests.find(
    ({ room }) => room === ROOM,
  )!
  void _
  const guest: Guest = {
    ...{ ...outOfBed(sleeper), id: ID, plan: "goOut", place: HERE },
    ...awakeSince(minutes),
    ...change,
  }
  const hasKey = guest.plan !== "leave" && guest.room !== null
  return {
    ...at(game, minutes),
    ...{ guests: [guest], mud: [], report: null },
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    leaks: { ...game.leaks, [ROOM]: "fixed" },
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [
        room,
        hasKey && room === guest.room ? { kind: "guest", id: ID } : "rack",
      ]),
    ),
  }
}

/** In the hallway, between two doors and out of reach of both. */
const [one, other] = ["room-1", "room-3"].map(
  (room) => world.guestRooms[room].hallwayEntrance,
)
const HERE: Place = { x: Math.round((one.x + other.x) / 2), y: one.y }

const guestOf = ({ guests }: GameState) => guests.find(({ id }) => id === ID)!
const playerOf = ({ players }: GameState, id = "ann") =>
  players.find((player) => player.id === id)!
const saidBy = (state: GameState, id = "ann") => playerOf(state, id).said
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
const press = (state: GameState) => step(state, { ann: PRESS })

const { doors: SHUT } = gameWith({}, {})
const IN_ROOM = world.guestRooms[ROOM].guestDestination
const BED = wayToBed(world, SHUT, ROOM, IN_ROOM, CONFIG)!
const DESK = wayToDesk(world, ROOM)!

type Case = readonly [string, Partial<Guest>, Place]
const LEAVES = { plan: "leave" } as const
const IN_BED = { plan: "stay", doing: "reading", place: BED.down } as const

describe("E next to a guest with nothing to talk about", () => {
  it.each<Case>([
    ["on their way out", {}, HERE],
    ["back in", { plan: "comeBack" }, HERE],
    ["down to check out", { plan: "bringKey" }, HERE],
    ["leaving for good", LEAVES, HERE],
    ["reading in bed", IN_BED, BED.beside],
    [
      "at work at their desk",
      { plan: "stay", doing: "working", place: DESK.down },
      DESK.beside,
    ],
    [
      "getting up from bed",
      {
        ...IN_BED,
        doing: { rises: CONFIG.riseSteps - 1, from: "bed", then: "toDesk" },
      },
      BED.beside,
    ],
    [
      "standing by at a leak",
      { plan: "stay", doing: "standsBy", place: IN_ROOM },
      IN_ROOM,
    ],
  ])("has the player say something kind to one %s", (_, change, place) => {
    const start = gameWith({ ann: place }, change)
    const next = press(start)
    expect(saidBy(next)?.since).toBe(next.step)
    expect(playerOf(next).talk).toBeUndefined()
    // It makes no difference to them.
    expect(guestOf(next)).toEqual(guestOf(step(start)))
    expect(stateOf(next, world)).toBe(next)
    const read = readSave(writeSave(next), { world })
    expect(read.ok && read.state).toEqual(next)
  })

  it("is said from behind the counter to one who has just paid in front of it", () => {
    const { behind, front } = world.counter!
    const x = middleOf(front).x
    const start = gameWith(
      { ann: { x, y: behind.y + 1 } },
      { ...LEAVES, place: { x, y: front.y + front.height } },
    )
    expect(saidBy(press(start))).toBeDefined()
  })

  it.each<Case>([
    ["asleep", { ...IN_BED, doing: "sleeping" }, BED.beside],
    [
      "upset at being woken",
      { ...IN_BED, doing: { upset: 0 }, woken: 1 },
      BED.beside,
    ],
    ["out", { plan: "out", place: world.wayOut! }, world.wayOut!],
    [
      "in the next room, through the wall",
      { plan: "stay", doing: "standsBy", place: IN_ROOM },
      { x: IN_ROOM.x, y: HERE.y },
    ],
    ["far off", { place: world.guestRooms["room-5"].hallwayEntrance }, HERE],
  ])("isn't said to one who is %s", (_, change, place) => {
    expect(saidBy(press(gameWith({ ann: place }, change)))).toBeUndefined()
  })

  it("isn't said over somebody else's talk with them", () => {
    const start = gameWith(
      { ann: HERE, bob: HERE },
      { plan: "walk", ignored: true },
    )
    const talk = { guest: ID, line: "assigned", since: start.step } as const
    const [ann, bob] = start.players
    const next = press({ ...start, players: [ann, { ...bob, talk }] })
    expect(saidBy(next)).toBeUndefined()
  })

  it("isn't said to one who is on the phone, with whichever player", () => {
    const { x, y } = world.phone!
    const atPhone = { x, y: y - CONFIG.playerHalfSize - 1 }
    const start = gameWith({ ann: BED.beside, bob: atPhone }, IN_BED)
    const talk = { guest: ID, line: "asksForTowel", since: start.step } as const
    const [ann, bob] = start.players
    const next = press({ ...start, players: [ann, { ...bob, talk }] })
    expect(playerOf(next, "bob").talk).toEqual(talk)
    expect(saidBy(next)).toBeUndefined()
    expect(saidBy(press(start))).toBeDefined()
  })

  it("lets the player walk on, and is said once for each press", () => {
    const right = { moveX: 1 } as const
    const start = gameWith({ ann: HERE }, {})
    let state = step(start, { ann: { ...PRESS, ...right } })
    let quiet = step(start, { ann: { ...NO_INPUT, ...right } })
    const said = saidBy(state)
    expect(playerOf(state).place).toEqual(playerOf(quiet).place)
    expect(playerOf(state).place).not.toEqual(HERE)
    // It is held for longer than they say it, with the guest still beside them.
    const beside = (state: GameState) => ({ ...state, guests: start.guests })
    for (let i = 1; i < CONFIG.answerSteps; i += 1) {
      state = step(beside(state), { ann: HOLD })
      quiet = step(beside(quiet))
      expect(saidBy(state)).toEqual(said)
    }
    for (let i = 0; i < CONFIG.answerSteps; i += 1) {
      state = step(beside(state), { ann: HOLD })
      expect(saidBy(state)).toBeUndefined()
    }
  })

  it("doesn't hold up the report", () => {
    const start = gameWith({ ann: BED.beside }, IN_BED)
    const tap = { ...NO_INPUT, interactPressed: true }
    const next = step({ ...start, report: 3 }, { ann: tap })
    expect(saidBy(next)).toBeDefined()
    expect(next.report).toBe(4)
  })

  it("isn't said again while they still say something", () => {
    const first = press(gameWith({ ann: HERE }, {}))
    const second = press(step(first))
    expect(saidBy(second)).toEqual(saidBy(first))
    const choice = { choice: "rightWithYou", since: first.step } as const
    const [ann] = first.players
    const answered = { ...first, players: [{ ...ann, said: choice }] }
    expect(saidBy(press(answered))).toEqual(choice)
  })

  it("is said by two to the same guest at once, and to others in other rooms", () => {
    const start = gameWith({ ann: HERE, bob: HERE, cat: BED.beside }, {})
    const reader = { ...guestOf(start), ...IN_BED, id: "sam" }
    const both = { ...start, guests: [...start.guests, reader] }
    const next = step(both, { ann: PRESS, bob: PRESS, cat: PRESS })
    for (const id of ["ann", "bob", "cat"])
      expect(saidBy(next, id)?.since).toBe(next.step)
    const alone = step(both, { cat: PRESS })
    expect(saidBy(alone, "ann")).toBeUndefined()
    expect(saidBy(alone, "cat")).toEqual(saidBy(next, "cat"))
  })
})

it("isn't said to the other player, whom a press too late would greet", () => {
  const start = gameWith({ ann: HERE, bob: HERE }, { place: IN_ROOM })
  const next = step(start, { ann: PRESS, bob: PRESS })
  for (const id of ["ann", "bob"]) expect(saidBy(next, id)).toBeUndefined()
})

describe("all else that E does", () => {
  it("goes ahead at a door", () => {
    const place = world.guestRooms[ROOM].hallwayEntrance
    const next = press(gameWith({ ann: place }, { place }))
    expect(next.doors[doorOf(world, ROOM)!.id]).toBe(true)
    expect(saidBy(next)).toBeUndefined()
  })

  it("goes ahead at a bag on the floor, and as that is put down again", () => {
    const start = gameWith({ ann: HERE }, {})
    const bags = { bag: { kind: "floor", ...HERE } } as const
    const holding = press({ ...start, bags })
    expect(holding.bags.bag).toEqual({ kind: "carried", by: "ann" })
    expect(saidBy(holding)).toBeUndefined()
    // The guest is still there as they press again.
    const down = press({ ...holding, guests: start.guests })
    expect(down.bags.bag.kind).toBe("floor")
    expect(saidBy(down)).toBeUndefined()
  })

  it("goes ahead at a bed to be made, for a tap too", () => {
    const start = gameWith(
      { ann: BED.beside },
      { plan: "stay", doing: "standsBy", place: BED.beside },
    )
    const bed = bedOf(world, ROOM)!.id
    const fixtures = { ...start.fixtures, [bed]: { done: false, work: 0 } }
    const next = press({ ...start, fixtures })
    expect(next.fixtures[bed].work).toBe(1)
    expect(saidBy(next)).toBeUndefined()
    const tapped = step(
      { ...start, fixtures },
      { ann: { ...NO_INPUT, interactPressed: true } },
    )
    expect(saidBy(tapped)).toBeUndefined()
  })

  it("goes ahead at the key rack", () => {
    const { keySlot } = world.guestRooms["room-5"]
    const below = keySlot.y + keySlot.height + CONFIG.playerHalfSize + 1
    const place = { x: middleOf(keySlot).x, y: below }
    const next = press(gameWith({ ann: place }, { ...LEAVES, place }))
    expect(Object.values(next.keys)).toContainEqual({
      ...{ kind: "player", id: "ann" },
    })
    expect(saidBy(next)).toBeUndefined()
  })

  it("goes ahead with a towel for them", () => {
    const start = gameWith(
      { ann: BED.beside },
      { ...IN_BED, calledOn: 0, wants: { what: "towel", since: 0 } },
    )
    const since = start.step - 1
    const guests = [
      { ...guestOf(start), wants: { what: "towel", since } as const },
    ]
    const next = press({ ...start, guests, towels: towelsOf("ann") })
    expect(next.towels).toEqual({})
    expect(saidBy(next)).toBeUndefined()
  })

  it("goes ahead at the phone while it rings, and only then", () => {
    const { x, y } = world.phone!
    const place = { x, y: y - CONFIG.playerHalfSize - 1 }
    const start = gameWith({ ann: place }, { ...LEAVES, place })
    const caller = { ...guestOf(start), ...IN_BED, id: "sam" }
    const since = start.step
    const phone = {
      ...{ ...start.phone, day: 0, rings: { by: "sam", since } },
      calls: [{ at: 9 * HOUR, by: "sam", what: "towel" as const }],
    }
    const both = { ...start, guests: [guestOf(start), caller] }
    expect(saidBy(press(both))).toBeDefined()
    const next = press({ ...both, phone })
    expect(playerOf(next).talk?.guest).toBe("sam")
    expect(saidBy(next)).toBeUndefined()
  })

  it("leaves a key in hand", () => {
    const start = gameWith({ ann: HERE }, {})
    const holder = { kind: "player", id: "ann" } as const
    const keys = { ...start.keys, "room-5": holder }
    const next = press({ ...start, keys })
    expect(next.keys["room-5"]).toEqual(holder)
    expect(saidBy(next)).toBeDefined()
  })

  it("goes on with E held from there, as onto mud", () => {
    const start = gameWith({ ann: HERE }, {})
    const mud = {
      ...{ id: "mud", work: 0, width: 2400, height: 1200 },
      // Out of reach until they have walked a little
      ...{ x: HERE.x + CONFIG.reach + 1, y: HERE.y },
    }
    let state = step({ ...start, mud: [mud] }, { ann: PRESS })
    expect(saidBy(state)).toBeDefined()
    expect(state.mud).toEqual([mud])
    for (let i = 0; i <= CONFIG.mudWorkSteps; i += 1)
      state = step(state, { ann: { ...HOLD, moveX: 1 } })
    expect(state.mud).toEqual([])
  })
})

/** What a player says who greets the same guest again and again. */
const wordsSaid = (start: GameState, times = 12) => {
  const words: string[] = []
  let state = start
  for (let i = 0; i < times; i += 1) {
    const next = press(state)
    words.push(saidBy(next)!.choice)
    const { guests, doors } = start
    state = { ...next, guests, doors, step: next.step + CONFIG.answerSteps }
  }
  return words
}

describe("what is said", () => {
  const MORNING = ["goodMorning", "haveANiceDay"]
  const AFTERNOON = ["goodAfternoon", "haveANiceDay"]
  const EVENING = ["goodEvening", "haveANiceEvening"]
  const NIGHT = ["goodEvening", "sleepWell"]
  const { morningFrom, afternoonFrom, eveningFrom } = CONFIG.kindWords
  it.each([
    ["morning", afternoonFrom - HOUR, MORNING],
    ["afternoon", afternoonFrom + 1, AFTERNOON],
    ["late afternoon", eveningFrom - HOUR, AFTERNOON],
    ["evening", eveningFrom + 1, EVENING],
  ])("fits the %s, and them", (_, minutes, words) => {
    const said = (change: Partial<Guest>) =>
      new Set(wordsSaid(gameWith({ ann: HERE }, change, minutes), 6))
    expect(said({})).toEqual(new Set([...words, "enjoyYourStay"]))
    for (const plan of ["bringKey", "leave"] as const)
      expect(said({ plan })).toEqual(new Set([...words, "safeTravels"]))
  })

  it("fits who is up after midnight, and wishes nobody who leaves a good sleep", () => {
    const said = (change: Partial<Guest>) =>
      new Set(wordsSaid(gameWith({ ann: HERE }, change, DAY + HOUR), 6))
    expect(said({})).toEqual(new Set([...NIGHT, "enjoyYourStay"]))
    for (const plan of ["bringKey", "leave"] as const)
      expect(said({ plan })).toEqual(new Set(["goodEvening", "safeTravels"]))
  })

  it.each([
    ["morning", DAY + morningFrom, NIGHT, MORNING],
    ["afternoon", afternoonFrom, MORNING, AFTERNOON],
    ["evening", eveningFrom, AFTERNOON, EVENING],
    ["night", DAY, EVENING, NIGHT],
  ])("changes to the %s right on time", (_, minutes, before, after) => {
    const start = gameWith({ ann: HERE }, {}, minutes)
    /** All they could say at a time so many steps later. */
    const wordsAt = (later: number) =>
      new Set(
        // The same time in games whose steps differ, by which it is picked
        [0, 1, 2].map((more) => {
          const step = start.step + later + more
          return saidBy(press({ ...start, step, playFrom: more }))!.choice
        }),
      )
    expect(wordsAt(-1)).toEqual(new Set([...before, "enjoyYourStay"]))
    expect(wordsAt(0)).toEqual(new Set([...after, "enjoyYourStay"]))
  })

  it("is never the same twice in a row for a player", () => {
    const words = wordsSaid(gameWith({ ann: HERE }, {}))
    words.slice(1).forEach((word, i) => expect(word).not.toBe(words[i]))
    // Also when it was another player who spoke in between
    const start = gameWith({ ann: HERE, bob: HERE }, {})
    const first = press(start)
    const later = {
      ...{ ...first, guests: start.guests },
      step: first.step + CONFIG.answerSteps,
    }
    const between = step(later, { bob: PRESS })
    const last = press({ ...between, guests: start.guests })
    expect(saidBy(last)?.choice).not.toBe(saidBy(first)?.choice)
  })
})
