import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config, type TimeRange } from "@/src/sim/config"
import { HICS, isHiccuping, scareTapOf } from "@/src/sim/hiccups"
import { NO_INPUT } from "@/src/shared/sim/input"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isStuck } from "@/src/sim/walking"
import { findRoom, roomAt, type Place } from "@/src/sim/world"
import { PRESS } from "./states"
import { asleepSince, atEase, awakeSince, onlyResting, outOfBed } from "./tired"
import { at, DAY, fridayNight, HOUR, minutesOf, until } from "./saturday"

const { hiccups: rules } = CONFIG.troubles
const day = CONFIG.troubles.fromDay
const { comes } = LATER_EVENTS.find(({ id }) => id === "hiccups")!
const hiccupsAt = day * DAY + (comes as TimeRange).from
/** With this chance in percent that a hiccup wakes somebody. */
const wakesBy = (wakes: number): Config => ({
  ...CONFIG,
  troubles: { ...CONFIG.troubles, hiccups: { ...rules, wakes } },
})

/** A guest who is up in their room, and stays on, with nothing else to do. */
const awake = (guest: Guest): Guest => ({
  ...{ ...onlyResting(outOfBed(guest)), ...atEase, trait: "nightOwl" },
  ...{ doing: "reading", ...awakeSince(day * DAY + 10 * HOUR) },
  ...{ decided: day, busyUntil: hiccupsAt + 5 * HOUR, checksOut: day + 2 },
})
/** An evening on which they are to come, with one guest up and the others asleep. */
const evening = (): GameState => {
  const night = at(fridayNight(world), hiccupsAt - 1)
  const [one, ...others] = night.guests
  const asleep = others.map((guest) => ({
    ...{ ...onlyResting(outOfBed(guest)), ...asleepSince(hiccupsAt - HOUR) },
    checksOut: day + 2,
  }))
  return {
    ...night,
    guests: [awake(one), ...asleep],
    troubles: {
      ...{ random: 1, day, seen: ["hiccups"] },
      due: [{ id: "hiccups", at: hiccupsAt }],
    },
  }
}
const hiccuper = ({ guests }: GameState) => guests.find(isHiccuping)
/** The same once they have sat down. */
const seated = (): GameState =>
  until(world, evening(), (now) => hiccuper(now)?.plan === "sit", {
    latest: hiccupsAt + HOUR,
  }).at(-1)!

