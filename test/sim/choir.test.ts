import { swapPlayers } from "@/src/save/swap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import { asSeen } from "@/src/sim/uproar"
import { hudOf } from "@/src/ui/hud"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor } from "@/src/sim/ways"
import { PRESS } from "./states"
import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { isAsleep } from "@/src/sim/beds"
import { hallwayDoorOf } from "@/src/sim/children"
import {
  CHOIR_SONG,
  isHeardSinging,
  sendChoir,
  singsNow,
} from "@/src/sim/choir"
import { stepsIn, todayOf } from "@/src/sim/clock"
import { CONFIG, type Config, type TimeRange } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { withAsked } from "@/src/sim/troubles"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { dayReportOf } from "@/src/sim/report"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { distance, isInStreet, placeOf, roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf, NO_TROUBLE } from "./saturday"

/*
 * A choir that comes in to rehearse in the lobby while people sleep: see choir.ts.
 */

const { choir: rules } = CONFIG
/** As it is on a day that brings nothing else. */
const NO_DRAW = { random: 1, day: 1, due: [], seen: [] }
const LOBBY = roomAt(world, world.desk)
const night: GameState = {
  ...at(fridayNight(world, { players: ["ann", "bob"] }), DAY + 5 * HOUR),
  ...NO_TROUBLE,
}
const came = sendChoir(world, night, CONFIG)

const wakesBy = (percent: number): Config => ({
  ...CONFIG,
  choir: { ...rules, wakes: { open: percent, shut: percent } },
})
const PRESSED = { ann: PRESS }
const NOBODY_WAKES = wakesBy(0)

const singersOf = ({ choir }: GameState) => choir?.singers ?? []

/** Every state until something is so. */
const playedUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  config = NOBODY_WAKES,
) => {
  const states = [start]
  const most = 2 * stepsIn(rules.stays, CONFIG)
  while (!isSo(states.at(-1)!)) {
    if (states.length > most) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}, config))
  }
  return states
}
const isSinging = (state: GameState) =>
  singersOf(state).length > 0 &&
  singersOf(state).every((each) => singsNow(state, each))
const singing = playedUntil(came, isSinging)
const rehearsal = singing.at(-1)!

