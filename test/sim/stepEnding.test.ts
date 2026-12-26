import { describe, expect, it } from "vitest"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import {
  endingAt,
  isEndingOver,
  type EndingPart,
  VISITOR,
} from "@/src/sim/ending"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { askedOf, pageOf } from "@/src/sim/report"
import {
  createGame,
  type GameState,
  type Guest,
  type KeyHolder,
  type Player,
} from "@/src/sim/state"
import { frontDoorOf, visitorAt } from "@/src/sim/visitor"
import { saidByVisitor } from "@/src/sim/visit"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { toldTo } from "@/src/sim/talking"
import { roomAt } from "@/src/sim/world"
import { OVER, SERVED, startOf } from "../ending"
import { bookedInn as booked } from "../bookedInn"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, fridayNight } from "./saturday"
import { isSaidBy, lineSteps } from "@/src/sim/speech"

const LOBBY = roomAt(inn, inn.desk)
const BY_BED = inn.rooms["manager-room"].markers["by-bed"]
const IN_ROOM_3 = inn.guestRooms["room-3"].guestDestination
const FRONT_DOOR = frontDoorOf(inn)!.id
const HALLWAY_DOOR = inn.rooms[LOBBY].doors.find(
  ({ to }) => to.room === "hallway",
)!.id
const RIGHT = { ...NO_INPUT, moveX: 1 } as const

/** The first evening, one step before a part of the ending, with players there. */
const before = (part: EndingPart, players: readonly Player[]): GameState => {
  const night = fridayNight(inn, { players: players.map(({ id }) => id) })
  const start = at({ ...night, players }, CONFIG.startMinute)
  const played = startOf(part) - 1
  const isServed = played >= SERVED.visit.served
  const from = start.playFrom!
  return {
    ...{ ...start, step: from + played },
    visit: isServed ? { served: from + SERVED.visit.served } : null,
  }
}
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(inn, state, inputs)
/** Every state from one until the ending is over. */
const toTheEnd = (start: GameState, inputs: Inputs = {}) => {
  const states = [start]
  while (!isEndingOver(states.at(-1)!))
    states.push(step(states.at(-1)!, inputs))
  return states
}
const roomsOf = ({ players }: GameState) =>
  players.map(({ place }) => roomAt(inn, place))

const ANN: Player = { id: "ann", place: IN_ROOM_3 }
const BOB: Player = { id: "bob", place: inn.desk }

