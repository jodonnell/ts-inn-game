import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { bringSnow, isSlush, stepSnow } from "@/src/sim/snowballs"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { isBehindCounter } from "@/src/sim/standing"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { distance, isInStreet, middleOf, roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR } from "./saturday"
import { TAP } from "./states"
import { towelsOf } from "./towelsOf"

const { snow } = CONFIG
const LOBBY = roomAt(world, world.desk)
const FRONT = frontDoorOf(world)!.id
const NOON = 2 * DAY + 12 * HOUR
/** Longer than it can last, with the way home. */
const LONGEST = stepsIn(snow.lasts, CONFIG) + 30 * CONFIG.stepsPerSecond

const QUIET = { random: 1, day: 2, due: [], seen: [] }
/** An inn without guests, at noon, with these players at the desk. */
const calm = (players: readonly string[] = ["ann"]): GameState => {
  const night = at(fridayNight(world, { players }), NOON)
  return {
    ...{ ...night, guests: [], troubles: QUIET },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    players: night.players.map(({ id }) => ({ id, place: world.desk })),
    maid: { random: 1, day: 2 },
  }
}
const fight = (players?: readonly string[]) =>
  bringSnow(world, calm(players), CONFIG)

/** Every state until something is so, and at most for so many steps. */
const playUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
  most = LONGEST,
) => {
  const states = [start]
  for (let state = start; !isSo(state); states.push(state)) {
    if (states.length > most) throw new Error("It never came to that")
    state = tick(world, state, inputs(state))
  }
  return states
}
const isOver = ({ snowFight }: GameState) => snowFight === undefined
const fightersIn = ({ snowFight }: GameState) => snowFight?.fighters ?? []
const areAllIn = (state: GameState) =>
  fightersIn(state).every(({ place }) => roomAt(world, place) === LOBBY)
const inLobby = playUntil(fight(), areAllIn).at(-1)!
const shut = (state: GameState): GameState => ({
  ...state,
  doors: { ...state.doors, [FRONT]: false },
})
const withAnnAt = (
  state: GameState,
  place = state.players[0].place,
): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === "ann" ? { ...each, place } : each,
  ),
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