describe("a choir that rehearses in the lobby", () => {
  it("comes in from the street, and each has a spot in the lobby", () => {
    expect(singersOf(came)).toHaveLength(rules.members)
    for (const { place } of singersOf(came))
      expect(roomAt(world, place)).not.toBe(LOBBY)
    const places = singersOf(rehearsal).map(({ place }) => place)
    for (const place of places) expect(roomAt(world, place)).toBe(LOBBY)
    places.forEach((one, i) =>
      places
        .slice(i + 1)
        .forEach((other) =>
          expect(distance(one, other)).toBeGreaterThanOrEqual(
            CONFIG.unitsPerTile,
          ),
        ),
    )
  })

  it("looks like nobody who stays there, as far as there are other looks", () => {
    const { looks } = CONFIG.arrivals
    const guests = night.guests.slice(0, looks - rules.members)
    const { choir } = sendChoir(world, { ...night, guests }, CONFIG)
    const all = [...guests, ...choir!.singers].map(({ look }) => look)
    expect(new Set(all).size).toBe(all.length)
    const full = singersOf(came).map(({ look }) => look)
    expect(new Set(full).size).toBe(rules.members)
  })

  it("comes only once, and not before play has begun", () => {
    expect(sendChoir(world, came, CONFIG)).toBe(came)
    const scene = { ...night, playFrom: null }
    expect(sendChoir(world, scene, CONFIG)).toBe(scene)
  })

  it("sings one line after another, all together", () => {
    const states = playedUntil(
      rehearsal,
      ({ choir }) => choir?.says?.line === CHOIR_SONG.at(-1),
    )
    const lines = new Set(
      states.flatMap(({ choir }) => choir?.says?.line ?? []),
    )
    expect([...lines]).toEqual([...CHOIR_SONG])
  })

  it("wakes who sleeps, and fewer with the door to the hallway shut", () => {
    const asleep = rehearsal.guests.filter(isAsleep)
    expect(asleep.length).toBeGreaterThan(0)
    const wokenIn = (percents: Config["choir"]["wakes"], isOpen: boolean) => {
      const door = hallwayDoorOf(world)!.id
      const start = {
        ...rehearsal,
        doors: { ...rehearsal.doors, [door]: isOpen },
      }
      const config = { ...CONFIG, choir: { ...rules, wakes: percents } }
      const first = start.choir!.says!.since
      return playedUntil(
        start,
        ({ choir }) => choir!.says!.since > first,
        config,
      ).at(-1)!
    }
    const loud = wokenIn({ open: 100, shut: 0 }, true)
    expect(loud.guests.filter(isAsleep)).toHaveLength(0)
    expect(loud.choir!.woke).toBe(asleep.length)
    // Such a moment can be saved too.
    const awake = { ...loud, troubles: NO_DRAW }
    expect(stateOf(awake, world)).toBe(awake)
    const heard = loud.guests.filter((each) => each.heardChoir)
    expect(heard).toHaveLength(asleep.length)
    // The report tells it from who comes home singing.
    expect(heard.some(({ heardSinging }) => heardSinging)).toBe(false)
    for (const guest of heard)
      expect(stayOf(guest)?.reasons).toContain("heardChoir")
    expect(CONFIG.stars.heardChoir).toBe(CONFIG.stars.heardSinging)
    const soft = wokenIn({ open: 100, shut: 0 }, false)
    expect(soft.guests.filter(isAsleep)).toHaveLength(asleep.length)
    expect(rules.wakes.shut).toBeLessThan(rules.wakes.open)
  })

  it("wakes neither who has earplugs that let nothing in, nor Kevin Strand", () => {
    const { innShop } = CONFIG
    const earplugs = { ...innShop.earplugs, percent: 0 }
    const loud = wakesBy(100)
    const deaf = { ...loud, innShop: { ...innShop, earplugs } }
    const first = rehearsal.choir!.says!.since
    const next = ({ choir }: GameState) => choir!.says!.since > first
    const plugged: GameState = { ...rehearsal, innOwns: ["earplugs"] }
    expect(playedUntil(plugged, next, deaf).at(-1)!.choir!.woke).toBe(0)
    const all = rehearsal.guests.map((each) => ({
      ...{ ...each, named: "kevin" as const },
    }))
    const his = { ...rehearsal, guests: all }
    expect(playedUntil(his, next, loud).at(-1)!.choir!.woke).toBe(0)
  })

  it("goes by itself in the end, and nothing is left of it", () => {
    const over = playedUntil(rehearsal, ({ choir }) => !choir).at(-1)!
    expect(over).not.toHaveProperty("choir")
    expect(over.players.length).toBe(night.players.length)
  })

  it("goes also if the front door is shut on it", () => {
    const start = {
      ...rehearsal,
      doors: Object.fromEntries(
        Object.keys(rehearsal.doors).map((id) => [id, false]),
      ),
    }
    expect(playedUntil(start, ({ choir }) => !choir).at(-1)).toBeDefined()
  })
})

describe("a choir that is saved", () => {
  /** With what is drawn for this day, as a game would have it. */
  const states = [came, rehearsal].map((state) => ({
    ...state,
    troubles: NO_DRAW,
  }))
  const [, saved] = states

  it("is kept by a save, on its way and as it sings", () => {
    for (const state of states) {
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state), { world })).toMatchObject({
        ok: true,
        state: { choir: state.choir },
      })
    }
  })

  it("must be one that there could be", () => {
    const choir = rehearsal.choir!
    const [first, ...others] = choir.singers
    for (const wrong of [
      { ...choir, singers: [] },
      { ...choir, singers: [first, first] },
      { ...choir, since: rehearsal.step + 1 },
      { ...choir, ends: rehearsal.step + 1 },
      { ...choir, singers: [{ ...first, id: "guest-1" }, ...others] },
      { ...choir, singers: [{ ...first, look: rules.members * 100 }] },
      { ...choir, says: { line: "sings", since: rehearsal.step } },
    ])
      expect(stateOf({ ...saved, choir: wrong }, world)).toBeNull()
  })
})