describe("the ending of the first day, in the inn", () => {
  it("holds nobody up until somebody goes to get the kids", () => {
    const start = before("headlights", [ANN, BOB])
    for (const state of toTheEnd(start)) {
      if (["quiet"].includes(endingAt(state)?.part ?? "")) break
      expect(state.players.map(({ place }) => place)).toEqual([
        ...[ANN.place, BOB.place],
      ])
    }
  })

  it("is what everybody comes to the lobby for then, whatever they do", () => {
    const guest = fridayNight(inn).guests[0].id
    const line = "needsRoom" as const
    const busy: Player = { ...ANN, workIn: 0, talk: { guest, line, since: 0 } }
    const away: Player = { id: "cat", place: BY_BED, away: true }
    const start = before("quiet", [busy, BOB, away])
    const begun = step(start, { cat: { ...NO_INPUT, away: "briefly" } })
    expect(roomsOf(begun)).toEqual([LOBBY, LOBBY, LOBBY])
    // Who is there already stays where they are.
    expect(begun.players[1].place).toEqual(BOB.place)
    const [ann, , cat] = begun.players
    expect(ann.place).not.toEqual(cat.place)
    expect(ann.talk).toBeUndefined()
  })

  it("lets players walk about until somebody gets the kids, and not then", () => {
    const walks = (part: EndingPart) => {
      const start = before(part, [BOB])
      const now = step(step(start, { bob: RIGHT }), { bob: RIGHT })
      return now.players[0].place.x > step(start).players[0].place.x
    }
    expect(walks("asks")).toBe(true)
    // Nor in the step in which they are gone
    const start = step(before("quiet", [BOB]))
    expect(step(start, { bob: RIGHT }).players).toEqual(start.players)
    expect(walks("children")).toBe(false)
  })

  it("has everybody back who has left the lobby meanwhile", () => {
    expect(roomsOf(step(before("quiet", [ANN])))).toEqual([LOBBY])
  })

  it("has the front door open for who comes, who goes, and for the children", () => {
    const states = toTheEnd(before("headlights", [BOB]))
    const opened = states.filter(
      ({ doors }, i) => doors[FRONT_DOOR] && !states[i - 1]?.doors[FRONT_DOOR],
    )
    expect(opened.map((state) => endingAt(state)?.part)).toEqual([
      ...["comesIn", "goesOut", "children"],
    ])
    for (const state of states) {
      if (visitorAt(inn, state, CONFIG)?.isAtDoor)
        expect(state.doors[FRONT_DOOR]).toBe(true)
      if (endingAt(state)?.part === "quiet")
        expect(state.doors[FRONT_DOOR]).toBe(false)
    }
    expect(states.at(-1)!.doors[FRONT_DOOR]).toBe(false)
  })

  it("has the door to the hallway fly open for the children, and shut after them", () => {
    const states = toTheEnd(before("headlights", [BOB]))
    const isOpen = ({ doors }: GameState) => doors[HALLWAY_DOOR] === true
    const first = states.findIndex(isOpen)
    expect(endingAt(states[first])?.part).toBe("children")
    for (const state of states.slice(first))
      expect(isOpen(state)).toBe(endingAt(state)?.part === "children")
  })

  it("holds up guests while the children run, who go on after it", () => {
    const [walker, ...others] = fridayNight(inn).guests
    const { doing: _, ...up } = walker
    void _
    const place = inn.guestRooms["room-3"].hallwayEntrance
    const guest = { ...up, plan: "goOut" as const, place }
    const start = { ...before("quiet", [BOB]), guests: [guest, ...others] }
    const states = toTheEnd(start)
    const placesIn = (part: EndingPart) =>
      states
        .filter((state) => endingAt(state)?.part === part)
        .map(({ guests }) => guests[0].place)
    expect(new Set(placesIn("quiet")).size).toBeGreaterThan(1)
    expect(new Set(placesIn("children")).size).toBe(1)
    expect(new Set(placesIn("black")).size).toBeGreaterThan(1)
    // Time goes on, and who drops out is gone.
    const later = step(before("children", [BOB]))
    const gone = step(later, { bob: { ...NO_INPUT, away: "briefly" } })
    expect(gone.step).toBe(later.step + 1)
    expect(gone.players[0].away).toBe(true)
  })

  it("holds up guests also after a player has left for good, who puts down what they have", () => {
    const [walker, ...others] = fridayNight(inn).guests
    const { doing: _, ...up } = walker
    void _
    const place = inn.guestRooms["room-3"].hallwayEntrance
    const guest = { ...up, plan: "goOut" as const, place }
    const start = before("children", [ANN, BOB])
    const inputs: Inputs = { bob: { ...NO_INPUT, away: "forGood" } }
    let state: GameState = {
      ...{ ...start, guests: [guest, ...others] },
      keys: { ...start.keys, "room-2": { kind: "player", id: "bob" } },
    }
    // The step in which the children come is still one of play.
    state = step(state)
    const held = state.guests[0].place
    for (let i = 0; i < 5; i += 1) {
      state = step(state, inputs)
      expect(state.keys["room-2"]).toBe("rack")
      expect(state.guests[0].place).toEqual(held)
    }
  })

  it("ends with everybody in bed, with the report on the day open", () => {
    const [ann, bob] = [ANN, { ...BOB, away: true as const }]
    const inputs: Inputs = { bob: { ...NO_INPUT, away: "briefly" } }
    const last = toTheEnd(before("headlights", [ann, bob]), inputs).at(-1)!
    expect(endingAt(last)).toBeNull()
    last.players.forEach((player, i) => {
      expect(player.inBed).toBe(0)
      expect(pageOf(player)).toBe("report")
      expect(player.place).toEqual(inn.playerStarts[i])
    })
    let next = last
    for (;;) {
      const asked = askedOf(inn, next, "ann")
      if (!asked) break
      const choice = asked.choices.at(0) ?? null
      next = step(next, { ...inputs, ann: { ...NO_INPUT, choice } })
    }
    expect(isNight(next)).toBe(true)
  })

  it("goes on from a save in the middle of it, and only makes such as can be", () => {
    // With nobody asleep already, who can't be at this time
    const night = before("headlights", [ANN, BOB])
    const { keys } = createGame(inn, { seed: 1, players: [] })
    const start = { ...night, keys, guests: [] }
    for (const state of toTheEnd(start))
      expect(stateOf(state, inn)).toEqual(state)
  })

  it("is not for players who were in bed before there was one", () => {
    const inBed: Player = { id: "ann", place: BY_BED, inBed: 0 }
    const start = before("children", [inBed, { id: "bob", place: IN_ROOM_3 }])
    const next = step(start)
    expect(next.players[1].place).toEqual(IN_ROOM_3)
    expect(next.doors).toEqual(start.doors)
  })
})

