import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { frontDoorOf } from "@/src/sim/visitor"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { moneyOf } from "@/src/sim/money"
import { matsIn, nappersAt, sayingAtNap } from "@/src/sim/naps"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Nap } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { distance, roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR } from "./saturday"

const { naps: rules, unitsPerTile } = CONFIG
const LOBBY = roomAt(world, world.desk)
const FRONT = frontDoorOf(world)!
const day = 3
const napAt = day * DAY + rules.comes.from
const SETTLED = stepsIn(rules.settles, CONFIG)
const HOUR_OF_NAP = stepsIn(rules.lasts, CONFIG)

/** An inn with a player behind the desk, and nobody else, a minute before they come. */
const before = (): GameState => {
  const night = at(fridayNight(world), napAt - 1)
  const keys = Object.fromEntries(
    Object.keys(night.keys).map((room) => [room, "rack" as const]),
  )
  const players = night.players.map((player) => ({
    ...player,
    place: world.desk,
  }))
  const troubles = { random: 1, day, napAt }
  return { ...night, guests: [], keys, players, troubles }
}
const run = (
  start: GameState,
  steps: number,
  inputs: (state: GameState) => Inputs = () => ({}),
) => {
  const states = [start]
  for (let i = 0; i < steps; i += 1)
    states.push(tick(world, states.at(-1)!, inputs(states.at(-1)!)))
  return states
}
/** Once all are asleep, but for these. */
const asleep = (awake: Nap["awake"] = []): GameState => {
  const start = before()
  const step = start.step + 1000
  const since = step - SETTLED - 20
  return {
    ...{ ...start, step, nap: { since, random: 1, awake } },
    troubles: { random: 1, day },
  }
}
const awakeIn = ({ nap }: GameState) => nap?.awake ?? []

