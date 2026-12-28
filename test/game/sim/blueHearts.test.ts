import { describe, expect, it } from "vitest"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { MADE_BY_ARMORER, MENDS, WARES } from "@/src/outside/town/sim/gives"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { wayToDesk } from "@/src/sim/beds"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import {
  after,
  atTime,
  begun,
  livingHere,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* The blue heart: the armorer's thanks, which is broken in the street, and which only he can mend. */

const HOUR = 60
const HEARD = ["armorer", "baker", "villa"] as const
const sent = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), innWorld)
const press = (state: WholeState) => after(state, 1, { ann: pressing })
const besideHim = (state: WholeState) =>
  withAt(state, state.town!.residents.armorer!.place, "ann")
const actIn = (state: WholeState) =>
  actOf(innWorld, state, state.players[0], CONFIG)
/** With the blue heart of ann whole or broken, or without any. */
const withBlue = (state: WholeState, blue?: number): WholeState => {
  const { people } = state.town!
  const { blue: _, ...ann } = people.ann
  void _
  return withTown(state, {
    people: { ...people, ann: { ...ann, ...(blue !== undefined && { blue }) } },
  })
}

describe.each([[["ann"]], [["ann", "bob"]]])(
  "the blue heart of %j",
  (players) => {
    const living = (hasRooms: boolean) =>
      besideHim(
        withTown(
          livingHere(
            atTime(begun(players), 14 * HOUR),
            { armorer: { thanked: players } },
            hasRooms,
          ),
          { heard: HEARD },
        ),
      )
    const home = living(true)
    const rich = { ...home, takenBefore: home.takenBefore + 1000 }

    it("is his thanks to each of them, once he has a room", () => {
      expect(actIn(living(false))).toMatchObject({ line: "armorerHasNoRoom" })
      expect(actIn(home)).toMatchObject({ line: "armorerPlate" })
      const given = press(home)
      expect(given.town!.people.ann.blue).toBe(1)
      expect(moneyOf(given)).toBe(moneyOf(home))
      if (players.length > 1)
        expect(given.town!.people.bob.blue).toBeUndefined()
      expect(sent(given)).toEqual(given)
      const later = besideHim(withTown(given, { talks: {} }))
      expect(actIn(later)).not.toMatchObject({ line: "armorerPlate" })
    })

    it("goes out with them, and comes home as broken as it was out there", () => {
      const whole = after(withBlue(home, 1), 1)
      const out = goOut(whole, whole.town!)
      expect(out.yard!.fighters.ann.blue).toEqual({ left: 1, most: 1 })
      expect(sent(out)).toEqual(out)
      const { fighters } = out.yard!
      const down = { since: out.step, helped: 0 }
      const fallen: WholeState = {
        ...out,
        yard: {
          ...out.yard!,
          fighters: Object.fromEntries(
            Object.entries(fighters).map(([id, each]) => [
              id,
              {
                ...{ ...each, hearts: 0, down },
                ...(each.blue && { blue: { ...each.blue, left: 0 } }),
              },
            ]),
          ),
        },
      }
      const back = until(fallen, ({ yard }) => !yard, {}, NIGHT.lost + 5)
      expect(back.town!.people.ann).toMatchObject({ at: "inn", blue: 0 })
      // Nor does a night's sleep mend it.
      const next = after(atTime(back, (24 + 9) * HOUR), 5)
      expect(next.town!.people.ann.blue).toBe(0)
    })

    it("is mended by him for money, by day", () => {
      const broken = withBlue(rich, 0)
      expect(actIn(broken)).toEqual({ kind: "mend", who: "armorer", can: true })
      const mended = press(broken)
      expect(mended.town!.people.ann.blue).toBe(1)
      expect(moneyOf(mended)).toBe(moneyOf(broken) - MENDS)
      expect(mended.town!.talks.ann?.line).toBe("armorerMends")
      expect(sent(mended)).toEqual(mended)
      expect(actIn(withBlue(rich, 1))?.kind).not.toBe("mend")
    })

    it("isn't mended without the money, nor at night, nor by who is hungry", () => {
      const takenBefore = home.takenBefore - moneyOf(home) + MENDS - 1
      const poor = withBlue({ ...home, takenBefore }, 0)
      expect(actIn(poor)).toMatchObject({ kind: "mend", can: false })
      expect(press(poor).town!.people.ann.blue).toBe(0)
      const evening = withBlue(atTime(rich, 21 * HOUR), 0)
      expect(actIn(evening)?.kind).not.toBe("mend")
      const armorer = {
        ...rich.town!.residents.armorer!,
        hungry: true,
      } as const
      const hungry = withBlue(withTown(rich, { residents: { armorer } }), 0)
      expect(actIn(hungry)).toMatchObject({ line: "armorerIsHungry" })
    })

    describe("and what he makes later on", () => {
      const [ware] = MADE_BY_ARMORER
      const { price, needs } = WARES[ware]
      /** At his work, with what it costs in the chest. */
      const chest = packOf(Array.from({ length: needs.metal }, () => "metal"))
      const atWork = until(
        withTown(withBlue(rich, 1), { chest }),
        (state) => {
          const { place } = state.town!.residents.armorer!
          const desk = wayToDesk(innWorld, Object.keys(state.livedIn!)[0])!.down
          return place.x === desk.x && place.y === desk.y
        },
        {},
        3000,
      )
      const there = besideHim(atWork)

      it("is one more for all who have one, for money and scrap metal", () => {
        expect(actIn(there)).toEqual({ kind: "buy", ware, can: true })
        const has = press(there)
        expect(has.town!.owns).toEqual([ware])
        expect(has.town!.people.ann.blue).toBe(2)
        if (players.length > 1)
          expect(has.town!.people.bob.blue).toBeUndefined()
        expect(moneyOf(has)).toBe(moneyOf(there) - price)
        expect(whatIn(has.town!.chest)).toEqual([])
        expect(sent(has)).toEqual(has)
        expect(actIn(besideHim(has))?.kind).not.toBe("buy")
        const out = goOut(has, has.town!)
        expect(out.yard!.fighters.ann.blue).toEqual({ left: 2, most: 2 })
        // Both broken, he mends one after the other.
        const once = press(besideHim(withBlue(has, 0)))
        expect(once.town!.people.ann.blue).toBe(1)
        expect(moneyOf(once)).toBe(moneyOf(has) - MENDS)
      })

      it("isn't made without all of it, nor away from his work", () => {
        const poor = withTown(there, { chest: [] })
        expect(actIn(poor)).toMatchObject({ kind: "buy", can: false })
        expect(press(poor).town!.owns).toEqual([])
        expect(actIn(withTown(rich, { chest }))?.kind).not.toBe("buy")
      })
    })

    it("is on the screen at the inn too, and he remarks on a broken one", () => {
      const hudOf = (state: WholeState) => homeHudOf(innWorld, state, "ann")!
      expect(hudOf(home).hearts).toBeNull()
      expect(hudOf(withBlue(home, 1))).toMatchObject({
        hearts: { blue: { left: 1, most: 1 } },
        seesBroken: null,
      })
      expect(hudOf(withBlue(home, 0))).toMatchObject({
        hearts: { blue: { left: 0, most: 1 } },
        seesBroken: "armorer",
      })
    })
  },
)
