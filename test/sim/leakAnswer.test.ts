import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import type { Place } from "@/src/sim/world"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { heardAt } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { frozenTick } from "./frozen"
import { dusted } from "../dusted"

const { guestRooms } = innWorld
const [ROOM, { leak, guestDestination }] = Object.entries(guestRooms).find(
  ([, room]) => room.leak,
)!
const { before, puddle } = leak!
const SECOND = CONFIG.stepsPerSecond

/** By the water. */
const BY_LEAK: Place = {
  x: puddle.x + puddle.width / 2,
  y: puddle.y + puddle.height + CONFIG.playerHalfSize + 100,
}
const FAR = createGame(innWorld, { seed: 1, players: ["ann"] }).players[0].place

const guestOf = ({ guests }: GameState) =>
  guests.find(({ room }) => room === ROOM)!
const playerOf = ({ players }: GameState, id = "ann") =>
  players.find((player) => player.id === id)!
const isDripping = ({ leaks }: GameState) => typeof leaks[ROOM] === "object"

const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(innWorld, state, inputs)
const run = (state: GameState, steps: number, inputs: Inputs = {}) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, inputs)
  return now
}
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: Inputs = {},
) => {
  let now = start
  for (let i = 0; !isSo(now); i += 1) {
    if (i > 60 * SECOND) throw new Error("It never comes to that")
    now = step(now, inputs)
  }
  return now
}
const withPlayers = (state: GameState, ann: Place, bob = FAR): GameState => ({
  ...state,
  players: [
    { id: "ann", place: ann },
    { id: "bob", place: bob },
  ],
})

const HOLD: PlayerInput = { ...NO_INPUT, interactHeld: true }
const PRESS: PlayerInput = { ...HOLD, interactPressed: true }
const TAP: PlayerInput = { ...NO_INPUT, interactPressed: true }

const game: GameState = {
  ...createGame(innWorld, { seed: 1, players: ["ann", "bob"] }),
  ...dusted(innWorld),
}
const nearDoor = {
  x: guestRooms[before].hallwayEntrance.x + CONFIG.unitsPerTile,
  y: guestRooms[before].hallwayEntrance.y,
}
/** They shout from their door, and Ann stands in front of it. */
const shouting = run(until(withPlayers(game, nearDoor), isDripping), 2 * SECOND)
const { place: DOORWAY } = guestOf(shouting)
const OUTSIDE: Place = { ...DOORWAY, y: DOORWAY.y + CONFIG.reach }
const atDoor = withPlayers(shouting, OUTSIDE)
/** They stand by in their room, with Ann beside them. */
const inside = withPlayers(
  until(
    withPlayers(atDoor, BY_LEAK),
    (state) =>
      guestOf(state).doing === "standsBy" &&
      guestOf(state).place.x === guestDestination.x &&
      guestOf(state).place.y === guestDestination.y,
  ),
  guestDestination,
)

const talkingTo = (start: GameState, id = "ann") => step(start, { [id]: TAP })
/** Someone beside them talks to them and gives this answer, once it is there. */
const answering = (start: GameState, choice: ChoiceId, id = "ann") => {
  const asked = until(
    talkingTo(start, id),
    (state) => toldTo(innWorld, state, id)!.choices.length > 0,
  )
  return step(asked, { [id]: { ...NO_INPUT, choice } })
}
const STARTS = [
  ["at their door", atDoor],
  ["in their room", inside],
] as const
const CHOICES = ["rightAway", "shortly"] as const

