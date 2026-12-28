import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import { tick } from "@/src/game/sim/tick"
import { outdoorsLeft } from "@/src/outside/town/sim/clock"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { TOWN } from "@/src/outside/town/sim/theMap"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { middleOf } from "@/src/shared/sim/places"
import { dayOf, timeOf } from "@/src/sim/clock"
import { keysCarriedBy } from "@/src/sim/keys"
import { innWorld } from "@/src/sim/rooms"
import { isInStreet } from "@/src/sim/world"
import { after, atTime, begun, pressing, until, withAt, withTown } from "./days"
import { unhunted } from "../../outside/town/sim/field"

/*
 * One of two is out in the street while the other minds the inn, whichever of them it is: the
 * first of them is the host, and the second plays in a friend's window.
 */

const HOUR = 60
/** On the day after the first, as nothing is right that is before that has begun. */
const NOON = (24 + 12) * HOUR
const door = middleOf(TOWN.home.door)
/** In a house, where nobody comes and no minute runs. */
const house = TOWN.people.baker

const dayIn = (state: WholeState) =>
  dayOf(timeOf(state, TOWN_CONFIG), TOWN_CONFIG)
const sent = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), innWorld)
const isOut = (state: WholeState, id: string) =>
  state.yard?.fighters[id] !== undefined
const playerOf = ({ players }: WholeState, id: string) =>
  players.find((each) => each.id === id)!

/** With this of somebody in the street, and nobody about there. */
const withOut = (
  state: WholeState,
  id: string,
  more: Partial<Fighter>,
): WholeState => {
  const { fighters } = state.yard!
  return {
    ...withTown(state, { night: unhunted(state.town!.night!) }),
    yard: {
      ...{ ...state.yard!, foes: {} },
      fighters: { ...fighters, [id]: { ...fighters[id], ...more } },
    },
  }
}
/** In the inn's door out there, after having been away from it. */
const atDoor = (state: WholeState, id: string): WholeState => {
  const there = withOut(state, id, door)
  const night = there.town!.night!
  return withTown(there, {
    night: { ...night, leaves: { ...night.leaves, [id]: 0 } },
  })
}
const lying = { hearts: 0, down: { since: 0, helped: 0 } }

