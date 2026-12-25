import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { deskOf, eggArea } from "@/src/sim/eggs"
import { sendHen } from "@/src/sim/hen"
import { isYolk } from "@/src/sim/slipping"
import { NO_INPUT } from "@/src/sim/input"
import { stayOf } from "@/src/sim/stays"
import { awakeSince } from "./tired"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Hen } from "@/src/sim/state"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import { isBehindCounter } from "@/src/sim/standing"
import { swapPlayers } from "@/src/save/swap"
import { stepTroubles } from "@/src/sim/troubles"
import { frontDoorOf } from "@/src/sim/visitor"
import { whereItGoes } from "@/src/sim/whereTo"
import { isInStreet, middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { PRESS } from "./states"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const { hen: rules, unitsPerTile: TILE } = CONFIG
const DAY_OF_HEN = CONFIG.troubles.fromDay
const LOBBY = roomAt(world, world.desk)
const FRONT_DOOR = frontDoorOf(world)!
const FAR = world.guestRooms["room-1"].guestDestination

/** An inn with nobody but a player far off, at an hour of a later day. */
const quietAt = (hour: number, place: Place = FAR): GameState => {
  const night = fridayNight(world)
  const [ann] = night.players
  return at(
    {
      ...{ ...night, guests: [], players: [{ ...ann, place }] },
      troubles: { random: 1, day: DAY_OF_HEN },
      keys: Object.fromEntries(
        Object.keys(night.keys).map((room) => [room, "rack"]),
      ),
    },
    DAY_OF_HEN * DAY + hour * HOUR,
  )
}
/** The same with a hen that has just come in. */
const withHen = (hour = 12, place?: Place): GameState =>
  sendHen(world, quietAt(hour, place))
const birdIn = ({ hen }: GameState) => hen?.bird
const placeOfHen = (state: GameState) => birdIn(state)!.place

/** Every state from one on, until something is so. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  most: number,
  go = (state: GameState) => frozenTick(world, state),
): GameState[] => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (states.length > most) throw new Error("It never came to that")
    states.push(go(states.at(-1)!))
  }
  return states
}
/** So many states more. */
const played = (start: GameState, steps: number) => {
  let count = 0
  return until(start, () => count++ >= steps, steps + 1)
}

describe("a hen", () => {
  it("comes on some later days, about as often as it says, and with nothing else", () => {
    const { percent, comes } = CONFIG.troubles.hen
    const days = [1, 2, 3, 4, 5, 6].flatMap((seed) => {
      let state = createGame(world, { seed, players: ["ann"] })
      return Array.from({ length: 60 }, (_, i) => {
        const morning = at(state, (DAY_OF_HEN + i) * DAY + CONFIG.newDay + 1)
        state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
        return state.troubles
      })
    })
    const all = days.filter(({ henAt }) => henAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(percent * 0.6)
    expect(share).toBeLessThan(percent * 1.4)
    for (const { henAt, day, rain, mouseAt } of all) {
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      expect(henAt! - day * DAY).toBeGreaterThanOrEqual(comes.from)
      expect(henAt! - day * DAY).toBeLessThan(comes.to)
    }
  })

  it("comes in by the front door when it is due, which it leaves open", () => {
    const henAt = DAY_OF_HEN * DAY + 12 * HOUR
    const troubles = { random: 1, day: DAY_OF_HEN, henAt }
    const start = at({ ...quietAt(12), troubles }, henAt - 1)
    const states = until(start, ({ hen }) => hen !== undefined, 100)
    const came = states.at(-1)!
    expect(minutesOf(came)).toBeGreaterThanOrEqual(henAt)
    expect(minutesOf(states.at(-2)!)).toBeLessThan(henAt)
    expect(roomAt(world, placeOfHen(came))).toBe(LOBBY)
    expect(came.doors[FRONT_DOOR.id]).toBe(true)
    expect(stateOf(came, world)).toBe(came)
    for (const wrong of [
      { henAt: henAt + DAY },
      { mouseAt: henAt },
      { rain: { from: henAt - 60, until: henAt + 60 } },
    ])
      expect(
        stateOf({ ...start, troubles: { ...troubles, ...wrong } }, world),
      ).toBeNull()
  })

  it("comes a moment after play begins, in a game that is asked for with one", () => {
    const options = { seed: 1, players: ["ann"] }
    const game = createGame(world, { ...options, trouble: "hen" })
    expect(stateOf(game, world)).toBe(game)
    const soon = stepsIn(CONFIG.troubles.askedFor + 1, CONFIG)
    expect(played(game, soon).at(-1)!.hen).toBeDefined()
    const usual = createGame(world, options)
    expect(played(usual, soon).at(-1)!.hen).toBeUndefined()
  })

  it("walks about, and stays out of the street by itself", () => {
    const states = played(withHen(), 1200)
    const places = new Set(
      states.map((state) => JSON.stringify(placeOfHen(state))),
    )
    expect(places.size).toBeGreaterThan(50)
    for (const state of states)
      expect(isInStreet(world, placeOfHen(state))).toBe(false)
  })

  it("is driven out of the front door by who walks up to it, for good", () => {
    /** The player goes to its far side from the door, and then at it. */
    const drive = (state: GameState) => {
      const bird = birdIn(state)
      if (!bird) return frozenTick(world, state)
      const { x, y } = bird.place
      const place = { x: x - TILE / 4, y: y + TILE }
      const [ann] = state.players
      return frozenTick(world, { ...state, players: [{ ...ann, place }] })
    }
    const start = withHen()
    const states = until(start, ({ hen }) => !hen?.bird, 2000, drive)
    expect(
      states.some(
        (state) => birdIn(state) && isInStreet(world, placeOfHen(state)),
      ),
    ).toBe(true)
    expect(minutesOf(states.at(-1)!) % DAY).toBeLessThan(rules.leavesAt)
    expect(played(states.at(-1)!, 200).some(birdIn)).toBe(false)
  })

  it("goes home by itself in the evening, also through shut doors", () => {
    const start = withHen(rules.leavesAt / HOUR - 0.2)
    const shut = { ...start, doors: { ...start.doors, [FRONT_DOOR.id]: false } }
    const states = until(shut, ({ hen }) => !hen, 2500)
    expect(minutesOf(states.at(-1)!) % DAY).toBeGreaterThan(rules.leavesAt)
  })

  it("is gone once everybody is in bed", () => {
    const state = withHen(21)
    const players = state.players.map((player) => ({
      ...player,
      inBed: DAY_OF_HEN,
    }))
    expect(frozenTick(world, { ...state, players }).hen).toBeUndefined()
  })

  it("is saved with where it is, and refused if it can't be", () => {
    const state = played(withHen(), 30).at(-1)!
    const read = readSave(writeSave(state))
    expect(read).toMatchObject({ ok: true, state: { hen: state.hen } })
    const wrongs: Partial<Hen>[] = [
      { bird: { ...birdIn(state)!, place: { x: -5, y: 0 } } },
      { laid: -1 },
      { eggs: [1, 1].map(() => ({ id: "egg-0", place: world.desk })) },
    ]
    for (const wrong of wrongs)
      expect(
        stateOf({ ...state, hen: { ...state.hen!, ...wrong } }, world),
      ).toBeNull()
  })
})

describe("her eggs", () => {
  const eggsIn = ({ hen }: GameState) => hen?.eggs ?? []
  const withEgg = (place: Place, player: Place = place): GameState => ({
    ...quietAt(12, player),
    hen: { laid: 1, eggs: [{ id: "egg-0", place }] },
  })
  const press = (state: GameState) => frozenTick(world, state, { ann: PRESS })
  const inFront = { x: world.desk.x, y: world.desk.y + TILE / 4 }

  it("are laid one by one, where players can get at them, and only so many", () => {
    const state = withHen(12)
    const states = played(state, stepsIn(3 * HOUR, CONFIG))
    const counts = states.map((each) => eggsIn(each).length)
    expect(counts.every((count, i) => count - (counts[i - 1] ?? 0) <= 1)).toBe(
      true,
    )
    expect(counts.at(-1)!).toBeGreaterThan(1)
    expect(Math.max(...counts)).toBeLessThanOrEqual(rules.mostEggs)
    for (const { place } of eggsIn(states.at(-1)!)) {
      const room = roomAt(world, place)
      expect(Object.keys(world.guestRooms)).not.toContain(room)
      expect(isInStreet(world, place)).toBe(false)
      expect(isBehindCounter(world, place)).toBe(false)
    }
    expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1)!)
  })

  it("are picked up with a press, also with something in hand", () => {
    const start = withEgg(inFront)
    const [ann] = start.players
    expect(interactionsOf(world, start, ann, CONFIG).tap).toEqual({
      kind: "takeEgg",
      id: "egg-0",
    })
    const next = press(start)
    expect(next.hen).toBeUndefined()
    expect(next.players[0].eggs).toBe(1)
    const cups = { "cup-1": { kind: "carried", by: "ann" } } as const
    const busy = press({ ...start, cups })
    expect(busy.players[0].eggs).toBe(1)
    expect(busy.cups).toEqual(cups)
  })

  it("go to the first of two who reach for one", () => {
    const start = withEgg(inFront)
    const bob = { ...start.players[0], id: "bob" }
    const both = { ...start, players: [...start.players, bob] }
    const next = frozenTick(world, both, { ann: PRESS, bob: PRESS })
    expect(next.players.map(({ eggs }) => eggs)).toEqual([1, undefined])
  })

  it("are worth a little at the desk, from either side of it", () => {
    const behind = middleOf(world.counter!.behind)
    for (const place of [inFront, { ...behind, x: world.desk.x }]) {
      const quiet = quietAt(12, place)
      const start = {
        ...quiet,
        players: quiet.players.map((player) => ({ ...player, eggs: 3 })),
      }
      const next = press(start)
      expect(next.players[0].eggs).toBeUndefined()
      expect(moneyOf(next) - moneyOf(start)).toBe(3 * rules.worth)
      expect(stateOf(next, world)).toBe(next)
      expect(readSave(writeSave(next))).toMatchObject({
        state: { eggMoney: next.eggMoney },
      })
      expect(press(next).eggMoney).toBe(next.eggMoney)
    }
    expect(deskOf(world)).not.toBeNull()
  })

  it("have the desk marked for who has empty hands, or the door towards it", () => {
    const whereTo = (place: Place, eggs?: number) => {
      const quiet = quietAt(12, place)
      const [ann] = quiet.players
      return whereItGoes(world, quiet, { ...ann, eggs }, CONFIG)
    }
    expect(whereTo(inFront, 1)).toEqual({
      goals: [{ kind: "desk", id: LOBBY }],
      door: null,
    })
    expect(whereTo(FAR, 1).door).not.toBeNull()
    expect(whereTo(inFront)).toEqual({ goals: [], door: null })
  })

  it("stay with who has them as two players swap", () => {
    const start = quietAt(12)
    const [ann] = start.players
    const players = [
      { ...ann, eggs: 2 },
      { ...ann, id: "bob" },
    ]
    const swapped = swapPlayers({ ...start, players })
    expect(swapped.players.map(({ eggs }) => eggs)).toEqual([undefined, 2])
  })

  it("lie where they are until everybody is in bed", () => {
    const start = withEgg(inFront, FAR)
    expect(eggsIn(played(start, 50).at(-1)!)).toHaveLength(1)
    const players = start.players.map((player) => ({
      ...player,
      inBed: DAY_OF_HEN,
    }))
    expect(frozenTick(world, { ...start, players }).hen).toBeUndefined()
    expect(eggArea(eggsIn(start)[0], CONFIG).width).toBeGreaterThan(0)
  })
})