describe("the guest whose room leaks", () => {
  it.each(STARTS)(
    "tells who talks to them %s, and can be answered",
    (_, start) => {
      const now = talkingTo(start)
      const { id } = guestOf(start)
      expect(playerOf(now).talk).toEqual({
        ...{ guest: id, line: "tellsOfLeak", since: now.step },
      })
      const asked = until(
        now,
        (state) => toldTo(innWorld, state, "ann")!.choices.length > 0,
      )
      expect(toldTo(innWorld, asked, "ann")!.choices).toEqual(CHOICES)
      // They stay where they are for it, and shout no more.
      expect(guestOf(asked).place).toEqual(guestOf(now).place)
      expect(guestOf(asked).says).toBeUndefined()
    },
  )

  it.each(CHOICES)("is answered once: %s", (choice) => {
    for (const [, start] of STARTS) {
      const now = answering(start, choice)
      expect(guestOf(now).promised?.fix).toBe(choice)
      expect(playerOf(now).said).toEqual({ choice, since: now.step })
      // The player is free at once, to do as they said.
      expect(playerOf(now).talk).toBeUndefined()
      const { tap } = interactionsOf(innWorld, now, playerOf(now), CONFIG)
      expect(tap?.kind).not.toBe("talk")
      // The guest says one thing where they stand, without another shout, and
      // then goes in to wait.
      const { doing, place } = guestOf(now)
      let state = now
      const said = new Set<string>()
      for (let i = 0; i < 10 * SECOND; i += 1) {
        state = step(state)
        const { says } = guestOf(state)
        const isReplying = says || said.size === 0
        expect(guestOf(state).doing).toBe(isReplying ? doing : "standsBy")
        if (isReplying) expect(guestOf(state).place).toEqual(place)
        if (says) said.add(`${says.line} ${says.since - now.step}`)
      }
      const reply = { rightAway: "pleaseHurry", shortly: "notTooLong" }[choice]
      expect([...said]).toEqual([`${reply} ${CONFIG.replySteps}`])
      expect(guestOf(state).says).toBeUndefined()
      expect(guestOf(state).place).toEqual(guestDestination)
    }
  })

  it("is only talked to with a tap where the leak is in reach too, and a hold fixes it", () => {
    const start = withPlayers(
      {
        ...inside,
        guests: inside.guests.map((guest) =>
          guest.room === ROOM ? { ...guest, place: BY_LEAK } : guest,
        ),
      },
      BY_LEAK,
    )
    const can = interactionsOf(innWorld, start, playerOf(start), CONFIG)
    expect(can.tap?.kind).toBe("talk")
    expect(can.hold?.type).toBe("leak")
    let state = step(start, { ann: PRESS })
    state = run(state, CONFIG.tapSteps + CONFIG.leak.workSteps, { ann: HOLD })
    expect(state.leaks[ROOM]).toBe("fixed")
    expect(playerOf(state).talk).toBeUndefined()
    const tapped = step(step(start, { ann: PRESS }))
    expect(playerOf(tapped).talk?.line).toBe("tellsOfLeak")
  })

  it("isn't put off with a word that is no answer", () => {
    const start = talkingTo(atDoor)
    const inputs = { ann: { ...NO_INPUT, choice: "rightWithYou" as const } }
    const now = run(start, 2 * SECOND, inputs)
    expect(playerOf(now).talk?.line).toBe("tellsOfLeak")
    expect(playerOf(now).said).toBeUndefined()
  })
})

const { promises, costsAfter, costsMoreAfter, atOnceMinutes } = CONFIG.leak
const { ready, leak: LOST, leakFixedAtOnce: GAINED } = CONFIG.stars
/** So many minutes of the clock later, with nobody doing anything. */
const later = (state: GameState, minutes: number) => {
  let now = state
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
    now = tick(innWorld, now, {})
  return now
}
/** Ann is by the water, and does the last of the work on it. */
const fixedNow = (state: GameState) => {
  const leaks = { [ROOM]: { work: CONFIG.leak.workSteps - 1 } }
  const by = withPlayers({ ...state, leaks }, BY_LEAK)
  return step(by, { ann: PRESS })
}

