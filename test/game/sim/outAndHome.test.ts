import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { describe, expect, it } from "vitest"
import { isOnFloor } from "@/src/sim/onTheFloor"
import { stateOf } from "@/src/game/sim/check"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { nightInTown } from "@/src/game/sim/begin"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { nightMinute } from "@/src/game/sim/stepTown"
import { outfitted, roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { middleOf } from "@/src/shared/sim/places"
import { doing } from "../../outside/combat/sim/yard/play"
import { after, atTime, begun, minuteOf, until, withAt, withTown } from "./days"

const first = begun()
const evening = until(first, (state) => minuteOf(state) >= DAY.opens + 10)
const outside = until(withAt(evening, innWorld.wayOut!), ({ yard }) =>
  Boolean(yard),
)
const door = middleOf(TOWN.home.door)

/** With this player somewhere in the street, and this in their backpack. */
const inStreet = (
  state: WholeState,
  place: Readonly<{ x: number; y: number }>,
  id = "ann",
  packs = state.town!.night!.packs,
): WholeState => {
  const { fighters } = state.yard!
  const night = { ...state.town!.night!, packs, isAway: true as const }
  const out = withTown(state, { night })
  return {
    ...out,
    yard: {
      ...state.yard!,
      foes: {},
      fighters: { ...fighters, [id]: { ...fighters[id], ...place } },
    },
  }
}
const isHome = ({ yard }: WholeState) => yard === undefined

describe("going out", () => {
  it("is by the front door, once it is evening", () => {
    expect(outside.town!.night).toBeDefined()
    expect(outside.yard!.arena).toBe("street")
    const early = atTime(first, DAY.opens - 60)
    expect(after(withAt(early, innWorld.wayOut!), 30).yard).toBeUndefined()
    expect(after(evening, 30).yard).toBeUndefined()
  })

  it("is for both at once, who wait for each other, but not for ever", () => {
    const two = atTime(begun(["ann", "bob"]), DAY.opens + 10)
    const one = withAt(two, innWorld.wayOut!, "ann")
    const waiting = after(one, 40)
    expect(waiting.yard).toBeUndefined()
    expect(waiting.town!.waits).toBeDefined()
    const both = after(withAt(waiting, innWorld.wayOut!), 2)
    expect(Object.keys(both.yard!.fighters)).toEqual(["ann", "bob"])
    const late = after(waiting, DAY.waits)
    expect(Object.keys(late.yard!.fighters)).toEqual(["ann", "bob"])
  })

  it("isn't over at once for who still holds the key that they came out by", () => {
    // Up, to the door behind them, and to either side as well
    for (const moveX of [-1, 0, 1] as const) {
      const ann = doing({}, { moveX, moveY: -1 })
      expect(isHome(after(outside, 100, { ann }))).toBe(false)
    }
  })

  it("is over by the door once one has been away from it", () => {
    const far = { x: door.x, y: door.y + NIGHT.away + 1000 }
    const { fighters } = outside.yard!
    const there = (state: WholeState, place: typeof far): WholeState => ({
      ...state,
      yard: {
        ...{ ...state.yard!, foes: {} },
        fighters: { ann: { ...fighters.ann, ...place } },
      },
    })
    expect(isHome(after(there(outside, door), 100))).toBe(false)
    const been = after(there(outside, far), 1)
    expect(isHome(after(there(been, door), NIGHT.goesIn + 2))).toBe(true)
  })

  it("leaves the inn as it is, while the night goes on", () => {
    const later = after(outside, 100)
    expect(later.step).toBe(outside.step + 100)
    expect(later.guests).toBe(outside.guests)
    expect(later.doors).toBe(outside.doors)
  })
})

describe("a game that begins out there", () => {
  const players = ["ann", "bob"]
  const night = nightInTown(innWorld, { seed: 5, players })

  it("has all of them before the front door, as it opens in the evening", () => {
    expect(minuteOf(night)).toBe(DAY.opens)
    expect(Object.keys(night.yard!.fighters)).toEqual(players)
    for (const { x, y } of Object.values(night.yard!.fighters))
      expect(TOWN.home.starts).toContainEqual({ x, y })
  })

  it("is one like any other, which a friend's window takes, and goes on", () => {
    const sent = JSON.parse(JSON.stringify(night)) as unknown
    expect(stateOf(sent, innWorld)).toEqual(night)
    expect(isHome(after(night, 60))).toBe(false)
  })
})

describe("a game that begins out there by day, to look at it", () => {
  const players = ["ann", "bob"]
  const at = (hour: number) => nightInTown(innWorld, { seed: 5, players, hour })

  it("begins at that hour, and nobody is sent home as if it dawned", () => {
    for (const hour of [6, 10, 14.5, 19, 22]) {
      const out = at(hour)
      expect(minuteOf(out), `at ${hour}`).toBe(hour * 60)
      expect(nightMinute(out, TOWN_CONFIG)).toBe(hour * 60)
      expect(isHome(after(out, 60)), `at ${hour}`).toBe(false)
    }
  })

  it("waits until it is day, if it would begin while it dawns", () => {
    const out = at(((DAY.dawn + 5) % MINUTES_PER_DAY) / 60)
    expect(minuteOf(out)).toBe(TOWN_CONFIG.newDay)
    expect(isHome(after(out, 60))).toBe(false)
  })

  it("goes on past midnight until it dawns, as ever", () => {
    expect(nightMinute(at(1), TOWN_CONFIG)).toBe(25 * 60)
    expect(isHome(after(at(3), 60))).toBe(false)
  })

  it("is one that a friend's window takes, and leads home", () => {
    const out = at(10)
    const sent = JSON.parse(JSON.stringify(out)) as unknown
    expect(stateOf(sent, innWorld)).toEqual(out)
    const loaded = inStreet(inStreet(out, door), door, "bob")
    const home = until(loaded, isHome)
    expect(stateOf(after(home, 200), innWorld)).not.toBeNull()
  })
})

it("finds what the inn uses up out there each night, though some was brought home", () => {
  const had = ["food", "water", "flour", "trophy"] as const
  const again = goOut(outside, { ...outside.town!, had })
  const lies = Object.values(again.town!.night!.lies).flat()
  for (const each of ["food", "water", "flour"] as const)
    expect(lies).toContain(each)
  expect(lies).not.toContain("trophy")
})

describe("coming home", () => {
  const packs = { ann: packOf(["money", "flour", "wood"]) }
  const loaded = inStreet(outside, door, "ann", packs)
  const home = until(loaded, isHome)

  it("has all of the backpack in the inn, once one is through the door", () => {
    expect(loaded.town!.stock.flour).toBe(0)
    expect(home.town!.stock).toMatchObject({ flour: 1, wood: 1 })
    expect(moneyOf(home)).toBeGreaterThan(moneyOf(loaded))
    expect(home.town!.night).toBeUndefined()
  })

  it("has what they fight with stay with them, for the next night too", () => {
    const { ann } = loaded.yard!.fighters
    const rounds = { cartridges: 3, shells: 5, nails: 0 }
    const armed = inStreet(outside, door, "ann", {
      ann: packOf(["shotgun", "tins"]),
    })
    const fighters = {
      ann: outfitted(
        { ...ann, ...door },
        { arms: ["shotgun"], bandages: 0 },
        rounds,
      ),
    }
    const back = until({ ...armed, yard: { ...armed.yard!, fighters } }, isHome)
    // With those that they went out with
    const { cartridges } = roundsOf(ann)
    const all = { ...rounds, cartridges: rounds.cartridges + cartridges }
    expect(back.town!.kept).toEqual({
      ann: { arms: ["shotgun"], rounds: all },
    })
    expect(back.town!.stock.shotgun).toBe(0)
    expect(back.town!.news!.brought).toContain("shotgun")
    expect(stateOf(back, innWorld)).not.toBeNull()
    const goingOut = (state: WholeState) =>
      until(
        withAt(atTime(state, DAY.opens + 10), innWorld.wayOut!),
        ({ yard }) => Boolean(yard),
      )
    const up = until(back, ({ players }) =>
      players.every(({ inBed }) => inBed === undefined),
    )
    const again = goingOut(up)
    expect(whatIn(again.town!.night!.packs.ann)).toEqual(["shotgun"])
    expect(roundsOf(again.yard!.fighters.ann)).toEqual(all)
    // What was theirs before is no news.
    const { packs } = again.town!.night!
    const home = until(inStreet(again, door, "ann", packs), isHome)
    expect(home.town!.news!.brought).toEqual([])
    expect(home.town!.kept!.ann.arms).toEqual(["shotgun"])
  })

  it("has them in bed, and then it is morning", () => {
    for (const player of home.players) {
      expect(player.inBed).toBeDefined()
      expect(isOnFloor(innWorld, player, CONFIG)).toBe(false)
    }
    const morning = until(home, ({ players }) =>
      players.every(({ inBed }) => inBed === undefined),
    )
    expect(minuteOf(morning)).toBeGreaterThanOrEqual(CONFIG.bedtime.wakeAt)
    expect(minuteOf(morning)).toBeLessThan(CONFIG.bedtime.wakeAt + 30)
    expect(morning.town!.meals).toEqual({})
  })

  it("loses the backpack for who is still out at dawn, and no money", () => {
    const late = atTime(
      inStreet(outside, { x: 90000, y: 55000 }, "ann", packs),
      0,
    )
    const out = {
      ...late,
      step: late.step + 18000 + Math.round((DAY.dawn * 18000) / 1440) - 30,
    }
    const back = until(out, isHome, {}, 60)
    expect(back.town!.stock).toEqual(outside.town!.stock)
    expect(moneyOf(back)).toBe(moneyOf(outside))
    expect(back.town!.news!.kind).toBe("dawn")
  })

  it("loses it for who is down, who wakes up in bed all the same", () => {
    const { ann } = loaded.yard!.fighters
    const down: WholeState = {
      ...loaded,
      yard: {
        ...loaded.yard!,
        fighters: {
          ann: { ...ann, hearts: 0, down: { since: loaded.step, helped: 0 } },
        },
      },
    }
    const back = until(down, isHome, {}, NIGHT.lost + 5)
    expect(back.town!.stock).toEqual(outside.town!.stock)
    expect(moneyOf(back)).toBe(moneyOf(outside))
    expect(back.town!.news!.kind).toBe("down")
    expect(back.players[0].inBed).toBeDefined()
  })

  it("waits for who is still up out there, and not for ever for who isn't", () => {
    const two = atTime(begun(["ann", "bob"]), DAY.opens + 10)
    const out = until(withAt(two, innWorld.wayOut!), ({ yard }) =>
      Boolean(yard),
    )
    const one = inStreet(out, door, "ann", {
      ann: packOf(["wood"]),
      bob: packOf(["flour"]),
    })
    expect(isHome(after(one, NIGHT.leaves + 20))).toBe(false)
    const { bob } = one.yard!.fighters
    const left: WholeState = {
      ...one,
      yard: {
        ...one.yard!,
        fighters: {
          ...one.yard!.fighters,
          bob: { ...bob, hearts: 0, down: { since: one.step, helped: 0 } },
        },
      },
    }
    expect(isHome(after(left, NIGHT.goesIn + 5))).toBe(false)
    const back = until(left, isHome, {}, NIGHT.leaves + 5)
    expect(back.town!.stock).toMatchObject({ wood: 1, flour: 0 })
  })

  it("brings in the baker, if they follow and aren't far", () => {
    const night = loaded.town!.night!
    const [near] = TOWN.home.starts
    const following = (place: typeof near) =>
      withTown(loaded, {
        night: {
          ...night,
          baker: { ...night.baker!, ...place, does: "follows" },
        },
      })
    expect(home.town!.baker).toBeUndefined()
    const both = until(following(near), isHome)
    expect(both.town!.baker).toBeDefined()
    // They come in from anywhere if one waits in the door for them.
    // At the other end of the lot, clear of the wing
    const away = { x: near.x + 9 * 3200, y: near.y - 6 * 3200 }
    const far = until(following(away), isHome)
    expect(far.town!.baker).toBeDefined()
  })
})

describe("the state of it", () => {
  it("is let in from a friend's window at any time", () => {
    const { ann } = outside.yard!.fighters
    const played = after(outside, 60, {
      ann: doing({ aim: ann.aim, fires: true }, { moveX: 1 }),
    })
    for (const state of [first, evening, outside, played]) {
      const sent = JSON.parse(JSON.stringify(state)) as unknown
      expect(sent).toStrictEqual(state)
      expect(stateOf(sent, innWorld)).not.toBeNull()
    }
  })

  it("isn't if any of it is wrong", () => {
    const { town } = outside
    for (const wrong of [
      { ...town, stock: { ...town!.stock, flour: -1 } },
      { ...town, owns: ["castle"] },
      ...[
        [{ what: "gold", x: 0, y: 0 }],
        // One over the other, and one over the edge
        [
          { what: "wood", x: 0, y: 0 },
          { what: "tins", x: 1, y: 0 },
        ],
        [{ what: "wood", x: 3, y: 0 }],
      ].map((ann) => ({ ...town, night: { ...town!.night, packs: { ann } } })),
      { ...town, more: 1 },
    ])
      expect(stateOf({ ...outside, town: wrong }, innWorld)).toBeNull()
    // Nobody is outside without a street, nor the other way round.
    expect(stateOf({ ...outside, yard: undefined }, innWorld)).toBeNull()
  })
})
