import { describe, expect, it } from "vitest"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import {
  endingAt,
  endingOverAt,
  endingStartOf,
  type EndingPart,
} from "@/src/sim/ending"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { askedOf, pageOf } from "@/src/sim/report"
import { createGame, type GameState, type Player } from "@/src/sim/state"
import { frontDoorOf, saidByVisitor, visitorAt } from "@/src/sim/visitor"
import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { isSaidBy } from "@/src/sim/talking"
import { roomAt } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, fridayNight } from "./saturday"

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
  return { ...start, step: start.playFrom! + endingStartOf(part) - 1 }
}
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(inn, state, inputs)
/** Every state from one until the ending is over. */
const toTheEnd = (start: GameState, inputs: Inputs = {}) => {
  const states = [start]
  while (playStepAt(states.at(-1)!) < endingOverAt())
    states.push(step(states.at(-1)!, inputs))
  return states
}
const roomsOf = ({ players }: GameState) =>
  players.map(({ place }) => roomAt(inn, place))

const ANN: Player = { id: "ann", place: IN_ROOM_3 }
const BOB: Player = { id: "bob", place: inn.desk }

describe("the ending of the first day, in the inn", () => {
  it("is what everybody comes to the lobby for, whatever they do", () => {
    const guest = fridayNight(inn).guests[0].id
    const line = "needsRoom" as const
    const busy: Player = { ...ANN, workIn: 0, talk: { guest, line, since: 0 } }
    const away: Player = { id: "cat", place: BY_BED, away: true }
    const start = before("headlights", [busy, BOB, away])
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

  it("comes in to the desk, clear of the guests' first spot, and goes again", () => {
    expect(placeIn("headlights")).toBeNull()
    expect(placeIn("comesIn")?.isAtDoor).toBe(true)
    const { place, isAtDoor } = placeIn("asks")!
    expect(isAtDoor).toBe(false)
    expect(place.y).toBe(inn.desk.y)
    expect(place.x - inn.desk.x).toBeGreaterThan(CONFIG.guestSize)
    expect(placeIn("getsKids")?.place).toEqual(place)
    expect(placeIn("quiet")).toBeNull()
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
        ({ says }, i, all) => says && says.line !== all[i - 1]?.says?.line,
      )
      .map(({ state, says }) => {
        // Each from the step it is first seen
        expect(says!.since).toBe(state.step)
        return says!.line
      })
  const ready = before("headlights", [BOB])
  const bed = Object.keys(inn.guestRooms).indexOf(MASTER_BEDROOM) + 1
  const unmade: GameState = {
    ...ready,
    fixtures: { ...ready.fixtures, [`bed-${bed}`]: { done: false, work: 0 } },
  }

  it("is whether their room is ready, and that they get the kids", () => {
    expect(linesIn(ready)).toEqual(["roomReady", "getsTheKids"])
  })

  it("is also that they won't mind, if it isn't made up", () => {
    expect(linesIn(unmade)).toEqual(["roomReady", "wontMind", "getsTheKids"])
  })

  it("is said to its end before the next, and before they go", () => {
    const states = toTheEnd(unmade)
    states.forEach((state, i) => {
      const says = saidByVisitor(inn, state, CONFIG)
      const next = states[i + 1] && saidByVisitor(inn, states[i + 1], CONFIG)
      if (says && next?.line !== says.line)
        expect(isSaidBy(says, state.step + 1, CONFIG)).toBe(true)
    })
  })
})

describe("going to bed on the first day", () => {
  it("has to wait for the ending, and can be done once it is over", () => {
    const tapAt = (played: number, day = 0) => {
      const start = before("headlights", [{ id: "ann", place: BY_BED }])
      const step = start.playFrom! + played + day * CONFIG.stepsPerDay
      const state = { ...start, step }
      return interactionsOf(inn, state, state.players[0], CONFIG).tap
    }
    expect(tapAt(endingOverAt() - 1)).toBeNull()
    expect(tapAt(endingOverAt())).toEqual({ kind: "goToBed" })
    expect(tapAt(endingStartOf("headlights"), 1)).toEqual({ kind: "goToBed" })
  })
})