describe("a snowball fight", () => {
  it("comes in by the front door, which it throws open, once at a time", () => {
    const start = fight()
    expect(start.doors[FRONT]).toBe(true)
    expect(fightersIn(start)).toHaveLength(snow.fighters)
    for (const { place } of fightersIn(start))
      expect(isInStreet(world, place)).toBe(true)
    expect(areAllIn(inLobby)).toBe(true)
    expect(bringSnow(world, inLobby, CONFIG)).toBe(inLobby)
  })

  it("ends by itself, with everybody gone and slush left to be mopped", () => {
    const states = playUntil(fight(), isOver)
    const end = states.at(-1)!
    const slush = end.mud.filter(isSlush)
    expect(slush.length).toBeGreaterThan(0)
    expect(slush.length).toBeLessThanOrEqual(snow.mostSlush)
    for (const { x, y } of slush) expect(roomAt(world, { x, y })).toBe(LOBBY)
    states.forEach((state, i) => {
      if (i % 50 === 0) expect(stateOf(state, world)).toBe(state)
    })
  })

  it("is the same in the same game, and is kept by a save", () => {
    const thrown = playUntil(
      inLobby,
      (state) => (state.snowFight?.balls.length ?? 0) > 0,
    ).at(-1)!
    const read = readSave(writeSave(thrown), { world })
    expect(read).toMatchObject({ ok: true, state: thrown })
    expect(tick(world, thrown, {})).toEqual(tick(world, thrown, {}))
  })

  it("is a row in a save for each neighbor and ball, as a code has little room", () => {
    const states = playUntil(
      fight(),
      ({ snowFight }) =>
        snowFight!.balls.length > 0 &&
        snowFight!.fighters.some(({ way }) => way),
    )
    const state = states.at(-1)!
    const { state: saved } = JSON.parse(writeSave(state)) as {
      state: { snowFight: { fighters: unknown[]; balls: unknown[] } }
    }
    for (const each of [...saved.snowFight.fighters, ...saved.snowFight.balls])
      expect(Array.isArray(each)).toBe(true)
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  })

  it("is refused by a save where it can't be so", () => {
    const { snowFight } = inLobby
    const [one, ...others] = snowFight!.fighters
    for (const wrong of [
      { ...snowFight!, since: inLobby.step + 1 },
      { ...snowFight!, fighters: [one, one] },
      { ...snowFight!, fighters: [{ ...one, hits: -1 }, ...others] },
    ])
      expect(stateOf({ ...inLobby, snowFight: wrong }, world)).toBeNull()
  })

  it("knocks things out of the hands of whom a ball hits, for a moment", () => {
    const { place } = inLobby.players[0]
    const holding: GameState = {
      ...inLobby,
      towels: towelsOf("ann"),
    }
    const ball = {
      ...{ by: "neighbor-1", from: insideFrontDoor(world)!, to: place },
      ...{ since: holding.step, lands: holding.step + 1 },
    }
    const thrown = {
      ...holding,
      snowFight: { ...holding.snowFight!, balls: [ball] },
    }
    const hit = tick(world, thrown, {})
    expect(hit.towels["towel-1"].kind).toBe("floor")
    // Nothing keeps them from picking it up at once.
    expect(tapOf(hit)).toMatchObject({ kind: "pickUp" })
    // And a luggage cart stays behind
    const cart = { kind: "carried", by: "ann", ahead: { x: 0, y: 0 } } as const
    const pushing = { ...thrown, towels: {}, cart }
    expect(tick(world, pushing, {}).cart?.kind).toBe("floor")
    // Who has stepped aside keeps it.
    const aside = withAnnAt(thrown, insideFrontDoor(world)!)
    expect(tick(world, aside, {}).towels["towel-1"].kind).toBe("carried")
  })

  it("costs a guest who is hit a star, once a stay, and they say what helps", () => {
    const [someone] = fridayNight(world).guests
    const { place } = inLobby.players[0]
    const guest: Guest = {
      ...{ ...someone, plan: "sit", doing: "sitting", place },
      ...{ abed: undefined, room: null },
    }
    const ball = {
      ...{ by: "neighbor-1", from: insideFrontDoor(world)!, to: place },
      ...{ since: inLobby.step - 1, lands: inLobby.step },
    }
    const hitBy = (hit: Guest) =>
      stepSnow(
        world,
        {
          ...{ ...inLobby, players: [], guests: [hit] },
          snowFight: { ...inLobby.snowFight!, balls: [ball] },
        },
        CONFIG,
      ).guests[0]
    const once = hitBy(guest)
    expect(once.snowed).toBe(true)
    expect(once.says?.line).toBe("snowballHitMe")
    expect(happinessOf(once, CONFIG) - happinessOf(guest, CONFIG)).toBe(
      CONFIG.stars.snowed,
    )
    expect(hitBy({ ...once, says: undefined }).says).toBeUndefined()
  })

  it("is driven out by players who throw back, faster by two", () => {
    const throwing = (state: GameState): Inputs =>
      Object.fromEntries(state.players.map(({ id }) => [id, TAP]))
    const inside = insideFrontDoor(world)!
    const lengths = [["ann"], ["ann", "bob"]].map((players) => {
      const start = fight(players)
      const place = { x: (inside.x + world.desk.x) / 2, y: inside.y }
      const ready = playUntil(
        {
          ...start,
          players: start.players.map((each) => ({ ...each, place })),
        },
        areAllIn,
      ).at(-1)!
      return playUntil(ready, isOver, throwing).length
    })
    expect(lengths[0]).toBeLessThan(stepsIn(snow.lasts, CONFIG) / 2)
    expect(lengths[1]).toBeLessThan(lengths[0])
  })

  it("can be thrown back at from behind the counter, with empty hands", () => {
    const place = middleOf(world.counter!.behind)
    const behind = withAnnAt(inLobby, place)
    expect(isBehindCounter(world, place)).toBe(true)
    expect(tapOf(behind)).toMatchObject({ kind: "throwSnow" })
    const laden = { ...behind, towels: towelsOf("ann") }
    expect(tapOf(laden)?.kind).not.toBe("throwSnow")
  })

  it("goes home once hushed, one by one, but only with the front door shut", () => {
    // Clear of the front door, for it to be shut
    const door = frontDoorOf(world)!
    const isClear = (state: GameState) =>
      fightersIn(state).every(
        ({ place }) => distance(place, door) > 3 * CONFIG.unitsPerTile,
      )
    const further = playUntil(inLobby, isClear).at(-1)!
    const [{ place }] = fightersIn(further)
    const beside = withAnnAt(further, place)
    expect(tapOf(beside)?.kind).not.toBe("hushFight")
    const quiet = shut(beside)
    expect(tapOf(quiet)).toMatchObject({ kind: "hushFight" })
    const hushed = tick(world, quiet, { ann: TAP })
    const leaving = fightersIn(hushed).filter(({ goesHome }) => goesHome)
    expect(leaving).toHaveLength(1)
    expect(hushed.players[0].said?.choice).toBe("takeItOutside")
    const out = playUntil(
      hushed,
      (state) => fightersIn(state).length < snow.fighters,
    )
    // Who goes shuts the door behind them.
    const later = playUntil(out.at(-1)!, ({ doors }) => !doors[FRONT])
    expect(fightersIn(later.at(-1)!).length).toBeGreaterThan(0)
  })

  it("runs out of snow with the front door shut", () => {
    const states = playUntil(shut(inLobby), isOver)
    const thrown = new Set(
      states.flatMap(({ snowFight }) =>
        (snowFight?.balls ?? []).map(({ by, since }) => `${by} ${since}`),
      ),
    )
    expect(thrown.size).toBeLessThanOrEqual(snow.fighters * snow.pockets)
    expect(thrown.size).toBeGreaterThan(0)
  })

  it("is over at once if the door is shut on it", () => {
    const out = shut(fight())
    const states = playUntil(out, isOver, undefined, LONGEST / 3)
    expect(states.every((state) => !state.doors[FRONT])).toBe(true)
  })

  it("goes on and ends if the players are away", () => {
    const away = {
      ...inLobby,
      players: inLobby.players.map((each) => ({
        ...each,
        away: true as const,
      })),
    }
    playUntil(away, isOver)
  })
})