describe("a singer whom a player asks to come along", () => {
  const door = frontDoorOf(world)!
  const outside = placeOf(world.rooms, door.to)
  const ann = rehearsal.players[0]
  const bob = {
    ...rehearsal.players[1],
    place: placeOf(world.rooms, {
      room: LOBBY,
      marker: "manager-room-door",
    }),
  }
  const [first, second] = singersOf(rehearsal)
  /** Ann beside one of them, and Bob out of the way. */
  const beside = (state: GameState, id: string, place = 0): GameState => {
    const at = singersOf(state).find((each) => each.id === id)!.place
    return {
      ...state,
      players: [{ ...ann, place: { x: at.x + place, y: at.y } }, bob],
    }
  }
  const asked = tick(world, beside(rehearsal, first.id), PRESSED, NOBODY_WAKES)
  const inChoir = (state: GameState, id: string) =>
    singersOf(state).find((each) => each.id === id)!
  const movedTo = (state: GameState, place: typeof outside): GameState => ({
    ...state,
    players: [{ ...ann, place }, bob],
  })
  const run = (start: GameState, steps: number) => {
    let state = start
    for (let i = 0; i < steps; i += 1)
      state = tick(world, state, {}, NOBODY_WAKES)
    return state
  }

  it("is what a tap beside them does, and they fall silent", () => {
    const { tap } = interactionsOf(
      world,
      beside(rehearsal, first.id),
      beside(rehearsal, first.id).players[0],
      CONFIG,
    )
    expect(tap).toEqual({ kind: "coax", singer: first.id })
    expect(asked.players[0].said?.choice).toBe("keepItDown")
    expect(singsNow(asked, inChoir(asked, first.id))).toBe(false)
    expect(inChoir(asked, first.id).after).toBe("ann")
    expect(singsNow(asked, inChoir(asked, second.id))).toBe(true)
  })

  it("follows them out of the open front door, and stays there", () => {
    const open = {
      ...movedTo(asked, outside),
      doors: { ...asked.doors, [door.id]: true },
    }
    const near = { ...open, players: [{ ...ann, place: first.place }, bob] }
    const inside = insideFrontDoor(world)!
    const between = run(
      { ...near, players: [{ ...ann, place: inside }, bob] },
      60,
    )
    const led = run(movedTo(between, outside), 100)
    expect(inChoir(led, first.id).out).toBe(true)
    expect(isInStreet(world, inChoir(led, first.id).place)).toBe(true)
    expect(inChoir(led, first.id)).not.toHaveProperty("after")
    expect(
      interactionsOf(world, led, led.players[0], CONFIG).tap?.kind,
    ).not.toBe("coax")
  })

  it("goes back to their spot from who is gone, and sings again", () => {
    const gone = run(movedTo(asked, world.wayOut!), rules.quietSteps + 60)
    expect(inChoir(gone, first.id).place).toEqual(first.place)
    expect(singsNow(gone, inChoir(gone, first.id))).toBe(true)
    const left = tick(
      world,
      asked,
      { ann: { ...NO_INPUT, away: "briefly" } },
      NOBODY_WAKES,
    )
    expect(left.players[0].away).toBe(true)
    expect(inChoir(left, first.id)).not.toHaveProperty("after")
  })

  it("only pauses if the player leads another already", () => {
    const both = tick(world, beside(asked, second.id), PRESSED, NOBODY_WAKES)
    expect(inChoir(both, second.id)).not.toHaveProperty("after")
    expect(singsNow(both, inChoir(both, second.id))).toBe(false)
    const again = run(both, rules.quietSteps + 1)
    expect(singsNow(again, inChoir(again, second.id))).toBe(true)
  })

  it("is kept by a save, for either player", () => {
    const saved = { ...asked, troubles: NO_DRAW }
    expect(readSave(writeSave(saved), { world })).toMatchObject({
      ok: true,
      state: { choir: asked.choir },
    })
    expect(inChoir(swapPlayers(saved), first.id).after).toBe("bob")
  })
})