describe("the one who has reserved a room", () => {
  const placeIn = (part: EndingPart) =>
    visitorAt(inn, step(before(part, [BOB])), CONFIG)

  it("comes in to the bell, and goes again", () => {
    expect(placeIn("headlights")).toBeNull()
    expect(placeIn("comesIn")?.isAtDoor).toBe(true)
    const { place, isAtDoor } = placeIn("asks")!
    expect(isAtDoor).toBe(false)
    expect(place).toEqual(inn.desk)
    expect(placeIn("getsKids")?.place).toEqual(place)
    expect(placeIn("quiet")).toBeNull()
  })

  it("has the bell to themselves: guests who wait there move up for them", () => {
    const { desk } = inn
    const start = before("headlights", [BOB])
    const { doing: _, ...up } = start.guests[0]
    void _
    // Three in a row from the bell, and the last as new as the first
    const waiting = [0, 1, 2].map((spot): Guest => ({
      ...{ ...up, id: `waits-${spot}`, room: null, plan: "wait", waited: 0 },
      place: { ...desk, x: desk.x + spot * CONFIG.guestSize },
    }))
    const states = toTheEnd({ ...start, guests: waiting })
    const there = states.filter((state) => endingAt(state)?.part === "asks")
    // Who has waited for too long walks off past the others.
    const rowIn = ({ guests }: GameState) =>
      guests.filter(({ plan }) => plan === "wait")
    expect(rowIn(there[0])).toHaveLength(waiting.length)
    for (const state of there) {
      const visitor = visitorAt(inn, state, CONFIG)!.place
      const row = rowIn(state)
      const all = [visitor, ...row.map(({ place }) => place)]
      all.forEach((one, i) =>
        all.slice(i + 1).forEach((other) => {
          const far = Math.hypot(one.x - other.x, one.y - other.y)
          expect(far).toBeGreaterThanOrEqual(CONFIG.guestSize)
        }),
      )
    }
    // They walk there, and don't jump.
    states.slice(1).forEach(({ guests }, i) => {
      for (const { id, place } of guests) {
        const was = states[i].guests.find((guest) => guest.id === id)!.place
        expect(Math.abs(place.x - was.x)).toBeLessThanOrEqual(
          CONFIG.playerSpeed,
        )
      }
    })
  })

  it("goes round those who wait in a row at the desk", () => {
    const { desk } = inn
    for (const state of toTheEnd(before("comesIn", [BOB]))) {
      const { place } = visitorAt(inn, state, CONFIG) ?? {}
      const isInRow =
        place && place.x > desk.x && place.x < desk.x + 4 * CONFIG.guestSize
      if (isInRow)
        expect(place.y - desk.y).toBeGreaterThan(CONFIG.guestSize / 2)
    }
  })

  it("walks through nothing, and never jumps", () => {
    const { furniture, walls } = inn.rooms[LOBBY]
    const places = toTheEnd(before("comesIn", [BOB])).flatMap(
      (state) => visitorAt(inn, state, CONFIG)?.place ?? [],
    )
    places.forEach(({ x, y }, i) => {
      const last = places[i - 1] ?? places[i]
      const far = Math.abs(x - last.x) + Math.abs(y - last.y)
      expect(far).toBeLessThan(CONFIG.playerSpeed)
      const isIn = [...furniture, ...walls].some(
        (thing) =>
          x > thing.x &&
          x < thing.x + thing.width &&
          y > thing.y &&
          y < thing.y + thing.height,
      )
      expect(isIn).toBe(false)
    })
  })
})