describe("what a promise about the leak is worth", () => {
  it.each(CHOICES)(
    "is %s: a star once it is broken, and another later",
    (fix) => {
      const { costsAfter, costsMoreAfter } = promises[fix]
      const start = answering(atDoor, fix)
      const starsAt = (minutes: number) =>
        happinessOf(guestOf(later(start, minutes)))
      expect(starsAt(costsAfter - 1)).toBe(ready)
      expect(starsAt(costsAfter + 1)).toBe(ready + LOST)
      expect(starsAt(costsMoreAfter - 1)).toBe(ready + LOST)
      expect(starsAt(costsMoreAfter + 1)).toBe(ready + 2 * LOST)
      const end = guestOf(later(start, 3 * costsMoreAfter))
      expect(stayOf(end)).toEqual({
        stars: ready + 2 * LOST,
        reasons: ["leak"],
      })
    },
  )

  it("gives more time shortly than right away, or with no answer", () => {
    for (const each of ["costsAfter", "costsMoreAfter"] as const) {
      const { rightAway, shortly } = promises
      expect(shortly[each]).toBeGreaterThan(rightAway[each])
      expect(shortly[each]).toBeGreaterThan(CONFIG.leak[each])
    }
    expect(promises.rightAway.costsMoreAfter).toBeLessThan(costsMoreAfter)
    expect(atOnceMinutes).toBeLessThan(promises.rightAway.costsAfter)
  })

  it.each(CHOICES)(
    "brings back no star that is lost already, by itself: %s",
    (fix) => {
      const promised = promises[fix]
      const one = answering(later(inside, costsAfter), fix)
      expect(happinessOf(guestOf(one))).toBe(ready + LOST)
      const soon = later(one, promised.costsMoreAfter - 1)
      expect(happinessOf(guestOf(soon))).toBe(ready + LOST)
      expect(happinessOf(guestOf(later(soon, 2)))).toBe(ready + 2 * LOST)
      const both = answering(later(inside, costsMoreAfter), fix)
      for (const minutes of [0, 2 * promised.costsMoreAfter])
        expect(happinessOf(guestOf(later(both, minutes)))).toBe(
          ready + 2 * LOST,
        )
    },
  )

  it("still pleases them if it is fixed at once, beside the star lost before", () => {
    const late = answering(later(inside, costsAfter), "rightAway")
    const now = fixedNow(later(late, 1))
    expect(guestOf(now).says?.line).toBe("leakFixedAtOnce")
    expect(stayOf(guestOf(now))).toEqual({
      stars: ready + LOST + GAINED,
      reasons: ["leak", "leakFixedAtOnce"],
    })
  })

  it.each([
    ["rightAway", 1, "leakFixedAtOnce", GAINED],
    ["rightAway", atOnceMinutes - 1, "leakFixedAtOnce", GAINED],
    ["rightAway", atOnceMinutes + 1, "leakFixedInTime", 0],
    ["rightAway", promises.rightAway.costsAfter + 1, "leakFixed", LOST],
    ["shortly", 1, "leakFixedInTime", 0],
    ["shortly", promises.shortly.costsAfter - 1, "leakFixedInTime", 0],
    ["shortly", promises.shortly.costsAfter + 1, "leakFixed", LOST],
  ] as const)(
    "counts for the thanks: %s, fixed after %i minutes",
    (fix, minutes, line, change) => {
      const now = fixedNow(later(answering(atDoor, fix), minutes))
      expect(guestOf(now).says).toEqual({ line, since: now.step })
      const isGain = change === GAINED
      const reasons = isGain ? [line] : change < 0 ? ["leak"] : []
      expect(stayOf(guestOf(now))).toEqual({ stars: ready + change, reasons })
      // They go on with their day, and it stays so.
      const end = until(now, (state) => guestOf(state).doing === "sleeping")
      expect(stayOf(guestOf(later(end, costsMoreAfter)))?.reasons).toEqual(
        reasons,
      )
    },
  )

  it("is nothing to who was promised nothing, however soon it is fixed", () => {
    const now = fixedNow(atDoor)
    expect(guestOf(now).says?.line).toBe("leakFixed")
    expect(stayOf(guestOf(now))).toEqual({ stars: ready, reasons: [] })
  })

  it.each([
    ["rightAway", "saidRightAway"],
    ["shortly", "saidShortly"],
  ] as const)("is shouted about once as it is broken: %s", (fix, line) => {
    const start = later(answering(atDoor, fix), promises[fix].costsAfter - 10)
    let state = start
    const shouts = new Set<number>()
    for (let i = 0; i < stepsIn(costsMoreAfter, CONFIG); i += 1) {
      state = tick(innWorld, state, {})
      const { says } = guestOf(state)
      if (!says) continue
      expect(says.line).toBe(line)
      shouts.add(says.since)
      expect(happinessOf(guestOf(state))).toBeLessThan(ready)
    }
    expect(shouts.size).toBe(1)
    const { place } = guestOf(state)
    // Their door is open, and all of the hallway near it hears it.
    const { hallwayEntrance } = guestRooms[before]
    const heard = heardAt(
      ...([
        innWorld,
        state.doors,
        hallwayEntrance,
        place,
        CONFIG,
        line,
      ] as const),
    )
    expect(heard).toBeGreaterThan(0)
  })
})

