import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import type { PlayerInput } from "@/src/sim/input"
import { doorOf } from "@/src/sim/doors"
import { bedOf } from "@/src/sim/beds"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { frozenTick } from "../frozen"
import { HOUR } from "../saturday"
import { emptyInn } from "../sallysDay"
import { LEVELS } from "./levels"
import { Worker, type Aim } from "./worker"

const [ROOM] = Object.keys(inn.guestRooms)
const ROOM_DOOR = doorOf(inn, ROOM)!.id
const BED = bedOf(inn, ROOM)!

/** Noon in an inn with nobody else in it, but Sally is not to come. */
const noon = (): GameState => {
  const state = emptyInn(1, 12 * HOUR)
  return { ...state, maid: { ...state.maid, day: 1000 } }
}

/** A player who does one thing after another, and every state until they are done. */
const play = (
  start: GameState,
  does: (worker: Worker) => Generator<PlayerInput, unknown>,
  most = 60 * CONFIG.stepsPerSecond,
) => {
  const seen = { state: start }
  const worker = new Worker(seen, "ann", inn, LEVELS.attentive, () => 0.5)
  const states = [start]
  for (const input of does(worker)) {
    seen.state = frozenTick(inn, seen.state, { ann: input })
    states.push(seen.state)
    if (states.length > most) throw new Error("They are never done")
  }
  return { states, end: seen.state, me: seen.state.players[0] }
}

const key: Aim = {
  name: "a key",
  find: () => ({
    room: inn.guestRooms[ROOM].keySlot.room,
    at: inn.guestRooms[ROOM].keySlot,
  }),
  tap: (tap) => tap.kind === "takeKey" && tap.room === ROOM,
}
const bed: Aim = {
  name: "a bed",
  find: ({ fixtures }) =>
    fixtures[BED.id].done ? null : { room: ROOM, at: BED },
  hold: ({ id }) => id === BED.id,
}
const linens = inn.rooms["supply-closet"].furniture.find(
  ({ kind }) => kind === "linens",
)!
const shelf: Aim = {
  name: "a shelf",
  find: () => ({ room: "supply-closet", at: linens }),
  tap: ({ kind }) => kind === "takeLinen",
}
const unmade = () => {
  const state = noon()
  const fixtures = { ...state.fixtures, [BED.id]: { done: false, work: 0 } }
  return { ...state, fixtures }
}

/** The same, and its guest is out for the day. */
const lived = (): GameState => {
  const [sleeper] = createGame(inn, {
    seed: 1,
    players: ["ann"],
  }).guests.filter(({ wasHere }) => wasHere)
  const { doing: _, abed: __, ...guest } = sleeper
  void [_, __]
  const gone = { ...guest, room: ROOM, plan: "out", checksOut: 9 } as const
  return { ...unmade(), guests: [{ ...gone, place: inn.wayOut! }] }
}

describe("a worker", () => {
  it("walks to something in another room, and taps it", () => {
    const { end } = play(noon(), (worker) => worker.use(key))
    expect(end.keys[ROOM]).toEqual({ kind: "player", id: "ann" })
  })

  it("holds E on a job until it is done", () => {
    const { end, me } = play(unmade(), (worker) => worker.use(bed))
    expect(end.fixtures[BED.id].done).toBe(true)
    expect(roomAt(inn, me.place)).toBe(ROOM)
  })

  it("is no faster than a person on foot, who has to press E, too", () => {
    const { states } = play(unmade(), (worker) => worker.use(bed))
    const far = states.slice(1).map(({ players: [{ place }] }, i) => {
      const was = states[i].players[0].place
      return Math.hypot(place.x - was.x, place.y - was.y)
    })
    expect(Math.max(...far)).toBeLessThanOrEqual(CONFIG.running.speed + 1)
  })

  it("shuts the door of a guest as they come out of it", () => {
    const { states, end } = play(lived(), function* (worker) {
      yield* worker.use(bed)
      yield* worker.use(shelf)
    })
    expect(states.some(({ doors }) => doors[ROOM_DOOR])).toBe(true)
    expect(end.doors[ROOM_DOOR]).toBe(false)
  })

  it("lets it be if there is nothing to do any more", () => {
    let result: unknown
    const { states } = play(noon(), function* (worker) {
      result = yield* worker.use(bed)
    })
    expect(result).toBe("over")
    expect(states).toHaveLength(1)
  })

  it("stops on the way once something calls them", () => {
    let result: unknown
    const { end } = play(unmade(), function* (worker) {
      const { step } = unmade()
      const isCalled = (state: GameState) =>
        state.step > step + CONFIG.stepsPerSecond
      result = yield* worker.use(bed, isCalled)
    })
    expect(result).toBe("called")
    expect(end.fixtures[BED.id].done).toBe(false)
  })

  it("knows of a guest's door that it has opened, and shuts it later", () => {
    const { end } = play(lived(), function* (worker) {
      const isOpen = ({ doors }: GameState) => doors[ROOM_DOOR]
      expect(yield* worker.use(bed, isOpen)).toBe("called")
      expect(worker.leftOpen()).toEqual([ROOM_DOOR])
      yield* worker.shutLeftOpen()
      expect(worker.leftOpen()).toEqual([])
    })
    expect(end.doors[ROOM_DOOR]).toBe(false)
  })

  it("gives up on what nobody gets to, such as behind boards", () => {
    let result: unknown
    const shut = { ...unmade(), closedRooms: [ROOM] }
    play({ ...shut, stormHit: { [ROOM]: 0 } }, function* (worker) {
      result = yield* worker.use(bed)
    })
    expect(result).toBe("stuck")
  })
})