describe("what they say", () => {
  const linesIn = (start: GameState) =>
    toTheEnd(start)
      .map((state) => ({ state, says: saidByVisitor(inn, state, CONFIG) }))
      .filter(
        ({ says }, i, all) => says && says.since !== all[i - 1]?.says?.since,
      )
      .map(({ state, says }) => {
        // Each from the step it is first seen
        expect(says!.since).toBe(state.step)
        return says!.line
      })
  const ready = before("headlights", [BOB])
  const bed = Object.keys(inn.guestRooms).indexOf(MASTER_BEDROOM) + 1
  /** The same with the key given at once as they come to the desk. */
  const given = (start: GameState): GameState => ({
    ...start,
    visit: { served: start.playFrom! + startOf("asks") },
  })
  const unmade: GameState = {
    ...ready,
    fixtures: { ...ready.fixtures, [`bed-${bed}`]: { done: false, work: 0 } },
  }

  it("is that they get the kids, once they have been given the key", () => {
    expect(linesIn(given(ready))).toEqual(["getsTheKids"])
  })

  it("is also that they won't mind, if it isn't made up", () => {
    expect(linesIn(given(unmade))).toEqual(["wontMind", "getsTheKids"])
  })

  it("is ever so polite while they wait, and as they help themselves", () => {
    const lines = linesIn(ready)
    expect(lines.slice(0, -2).every((line) => line === "noRush")).toBe(true)
    expect(lines.slice(0, -2).length).toBeGreaterThan(0)
    expect(lines.slice(-2)).toEqual(["helpsHimself", "getsTheKids"])
  })

  it("is said to its end before the next, and before they go", () => {
    const states = toTheEnd(unmade)
    states.forEach((state, i) => {
      const says = saidByVisitor(inn, state, CONFIG)
      const next = states[i + 1] && saidByVisitor(inn, states[i + 1], CONFIG)
      if (says && next?.since !== says.since)
        expect(isSaidBy(says, state.step + 1, CONFIG)).toBe(true)
    })
  })
})

describe("going to bed on the first day", () => {
  it("has to wait for the ending, and can be done once it is over", () => {
    const tapAt = (played: number, day = 0) => {
      const start = before("headlights", [{ id: "ann", place: BY_BED }])
      const step = start.playFrom! + played + day * CONFIG.stepsPerDay
      const visit = { served: start.playFrom! + SERVED.visit.served }
      const state = { ...start, step, visit }
      return interactionsOf(inn, state, state.players[0], CONFIG).tap
    }
    expect(tapAt(OVER - 1)).toBeNull()
    expect(tapAt(OVER)).toEqual({ kind: "goToBed" })
    expect(tapAt(startOf("headlights"), 1)).toEqual({ kind: "goToBed" })
  })
})