describe("a choir that has gone out", () => {
  const ends = (woke: number) =>
    playedUntil(
      { ...rehearsal, choir: { ...rehearsal.choir!, woke } },
      ({ choir }) => choir?.ends !== undefined,
    ).at(-1)!

  it("sings something nice and leaves a tip if hardly anybody woke", () => {
    const start = moneyOf(rehearsal)
    const good = ends(rules.mostWoken)
    expect(moneyOf(good)).toBe(start + rules.tip)
    expect(good.choir!.says?.line).toBe("choirThanks")
    // The report of the evening counts it.
    const day = todayOf(good, CONFIG)
    const takenIn = (state: GameState) =>
      dayReportOf(world, state, day, CONFIG).taken
    expect(takenIn(good)).toBe(takenIn(rehearsal) + rules.tip)
    expect(stateOf({ ...good, troubles: NO_DRAW }, world)).not.toBeNull()
    // Once
    const over = playedUntil(good, ({ choir }) => !choir).at(-1)!
    expect(moneyOf(over)).toBe(start + rules.tip)
  })

  it("grumbles and leaves none otherwise", () => {
    const bad = ends(rules.mostWoken + 1)
    expect(moneyOf(bad)).toBe(moneyOf(rehearsal))
    expect(bad.choir!.says?.line).toBe("choirSulks")
  })
})

describe("a choir as it is seen and heard", () => {
  const seen = asSeen(world, rehearsal, CONFIG)
  const inSight = seen.guests.slice(rehearsal.guests.length)

  it("is among the guests, and one of them has the words for all", () => {
    expect(inSight.map(({ id, place }) => ({ id, place }))).toEqual(
      singersOf(rehearsal).map(({ id, place }) => ({ id, place })),
    )
    const speakers = inSight.filter(({ says }) => says)
    expect(speakers.map(({ says }) => says)).toEqual([rehearsal.choir!.says])
    for (const { id } of singersOf(rehearsal))
      expect(isHeardSinging(rehearsal, id, CONFIG)).toBe(true)
    expect(asSeen(world, rehearsal, CONFIG)).toBe(seen)
    expect(asSeen(world, night, CONFIG)).toBe(night)
  })

  it("has the next one speak once the first is quiet", () => {
    const [one, ...others] = singersOf(rehearsal)
    const quiet = { ...one, quiet: rehearsal.step + 1 }
    const choir = { ...rehearsal.choir!, singers: [quiet, ...others] }
    const { guests } = asSeen(world, { ...rehearsal, choir }, CONFIG)
    expect(
      guests.find(({ says }) => says && !says.line.startsWith("get"))?.id,
    ).toBe(others[0].id)
    expect(isHeardSinging({ ...rehearsal, choir }, one.id, CONFIG)).toBe(false)
  })

  it("is marked for who can ask one of them, and nobody greets them", () => {
    const [one] = singersOf(rehearsal)
    const [ann, bob] = rehearsal.players
    const near = {
      ...rehearsal,
      players: [
        { ...ann, place: one.place },
        { ...bob, place: world.wayOut! },
      ],
    }
    const hudFor = (state: GameState) => {
      const current = asSeen(world, state, CONFIG)
      return hudOf(
        world,
        { previous: current, current, alpha: 1 },
        "ann",
        CONFIG,
      )
    }
    expect(hudFor(near)).toMatchObject({
      tap: { kind: "coax" },
      marks: [{ kind: "guest", id: one.id }],
      saying: [{ by: { kind: "guest" }, line: rehearsal.choir!.says!.line }],
    })
    const alone = { ...near.choir!, singers: [{ ...one, after: "ann" }] }
    expect(hudFor({ ...near, choir: alone })?.tap?.kind).not.toBe("greet")
  })
})

describe("the morning on which a choir comes", () => {
  const event = LATER_EVENTS.find(({ id }) => id === "choir")!
  const comes = event.comes as TimeRange

  it("is before most are up, but once players are", () => {
    expect(comes.from).toBeGreaterThan(CONFIG.bedtime.wakeAt)
  })

  it("has it come in at that time, and is kept by a save", () => {
    const day = CONFIG.troubles.fromDay
    const asked = withAsked(night, "choir", day, CONFIG)
    const [{ at: choirAt }] = asked.troubles.due
    const before = at(asked, choirAt - 2)
    expect(stateOf(before, world)).toBe(before)
    const states = playedUntil(before, ({ choir }) => choir !== undefined)
    expect(minutesOf(states.at(-1)!)).toBeGreaterThanOrEqual(choirAt)
    expect(minutesOf(states.at(-2)!)).toBeLessThan(choirAt)
  })
})