describe("who steps on an egg", () => {
  const { hallwayEntrance: SPOT } = world.guestRooms["room-1"]
  const { slipTiles, downSteps } = rules
  /** Somebody who comes home along the hallway, a bit before the egg. */
  const comesBy = (state: GameState): GameState => {
    const night = fridayNight(world)
    const {
      doing: _,
      busyUntil: __,
      ...guest
    } = night.guests.find(({ room }) => room === "room-1")!
    void [_, __]
    const place = { x: SPOT.x + 4 * TILE, y: SPOT.y }
    return {
      ...state,
      keys: { ...state.keys, "room-1": { kind: "guest", id: guest.id } },
      guests: [
        {
          ...guest,
          ...awakeSince(minutesOf(state)),
          ...{ plan: "comeBack", place, checksOut: 9 },
        },
      ],
    }
  }
  const eggAt = (place: Place, player: Place): GameState => ({
    ...quietAt(12, player),
    hen: { laid: 1, eggs: [{ id: "egg-0", place }] },
  })
  const RUN = { ...NO_INPUT, moveX: 1, runs: true } as const

  it("breaks it and slips, if it is a guest, who minds it once", () => {
    const start = comesBy(eggAt({ x: SPOT.x + 2 * TILE, y: SPOT.y }, FAR))
    const before = stayOf(start.guests[0])!
    const states = until(start, ({ hen }) => !hen, 200)
    const slips = states.at(-1)!
    const [guest] = slips.guests
    expect(guest).toMatchObject({
      slipped: slips.step,
      says: { line: "slippedOnEgg", since: slips.step },
    })
    expect(stayOf(guest)!.reasons).toContain("slipped")
    expect(stayOf(guest)!.stars - before.stars).toBe(CONFIG.stars.slipped)
    expect(slips.mud).toHaveLength(1)
    expect(isYolk(slips.mud[0])).toBe(true)
    expect(stateOf(slips, world)).toBe(slips)
    const read = readSave(writeSave(slips))
    expect(read).toMatchObject({ ok: true, state: { mud: slips.mud } })
    // They sit there for a moment, and then go on.
    const after = played(slips, downSteps + 5)
    expect(after[downSteps - 2].guests[0].place).toEqual(guest.place)
    expect(after.at(-1)!.guests[0].place).not.toEqual(guest.place)
  })

  it("does so if it is a player who runs, and loses what they carry", () => {
    const from = { x: SPOT.x - 2 * TILE, y: SPOT.y }
    const quiet = eggAt(SPOT, from)
    const [ann] = quiet.players
    const start: GameState = {
      ...quiet,
      players: [{ ...ann, eggs: 2 }],
      cups: { "cup-1": { kind: "carried", by: "ann" } },
    }
    const run = (state: GameState) => frozenTick(world, state, { ann: RUN })
    const slips = until(start, ({ hen }) => !hen, 60, run).at(-1)!
    const [player] = slips.players
    expect(player.bitten).toMatchObject({ by: "egg", moveX: 0, moveY: 0 })
    expect(player.said?.choice).toBe("anEgg")
    expect(player.eggs).toBeUndefined()
    expect(slips.cups["cup-1"].kind).toBe("floor")
    expect(slips.mud).toHaveLength(1)
    expect(stateOf(slips, world)).toBe(slips)
    const down = until(slips, ({ players }) => !players[0].bitten, 60, run)
    expect(down.at(-1)!.players[0].place).toEqual(player.place)
    // Nor do they think that a goose is after them.
    expect(down.at(-1)!.players[0].said?.choice).toBe("anEgg")
    expect(run(down.at(-1)!).players[0].place).not.toEqual(player.place)
  })

  it("does nothing to it if it is a player who walks", () => {
    const start = eggAt(SPOT, { x: SPOT.x - TILE, y: SPOT.y })
    const walk = (state: GameState) =>
      frozenTick(world, state, { ann: { ...NO_INPUT, moveX: 1 } })
    let count = 0
    const states = until(start, () => count++ > 40, 60, walk)
    const { place } = states.at(-1)!.players[0]
    expect(place.x).toBeGreaterThan(SPOT.x + slipTiles * TILE)
    expect(states.at(-1)!.hen).toEqual(start.hen)
  })
})