describe("serving who has reserved a room", () => {
  const player = (id: string, place = inn.desk): Player => ({ id, place })
  const { behind } = inn.counter!
  const BEHIND = {
    x: behind.x + behind.width / 2,
    y: behind.y + behind.height / 2,
  }
  const E = { ...NO_INPUT, interactPressed: true }
  /** The step before they get to the desk, with these there and the room's key like so. */
  const waiting = (
    players: readonly Player[],
    holder: KeyHolder = "rack",
  ): GameState => {
    const state = step(before("asks", players))
    return { ...state, keys: { ...state.keys, [MASTER_BEDROOM]: holder } }
  }
  const tapOf = (state: GameState, id = "ann") =>
    interactionsOf(
      ...([inn, state] as const),
      ...([state.players.find((each) => each.id === id)!, CONFIG] as const),
    ).tap
  const after = (start: GameState, count: number) => {
    let state = start
    for (let i = 0; i < count; i += 1) state = step(state)
    return state
  }
  const holderOf = ({ keys }: GameState) => keys[MASTER_BEDROOM]
  const HIS = { kind: "guest", id: VISITOR }
  const ANNS = { kind: "player", id: "ann" } as const
  const talk = { kind: "talk", guest: VISITOR }

  it("begins with a tap, from behind the counter or beside them", () => {
    const { place } = visitorAt(inn, waiting([player("ann")]), CONFIG)!
    const beside = { ...place, x: place.x + CONFIG.unitsPerTile }
    for (const from of [BEHIND, beside]) {
      const start = waiting([player("ann", from)])
      // Nobody is spoken to by them first.
      expect(after(start, 5).players[0].talk).toBeUndefined()
      expect(tapOf(start)).toEqual(talk)
      const { players } = step(start, { ann: E })
      expect(players[0].talk).toMatchObject({
        ...{ guest: VISITOR, line: "hasReservation" },
      })
    }
  })

  it("has a cheerful answer, after which they wait for longer", () => {
    const asked = after(
      step(waiting([player("ann", BEHIND)]), { ann: E }),
      lineSteps("hasReservation", CONFIG),
    )
    const { choices } = toldTo(inn, asked, "ann")!
    expect(choices.length).toBeGreaterThan(0)
    for (const choice of [...choices, "rightWithYou" as const]) {
      const told = step(asked, { ann: { ...NO_INPUT, choice } })
      expect(told.visit).toEqual({ told: told.step })
    }
    // They don't take it amiss if nobody answers.
    const gone = { ...asked, players: [player("ann", IN_ROOM_3)] }
    expect(step(gone).players[0].talk).toBeUndefined()
  })

  it("ends with the key, which either of two can give them at once", () => {
    const start = waiting([player("ann", BEHIND), player("bob", BEHIND)], ANNS)
    const given = step(start, { ann: E })
    expect(holderOf(given)).toEqual(HIS)
    expect(given.visit).toEqual({ served: given.step })
    expect(endingAt(given)?.part).toBe("looks")
    // Also while the other still talks to them
    const talks = step(start, { bob: E })
    expect(talks.players[1].talk?.guest).toBe(VISITOR)
    const both = step(talks, { ann: E })
    expect(both.visit).toEqual({ served: both.step })
    expect(both.players[1].talk).toBeUndefined()
  })

  it("can be done with the key from its hook, which it is only then", () => {
    const { x, y, width, height } = booked.guestRooms[MASTER_BEDROOM].keySlot
    const place = { x: x + width / 2, y: y + height + CONFIG.playerHalfSize }
    const start = waiting([player("ann", place)])
    const tapIn = (state: GameState) =>
      interactionsOf(booked, state, state.players[0], CONFIG).tap
    const key = { kind: "takeKey", room: MASTER_BEDROOM }
    expect(tapIn(start)).toEqual(key)
    const early = {
      ...start,
      step: start.playFrom! + startOf("headlights") - 1,
    }
    expect(tapIn(early)).not.toEqual(key)
  })

  it("gives the key of a reserved room to nobody else", () => {
    const [guest] = fridayNight(inn).guests
    const { doing: _, abed: __, ...up } = guest
    void [_, __]
    const other: Guest = {
      ...{ ...up, plan: "wait", room: null, place: inn.desk },
      ...{ answer: "told" },
    }
    const start = {
      ...waiting([player("ann", BEHIND)], ANNS),
      ...{ guests: [other], step: 5000 },
    }
    const next = frozenTick(booked, start, { ann: E })
    expect(holderOf(next)).toEqual(ANNS)
    expect(next.players[0].talk?.guest).toBe(other.id)
  })

  it.each<[string, KeyHolder, Partial<Player>]>([
    ["on its hook, while somebody talks to them", "rack", {}],
    ["with who has dropped out", ANNS, { away: true }],
    ["with who doesn't give it to them", ANNS, {}],
  ])("is done by themselves in the end, with it %s", (_, holder, change) => {
    const input = change.away ? { ...NO_INPUT, away: "briefly" as const } : E
    const start = waiting([{ ...player("ann", BEHIND), ...change }])
    const { keys: unclaimed } = createGame(inn, { seed: 1, players: [] })
    let state: GameState = {
      // With nobody asleep already, who can't be at this time
      ...{ ...start, guests: [] },
      keys: { ...unclaimed, [MASTER_BEDROOM]: holder },
    }
    if (holder === "rack") state = step(state, { ann: input })
    const { unanswered, answered } = CONFIG.ending.waits
    for (let i = 0; i <= unanswered + answered; i += 1) {
      const next: Inputs = change.away ? { ann: input } : {}
      state = step(state, next)
      if (state.visit) break
    }
    expect(state.visit).toEqual({ served: state.step, alone: true })
    expect(holderOf(state)).toEqual(HIS)
    expect(state.players[0].talk).toBeUndefined()
    expect(stateOf(state, inn)).toEqual(state)
  })
})