describe("a guest with the hiccups", () => {
  it("comes down to the lobby with them, and sits there", () => {
    const start = evening()
    expect(stateOf(start, world)).toBe(start)
    const states = until(world, start, (now) => hiccuper(now)?.plan === "sit", {
      latest: hiccupsAt + HOUR,
    })
    const last = states.at(-1)!
    expect(hiccuper(last)!.id).toBe(start.guests[0].id)
    expect(last.troubles.hiccupsAt).toBeUndefined()
    expect(stateOf(last, world)).toBe(last)
  })

  it("is never the night porter, who has the phone to see to", () => {
    const start = evening()
    const [first, ...others] = start.guests
    const { look } = CONFIG.named.edgar
    const edgar = { ...first, named: "edgar" as const, look: look! }
    const states = until(
      world,
      { ...start, guests: [edgar, ...others] },
      (now) => minutesOf(now) > hiccupsAt + rules.waits + 1,
      { latest: hiccupsAt + rules.waits + 5 },
    )
    expect(states.some(hiccuper)).toBe(false)
  })

  it("comes down however soon they would go to bed", () => {
    const start = evening()
    const [first, ...others] = start.guests
    const guests = [{ ...first, trait: "ordinary" as const }, ...others]
    const isSitting = (now: GameState) => hiccuper(now)?.plan === "sit"
    const latest = hiccupsAt + HOUR
    const states = until(world, { ...start, guests }, isSitting, { latest })
    expect(hiccuper(states.at(-1)!)!.id).toBe(first.id)
  })

  it("hiccups again and again, until it is over by itself, and goes back up", () => {
    const states = until(world, seated(), (now) => !hiccuper(now), {
      latest: hiccupsAt + rules.lasts + HOUR,
    })
    const { id } = hiccuper(states[0])!
    const said = new Set(
      states.flatMap(
        ({ guests }) => guests.find((g) => g.id === id)!.says?.line ?? [],
      ),
    )
    for (const line of HICS) expect(said).toContain(line)
    const last = states.at(-1)!
    expect(minutesOf(last)).toBeGreaterThanOrEqual(hiccupsAt + rules.lasts - 1)
    const isUp = ({ guests }: GameState) =>
      guests.find((g) => g.id === id)!.plan === "stay"
    const home = until(world, last, isUp, { latest: minutesOf(last) + HOUR })
    expect(stateOf(home.at(-1)!, world)).toBe(home.at(-1))
  })

  it("wakes guests all over the inn, who mind it once", () => {
    const start = seated()
    const sure = wakesBy(100)
    let state = start
    for (let i = 0; i <= stepsIn(rules.every, CONFIG); i += 1)
      state = tick(world, state, {}, sure)
    const others = state.guests.filter((guest) => !isHiccuping(guest))
    expect(others.length).toBeGreaterThan(1)
    for (const guest of others) {
      expect(guest.heardHiccups).toBe(true)
      expect(stayOf(guest)?.reasons).toContain("heardHiccups")
    }
    expect(stateOf(state, world)).toBe(state)
    let quiet = start
    for (let i = 0; i <= stepsIn(rules.every, CONFIG); i += 1)
      quiet = tick(world, quiet, {}, wakesBy(0))
    expect(quiet.guests.some(({ heardHiccups }) => heardHiccups)).toBe(false)
    // Nor through earplugs that let nothing in
    const { innShop } = CONFIG
    const earplugs = { ...innShop.earplugs, percent: 0 }
    const deaf = { ...sure, innShop: { ...innShop, earplugs } }
    let plugged: GameState = { ...start, innOwns: ["earplugs"] }
    for (let i = 0; i <= stepsIn(rules.every, CONFIG); i += 1)
      plugged = tick(world, plugged, {}, deaf)
    expect(plugged.guests.some(({ heardHiccups }) => heardHiccups)).toBe(false)
  })

  it("is nobody if all are asleep for too long", () => {
    const start = evening()
    const asleep = { ...start, guests: start.guests.slice(1) }
    const over = until(
      world,
      asleep,
      (now) =>
        minutesOf(now) > hiccupsAt + 1 && now.troubles.hiccupsAt === undefined,
      { latest: hiccupsAt + rules.waits + 5 },
    ).at(-1)!
    expect(hiccuper(over)).toBeUndefined()
    expect(minutesOf(over)).toBeGreaterThan(hiccupsAt + rules.waits - 2)
  })
})

/** The spots to stand on around who has the hiccups. */
const spotsAround = (state: GameState): readonly Place[] => {
  const { place } = hiccuper(state)!
  const room = roomAt(world, place)
  const by = CONFIG.unitsPerTile / 4
  const offs = Array.from({ length: 17 }, (_, i) => (i - 8) * by)
  return offs
    .flatMap((dx) => offs.map((dy) => ({ x: place.x + dx, y: place.y + dy })))
    .filter(
      (spot) =>
        findRoom(world, spot) === room &&
        !isStuck(spot, world.rooms[room], CONFIG),
    )
}
/** The state once the only player has stood at a place for a moment. */
const standing = (state: GameState, place: Place): GameState => {
  const [player] = state.players
  return tick(world, { ...state, players: [{ ...player, place }] }, {}, QUIET)
}
const QUIET = wakesBy(0)
const isSeen = (state: GameState) => hiccuper(state)!.hiccups.seen.length > 0
/** Spots that a tap reaches them from without being seen, and any where one is. */
const spotsOf = (state: GameState) => {
  const all = spotsAround(state).map((spot) => ({
    ...{ spot, seen: isSeen(standing(state, spot)) },
  }))
  return {
    behind: all
      .filter(({ seen }) => !seen)
      .map(({ spot }) => spot)
      .filter((spot) => scareTapOf(world, state, spot, CONFIG)),
    before: all.filter(({ seen }) => seen).map(({ spot }) => spot),
  }
}
/** The state once the player there has tapped. */
const tapped = (state: GameState) => tick(world, state, { ann: PRESS }, QUIET)
const after = (start: GameState, minutes: number) => {
  let state = start
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
    state = tick(world, state, {}, QUIET)
  return state
}