describe.each([
  ["ann", "bob"],
  ["bob", "ann"],
])("%s goes out, and %s minds the inn", (one, other) => {
  const noon = atTime(begun(["ann", "bob"]), NOON)
  const gone = after(withAt(noon, innWorld.wayOut!, one), 2)
  const inHouse = withOut(gone, one, house)

  it("goes at once, and alone", () => {
    expect(isOut(gone, one)).toBe(true)
    expect(isOut(gone, other)).toBe(false)
    expect(gone.town!.people[one].at).toBe("street")
    expect(gone.town!.people[other].at).toBe("inn")
    expect(sent(gone)).toEqual(gone)
  })

  it("has the other go on as ever, at the usual pace", () => {
    const walks = { [other]: { ...NO_INPUT, moveY: -1 as const } }
    const later = after(inHouse, 40, walks)
    expect(later.step).toBe(inHouse.step + 40)
    expect(playerOf(later, other).place).not.toEqual(
      playerOf(inHouse, other).place,
    )
    expect(playerOf(later, other).away).toBeUndefined()
    // Nobody stands in the inn for who isn't there.
    expect(playerOf(later, one).away).toBe(true)
    expect(sent(later)).toEqual(later)
  })

  it("has what they do in the street change nothing at the inn", () => {
    const acts: Inputs = { [one]: { ...pressing, moveX: 1 } }
    const { place } = playerOf(inHouse, one)
    expect(playerOf(after(inHouse, 20, acts), one).place).toEqual(place)
  })

  it("leaves what they had in hand for the other", () => {
    const [room] = Object.keys(noon.keys)
    const holds: WholeState = {
      ...noon,
      keys: { ...noon.keys, [room]: { kind: "player", id: one } },
    }
    expect(keysCarriedBy(holds.keys, one)).toEqual([room])
    const later = after(withAt(holds, innWorld.wayOut!, one), 4)
    expect(isOut(later, one)).toBe(true)
    expect(keysCarriedBy(later.keys, one)).toEqual([])
  })

  it("has it all still in hand if the other has left for good", () => {
    const [room] = Object.keys(noon.keys)
    const keys = {
      ...noon.keys,
      [room]: { kind: "player" as const, id: one },
    }
    const left = { [other]: { ...NO_INPUT, away: "forGood" as const } }
    const later = after(
      withAt({ ...noon, keys }, innWorld.wayOut!, one),
      4,
      left,
    )
    expect(isOut(later, one)).toBe(true)
    expect(keysCarriedBy(later.keys, one)).toEqual([room])
  })

  it("has the baker walk as ever while the other is in bed", () => {
    const evening = withTown(atTime(inHouse, (24 + 21) * 60), {
      residents: { baker: { since: 1, place: innWorld.wayOut!, thanked: [] } },
    })
    const inBed = {
      ...evening,
      players: evening.players.map((each) =>
        each.id === other ? { ...each, inBed: 1 } : each,
      ),
    }
    const [up, asleep] = [evening, inBed].map(
      (state) => after(state, 20).town!.residents.baker,
    )
    expect(asleep).toEqual(up)
  })

  describe("joined by the other", () => {
    const spent = after(withOut(gone, one, TOWN.home.starts[0]), 30)
    const both = after(withAt(spent, innWorld.wayOut!, other), 2)

    it("is on the same trip with them", () => {
      expect(isOut(both, one) && isOut(both, other)).toBe(true)
      expect(both.town!.today).toEqual(gone.town!.today)
      expect(both.town!.nights).toBe(gone.town!.nights)
      const [was, night] = [spent.town!.night!, both.town!.night!]
      for (const each of ["seed", "began", "lies"] as const)
        expect(night[each]).toEqual(was[each])
      expect(sent(both)).toEqual(both)
    })

    it("has given them a minute of their own", () => {
      const { night } = both.town!
      expect(outdoorsLeft(night!, one)).toBeLessThan(night!.outdoors[one])
      expect(outdoorsLeft(night!, other)).toBeGreaterThan(
        outdoorsLeft(night!, one),
      )
    })

    it("goes on out there once the other is home", () => {
      const home = until(
        withOut(atDoor(both, other), one, house),
        (state) => !isOut(state, other),
      )
      expect(isOut(home, one)).toBe(true)
      expect(home.town!.night!.seed).toBe(both.town!.night!.seed)
      expect(home.town!.today!.left).toBeUndefined()
      const last = until(atDoor(home, one), (state) => !isOut(state, one))
      expect(last.yard).toBeUndefined()
      expect(last.town!.night).toBeUndefined()
      expect(last.town!.today!.left).toBeDefined()
      for (const state of [home, last]) expect(sent(state)).toEqual(state)
    })
  })

  describe("home again", () => {
    const things = packOf(["wood", "tins"])
    const loaded = withTown(atDoor(gone, one), {
      night: { ...atDoor(gone, one).town!.night!, packs: { [one]: things } },
    })
    const there = playerOf(loaded, other).place
    const home = until(loaded, (state) => !isOut(state, one))

    it("stands in the lobby, and the other is where they were", () => {
      const { place, inBed } = playerOf(home, one)
      expect(isInStreet(innWorld, place)).toBe(false)
      expect(inBed).toBeUndefined()
      expect(playerOf(after(home, 1), one).away).toBeUndefined()
      expect(playerOf(home, other).place).toEqual(there)
      expect(sent(home)).toEqual(home)
    })

    it("still has what they brought, and is told of it alone", () => {
      expect(whatIn(home.town!.packs[one])).toEqual(["wood", "tins"])
      expect(innHas(home.town!, "wood")).toBe(innHas(gone.town!, "wood"))
      expect(home.town!.news![one].brought).toEqual(["wood", "tins"])
      expect(home.town!.news![other]).toBeUndefined()
      expect(after(home, 1).town!.news![one].meanwhile).toBeDefined()
    })

    it("can go out again, on the next trip", () => {
      const again = after(withAt(home, innWorld.wayOut!, one), 2)
      expect(isOut(again, one)).toBe(true)
      expect(again.town!.today!.trips).toBe(gone.town!.today!.trips + 1)
    })
  })

  it("keeps what the other has eaten for when they go out", () => {
    const meals = { ann: ["pancakes" as const], bob: ["pancakes" as const] }
    const fed = atDoor(withTown(gone, { meals }), one)
    const home = until(fed, (state) => !isOut(state, one))
    expect(home.town!.meals).toEqual({ [other]: ["pancakes"] })
  })

  it("isn't held up by the other, who sleeps off a fall", () => {
    const sleepsUntil = noon.step + 1000
    const asleep: WholeState = {
      ...noon,
      players: noon.players.map((each) =>
        each.id === other ? { ...each, inBed: dayIn(noon), sleepsUntil } : each,
      ),
    }
    const state = after(withAt(asleep, innWorld.wayOut!, one), 2)
    expect(isOut(state, one)).toBe(true)
    expect(playerOf(state, other).sleepsUntil).toBe(sleepsUntil)
  })

  it("has no hours go by at once while the other sleeps or rests", () => {
    const late = (24 + 24 + 1) * HOUR
    const night = withOut(
      goOut(atTime(noon, late), noon.town!, false, [one]),
      one,
      {
        ...house,
      },
    )
    // The small hours are of the day before.
    const day = dayIn(night)
    const asleep: WholeState = {
      ...night,
      players: night.players.map((each) =>
        each.id === other ? { ...each, inBed: day } : each,
      ),
    }
    const next = tick(innWorld, asleep, {})
    expect(next.step).toBe(asleep.step + 1)
    // It isn't the night yet that nobody gets up in.
    const up = tick(innWorld, asleep, { [other]: pressing })
    expect(playerOf(up, other).inBed).toBeUndefined()
    const rests = withTown(inHouse, { rests: [other] })
    expect(tick(innWorld, rests, {}).step).toBe(rests.step + 1)
    // Both at home, they do.
    const { yard: _, ...rest } = asleep
    void _
    const { night: __, ...town } = asleep.town!
    void __
    const home: WholeState = {
      ...rest,
      town: { ...town, people: noon.town!.people },
      players: asleep.players.map((each) => ({ ...each, inBed: day })),
    }
    expect(tick(innWorld, home, {}).step).toBeGreaterThan(home.step + 1)
  })

  it("is brought in with their things if they are gone for good", () => {
    const things = { [one]: packOf(["wood"]) }
    const night = { ...inHouse.town!.night!, packs: things }
    // It is put away a step later, for the other to have it.
    const left = after(withTown(inHouse, { night }), 2, {
      [one]: { ...NO_INPUT, away: "forGood" },
    })
    expect(isOut(left, one)).toBe(false)
    expect(left.town!.night).toBeUndefined()
    expect(innHas(left.town!, "wood")).toBe(innHas(gone.town!, "wood") + 1)
    expect(sent(left)).toEqual(left)
  })

  it("stays out there if only their window is gone for a moment", () => {
    const away = { [one]: { ...NO_INPUT, away: "briefly" as const } }
    const later = after(inHouse, 20, away)
    expect(later.yard!.fighters[one].away).toBe(true)
    expect(after(later, 2).yard!.fighters[one].away).toBeUndefined()
  })

  it("goes on if the friend at the inn is gone, for a moment or for good", () => {
    for (const away of ["briefly", "forGood"] as const) {
      const later = after(inHouse, 20, { [other]: { ...NO_INPUT, away } })
      expect(isOut(later, one)).toBe(true)
      expect(playerOf(later, other).away).toBe(true)
      expect(later.step).toBe(inHouse.step + 20)
    }
  })

  it("is brought in at dawn, with the other left where they are", () => {
    const at = (24 + DAY.dawn / HOUR) * HOUR - 1
    const dawns = withOut(
      goOut(atTime(noon, at), noon.town!, false, [one]),
      one,
      {
        ...house,
      },
    )
    const place = playerOf(dawns, other).place
    const home = until(dawns, (state) => !isOut(state, one), {}, 100)
    expect(home.town!.news![one].kind).toBe("dawn")
    expect(playerOf(home, one).inBed).toBeDefined()
    expect(playerOf(home, other).place).toEqual(place)
  })

  it("takes longer to go in only if that leaves somebody with nobody", () => {
    const steps = (state: WholeState) => {
      let many = 0
      until(state, (now) => ((many += 1), !isOut(now, one)), {}, 200)
      return many
    }
    const both = goOut(gone, gone.town!, false, [other])
    const short = steps(atDoor(withOut(both, other, house), one))
    expect(short).toBeLessThan(NIGHT.goesIn + 5)
    const long = steps(
      atDoor(withOut(both, other, { ...house, ...lying }), one),
    )
    expect(long).toBeGreaterThan(short + NIGHT.leaves / 2)
  })
})

it("lets both go through the door in one step, each with their own things", () => {
  const noon = atTime(begun(["ann", "bob"]), NOON)
  const both = after(withAt(noon, innWorld.wayOut!), 2)
  const night = {
    ...atDoor(atDoor(both, "ann"), "bob").town!.night!,
    packs: { ann: packOf(["wood"]), bob: packOf(["metal"]) },
  }
  const there = withTown(atDoor(atDoor(both, "ann"), "bob"), { night })
  const home = until(there, ({ yard }) => !yard)
  expect(home.town!.packs).toEqual(night.packs)
  const [ann, bob] = home.players
  expect(ann.place).not.toEqual(bob.place)
  expect(sent(home)).toEqual(home)
})