describe("those who nap in the lobby", () => {
  it("come on some days on which nothing else goes wrong", () => {
    const drawn = [1, 2, 3, 4].flatMap((seed) => {
      const state = createGame(world, { seed, players: ["ann"] })
      return Array.from({ length: 60 }, (_, i) => {
        const morning = at(
          state,
          (i + CONFIG.troubles.fromDay) * DAY + 8 * HOUR,
        )
        const troubles = { ...state.troubles, random: seed * 1000 + i }
        const all = stepTroubles(world, { ...morning, troubles }, CONFIG)
        return all.troubles
      })
    })
    const naps = drawn.filter(({ napAt }) => napAt !== undefined)
    expect(naps.length).toBeGreaterThan(0.05 * drawn.length)
    expect(naps.length).toBeLessThan(0.3 * drawn.length)
    for (const { napAt, day, rain, mouseAt } of naps) {
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      expect(napAt! - day * DAY).toBeGreaterThanOrEqual(rules.comes.from)
      expect(napAt! - day * DAY).toBeLessThan(rules.comes.to)
    }
  })

  it("have a mat each on the free floor of the lobby, off the ways", () => {
    const mats = matsIn(world, CONFIG)
    expect(mats).toHaveLength(rules.count)
    mats.forEach((mat, i) => {
      expect(roomAt(world, mat)).toBe(LOBBY)
      expect(distance(mat, world.desk)).toBeGreaterThan(unitsPerTile)
      for (const other of mats.slice(i + 1))
        expect(distance(mat, other)).toBeGreaterThan(0.8 * unitsPerTile)
    })
  })

  it("leave room to stand at the coffee machine", () => {
    const { coffee } = world
    const near = (rules.treadsWithin + 0.1) * unitsPerTile
    for (const mat of matsIn(world, CONFIG))
      expect(distance(mat, coffee!.beside)).toBeGreaterThan(near)
  })

  it("walk in by the front door, sleep, pay for it and walk out again", () => {
    const start = before()
    const states = run(
      start,
      stepsIn(1, CONFIG) + 2 * SETTLED + HOUR_OF_NAP + 100,
    )
    const came = states.findIndex(({ nap }) => nap)
    expect(came).toBeGreaterThan(0)
    const [first] = nappersAt(world, states[came + 10], CONFIG)
    expect(distance(first.place, FRONT)).toBeLessThan(4 * unitsPerTile)
    expect(states[came + 10].doors[FRONT.id]).toBe(true)
    const middle = states[came + SETTLED + 10]
    const all = nappersAt(world, middle, CONFIG)
    expect(all).toHaveLength(rules.count)
    expect(all.every(({ isLying }) => isLying)).toBe(true)
    expect(middle.doors[FRONT.id]).toBe(false)
    const last = states.at(-1)!
    expect(last.nap).toBeUndefined()
    expect(last.doors[FRONT.id]).toBe(false)
    expect(moneyOf(last) - moneyOf(start)).toBe(rules.count * rules.pays)
    for (const state of states.filter((_, i) => i % 50 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("wake from a player who runs, uses a door or treads on one, and say so", () => {
    const runs = run(asleep(), 60, () => ({
      ann: { ...NO_INPUT, moveX: 1, runs: true },
    }))
    const [ran] = awakeIn(runs.at(-1)!)
    expect(ran.by).toBe("run")
    const calm = run(asleep(), 60, () => ({ ann: { ...NO_INPUT, moveX: 1 } }))
    // Who walks there may tread on some, but isn't heard.
    expect(awakeIn(calm.at(-1)!).filter(({ by }) => by !== "tread")).toEqual([])

    const start = asleep()
    const inside = {
      ...start,
      players: start.players.map((player) => ({
        ...player,
        place: {
          x: FRONT.x + FRONT.width / 2,
          y: FRONT.y + 1.6 * unitsPerTile,
        },
      })),
    }
    const press = { ...NO_INPUT, moveY: -1 as const, interactPressed: true }
    const opened = tick(world, inside, { ann: press })
    expect(opened.doors[FRONT.id]).toBe(true)
    expect(awakeIn(opened)[0].by).toBe("door")
    expect(sayingAtNap(world, opened, CONFIG).map(({ line }) => line)).toEqual([
      "napDoor",
    ])

    const [mat] = matsIn(world, CONFIG)
    const players = start.players.map((each) => ({ ...each, place: mat }))
    expect(awakeIn(tick(world, { ...start, players }, {}))).toEqual([
      { who: 0, since: start.step + 1, by: "tread" },
    ])
  })

  it("wake again and again from a phone that nobody answers", () => {
    const start = asleep()
    const night = fridayNight(world)
    const [guest] = night.guests
    const caller = { ...guest, doing: "reading" as const, checksOut: day + 2 }
    const { abed: _, ...up } = caller
    void _
    const rings = { by: guest.id, since: start.step }
    const at = Math.floor(napAt)
    const calls = [{ at, by: guest.id, what: "towel" as const }]
    const phone = { ...start.phone, day, calls, rings }
    const { step } = start
    const states = run(
      { ...start, guests: [up], keys: night.keys, phone },
      3 * rules.ringsEvery,
    )
    const woken = states.map((state) => awakeIn(state).length)
    expect(woken.at(-1)).toBeGreaterThan(woken[rules.ringsEvery - 2])
    expect(awakeIn(states.at(-1)!)[0].by).toBe("phone")
    expect(states.at(-1)!.step).toBeGreaterThan(step)
  })

  it("nod off again after a while", () => {
    const { step } = asleep()
    const state = asleep([{ who: 2, since: step, by: "door" }])
    const states = run(state, stepsIn(rules.dozesAfter, CONFIG) + 1)
    expect(awakeIn(states[5])).toHaveLength(1)
    expect(awakeIn(states.at(-1)!)).toEqual([])
  })

  it("leave and pay nothing once all are awake", () => {
    const { step } = asleep()
    const awake = Array.from({ length: rules.count }, (_, who) => ({
      ...{ who, since: step, by: "bell" as const },
    }))
    const start = asleep(awake)
    const states = run(start, SETTLED + 100)
    expect(states[1].nap?.leaves).toBeDefined()
    expect(states.at(-1)!.nap).toBeUndefined()
    const said = states
      .slice(1, 50)
      .map((state) => sayingAtNap(world, state, CONFIG)[0]?.line)
    expect(new Set(said)).toEqual(new Set(["napNoPay"]))
    expect(moneyOf(states.at(-1)!)).toBe(moneyOf(start))
  })

  it("are kept by a save, and must be right", () => {
    const { step } = asleep()
    const state = asleep([{ who: 2, since: step, by: "door" }])
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state), { world })).toMatchObject({
      ...{ ok: true, state: { nap: state.nap } },
    })
    for (const wrong of [
      { since: step + 1 },
      { awake: [{ who: rules.count, since: step, by: "door" }] },
      { awake: [...state.nap!.awake, ...state.nap!.awake] },
      { leaves: step + 1 },
    ])
      expect(
        stateOf({ ...state, nap: { ...state.nap, ...wrong } }, world),
      ).toBeNull()
  })
})