describe("a scare for the hiccups", () => {
  const start = seated()
  const { behind, before } = spotsOf(start)
  const { id } = hiccuper(start)!
  const them = ({ guests }: GameState) => guests.find((g) => g.id === id)!

  it("can be given unseen at any seat, and is seen from its front", () => {
    for (const { id: seat, down } of world.seats) {
      const guests = start.guests.map((guest) =>
        guest.id === id ? { ...guest, seat, place: down } : guest,
      )
      const spots = spotsOf({ ...start, guests })
      expect(spots.behind.length, seat).toBeGreaterThan(0)
      expect(spots.before.length, seat).toBeGreaterThan(0)
    }
  })

  it("cures them if nobody was seen to come, and pleases them", () => {
    const there = standing(start, behind[0])
    expect(interactionsOf(world, there, there.players[0], CONFIG).tap).toEqual({
      ...{ kind: "scare", guest: id },
    })
    const cured = tapped(there)
    expect(hiccuper(cured)).toBeUndefined()
    expect(cured.players[0].said?.choice).toBe("boo")
    expect(them(cured).says?.line).toBe("scaredOutOfThem")
    expect(stayOf(them(cured))?.reasons).toContain("hiccupsCured")
    expect(stateOf(cured, world)).toBe(cured)
    const later = until(world, cured, (now) => them(now).plan === "stay", {
      latest: minutesOf(cured) + HOUR,
    }).at(-1)!
    expect(them(later).says).toBeUndefined()
  })

  it("only makes them wary if they saw it coming, for a while", () => {
    const failed = tapped(standing(standing(start, before[0]), behind[0]))
    expect(them(failed).says?.line).toBe("sawYouCreep")
    expect(stateOf(failed, world)).toBe(failed)
    const again = standing(failed, behind[0])
    const [player] = again.players
    expect(interactionsOf(world, again, player, CONFIG).tap?.kind).toBe("water")
    const later = standing(after(again, rules.wary + 1), behind[0])
    expect(hiccuper(tapped(later))).toBeUndefined()
  })

  it("fails for a moment after they were seen, or heard to run", () => {
    const passed = standing(standing(start, before[0]), behind[0])
    expect(hiccuper(tapped(passed))).toBeDefined()
    const waited = after(passed, rules.remembers + 1)
    expect(hiccuper(tapped(waited))).toBeUndefined()

    const [player] = start.players
    const runs = tick(
      world,
      { ...start, players: [{ ...player, place: behind[0] }] },
      { ann: { ...NO_INPUT, moveX: -1, runs: true } },
      QUIET,
    )
    expect(isSeen(runs)).toBe(true)
  })

  it("can be given by one player while another is seen", () => {
    const [ann] = start.players
    const players = [
      { ...ann, place: before[0] },
      { ...ann, id: "bob", place: behind[0] },
    ]
    const both = tick(world, { ...start, players }, {}, QUIET)
    expect(isSeen(both)).toBe(true)
    expect(hiccuper(tick(world, both, { bob: PRESS }, QUIET))).toBeUndefined()
  })

  it("can wait for a glass of water, which keeps them quiet for a bit", () => {
    const wary = tapped(standing(standing(start, before[0]), behind[0]))
    const drinks = tapped(tick(world, wary, {}, QUIET))
    expect(drinks.players[0].said?.choice).toBe("haveSomeWater")
    expect(them(drinks).says?.line).toBe("drinksWater")
    expect(stateOf(drinks, world)).toBe(drinks)
    const [player] = drinks.players
    const { tap } = interactionsOf(world, drinks, player, CONFIG)
    expect(["scare", "water"]).not.toContain(tap?.kind)
    const quiet = until(
      world,
      drinks,
      (now) => HICS.some((line) => line === them(now).says?.line),
      { latest: minutesOf(drinks) + HOUR },
    )
    expect(minutesOf(quiet.at(-1)!) - minutesOf(drinks)).toBeGreaterThanOrEqual(
      rules.water - 1,
    )
  })
})