describe("two players and the leak", () => {
  const both = withPlayers(inside, guestDestination, guestDestination)

  it("have the talk with the first who asks, and one promise", () => {
    const now = step(both, { ann: TAP, bob: TAP })
    expect(playerOf(now).talk).toBeDefined()
    expect(playerOf(now, "bob").talk).toBeUndefined()
    const promised = answering(both, "shortly", "bob")
    expect(guestOf(promised).promised?.fix).toBe("shortly")
    const again = step(run(promised, 3 * SECOND), { ann: TAP })
    expect(playerOf(again).talk).toBeUndefined()
    expect(guestOf(again).promised).toEqual(guestOf(promised).promised)
  })

  it("can share it: one promises, and the other fixes it", () => {
    const start = withPlayers(inside, guestDestination, BY_LEAK)
    let state = step(answering(start, "rightAway"), { bob: PRESS })
    state = until(state, (now) => !isDripping(now), { bob: HOLD })
    expect(guestOf(state).says?.line).toBe("leakFixedAtOnce")
    expect(happinessOf(guestOf(state))).toBe(ready + GAINED)
  })

  it("end the talk well as one fixes it while the other is still asked", () => {
    const talking = talkingTo(withPlayers(inside, guestDestination, BY_LEAK))
    const leaks = { [ROOM]: { work: CONFIG.leak.workSteps - 1 } }
    const fixed = step({ ...talking, leaks }, { bob: PRESS })
    expect(fixed.leaks[ROOM]).toBe("fixed")
    const choice = { ann: { ...NO_INPUT, choice: "rightAway" as const } }
    const next = step(fixed, choice)
    expect(playerOf(next).talk).toBeUndefined()
    expect(guestOf(next).promised).toBeUndefined()
    expect(guestOf(next).says).toEqual({ line: "leakFixed", since: fixed.step })
    const end = until(next, (state) => guestOf(state).doing === "sleeping")
    expect(stayOf(guestOf(end))).toEqual({ stars: ready, reasons: [] })
  })

  it("leave the promise of one who goes for good as the word of the inn", () => {
    const promised = answering(both, "rightAway")
    const gone = step(promised, { ann: { ...NO_INPUT, away: "forGood" } })
    expect(guestOf(gone).promised).toEqual(guestOf(promised).promised)
    const now = fixedNow({ ...gone, players: gone.players.slice(1) })
    expect(guestOf(now).says?.line).toBe("leakFixedAtOnce")
  })
})

it("leaves a guest whom a player walks away from as if nobody had talked to them", () => {
  for (const [, start] of STARTS) {
    const talking = talkingTo(start)
    const gone = step(withTalk(talking, FAR))
    expect(playerOf(gone).talk).toBeUndefined()
    const { ignored, answer, promised } = guestOf(gone)
    expect([ignored, answer, promised]).toEqual([
      undefined,
      undefined,
      undefined,
    ])
    // At their door they go on shouting, and in there they wait.
    const line = start === atDoor ? "leak" : undefined
    expect(guestOf(step(gone)).says?.line).toBe(line)
    expect(
      playerOf(talkingTo(withPlayers(gone, start.players[0].place))).talk,
    ).toBeDefined()
  }
})
/** Ann is somewhere else all at once, still in her talk. */
const withTalk = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === "ann" ? { ...each, place } : each,
  ),
})

it("makes states that others take, and that are saved as they are", () => {
  const isTaken = (each: GameState) => {
    // The walk-in left mud where no save keeps it.
    const state = { ...each, mud: [] }
    expect(stateOf(state, innWorld)).toBe(state)
    const read = readSave(writeSave(state), { world: innWorld })
    expect(read.ok && read.state).toEqual(state)
  }
  for (const fix of CHOICES)
    for (const [, start] of STARTS) {
      isTaken(talkingTo(start))
      let state = answering(start, fix)
      isTaken(state)
      const end = stepsIn(promises[fix].costsMoreAfter + 5, CONFIG)
      for (let i = 0; i <= end; i += 1) {
        state = tick(innWorld, state, {})
        if (i % 40 === 0) isTaken(state)
      }
      isTaken(state)
      isTaken(fixedNow(state))
      isTaken(fixedNow(answering(start, fix)))
      isTaken(answering(later(inside, 2 * costsMoreAfter), fix))
      isTaken(later(answering(later(inside, 2 * costsMoreAfter), fix), 500))
    }
})
