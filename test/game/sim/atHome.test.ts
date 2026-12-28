import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { packOf } from "@/src/outside/town/sim/packing"
import type { WholeState } from "@/src/game/sim/state"
import type { Guest } from "@/src/sim/state"
import { actOf, placeOfTalker, waresAt } from "@/src/game/sim/acts"
import { withHousemates } from "@/src/game/sim/residents"
import {
  BREAD,
  RECOVERY,
  WARE_ROWS,
  WARES,
  type WareId,
} from "@/src/outside/town/sim/gives"
import { interactionsOf } from "@/src/sim/interaction"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { goOut } from "@/src/game/sim/leaving"
import { clockOf } from "@/src/outside/town/sim/clock"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { DAY } from "@/src/outside/town/sim/hours"
import { bakesAt, besideBeds, lobbySeats } from "@/src/game/sim/places"
import type { LineId } from "@/src/outside/town/sim/lines"
import { findRoom, placeOf, type Place } from "@/src/sim/world"
import {
  after,
  begun,
  livingHere,
  minuteOf,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

const first = begun()
const press = { ann: pressing }
const besideThem = (state: WholeState, who: string) =>
  withAt(state, placeOfTalker(state, who)!)
/** All that they have to say, heard to its end. */
const heardOut = (state: WholeState, who: string): WholeState => {
  let now = after(besideThem(state, who), 1, press)
  for (let i = 0; i < 6 && now.town!.talks.ann; i += 1)
    now = after(now, 1, press)
  return now
}
const lineOfAnn = (state: WholeState): LineId | undefined =>
  state.town!.talks.ann?.line

const patient = first.town!.patient!.id
const teller = first.town!.teller!
const guestOf = (state: WholeState, id: string) =>
  state.guests.find((each) => each.id === id)
const today = (state: WholeState) => dayOf(timeOf(state, CONFIG), CONFIG)

/** A few days with the baker at home, and the medicine, of which each is only looked at. */
const bakesHere = { baker: { place: bakesAt(innWorld, CONFIG)! } }
const withBaker = withTown(livingHere(first, bakesHere), {
  stock: { ...first.town!.stock, medicine: 1, flour: 2 },
})

describe("an afternoon at the inn", () => {
  it("begins with somebody hurt in their bed, who stays there and says what they need", () => {
    const later = after(first, 600)
    expect(guestOf(later, patient)!.place).toEqual(
      guestOf(first, patient)!.place,
    )
    const asked = after(besideThem(later, patient), 1, press)
    expect(lineOfAnn(asked)).toBe("patientAsks")
    expect(asked.town!.heard).toContain("medicine")
    const heard = heardOut(later, patient)
    expect(heard.town!.talks).toEqual({})
    expect(lineOfAnn(after(heard, 1, press))).toBe("patientWaits")
  })

  it("has somebody in the lobby who tells of the armorer, and only once", () => {
    const at = placeOfTalker(first, teller)!
    expect(lobbySeats(innWorld).map(({ down }) => down)).toContainEqual(at)
    const heard = heardOut(first, teller)
    expect(heard.town!.heard).toEqual(["armorer"])
    expect(heard.town!.teller).toBeUndefined()
    expect(actOf(innWorld, heard, heard.players[0], CONFIG)?.kind).not.toBe(
      "talk",
    )
  })

  it("has nobody at the phone who has to stay where they are", () => {
    for (const seed of [1, 2, 3, 4]) {
      const first = begun(["ann"], seed)
      const { patient, teller } = first.town!
      const calls = [patient!.id, teller!].map((by) => ({
        ...{ by, what: "towels", at: timeOf(first, CONFIG) + 1 },
      })) as unknown as WholeState["phone"]["calls"]
      let state: WholeState = { ...first, phone: { ...first.phone, calls } }
      for (let i = 0; i < 5; i += 1) {
        state = after(state, 20)
        expect(state.phone.rings).toBeUndefined()
        expect(stateOf(state, innWorld)).not.toBeNull()
      }
    }
  })

  it("ends a talk with who walks off", () => {
    const talking = after(besideThem(first, teller), 1, press)
    expect(lineOfAnn(talking)).toBeDefined()
    const away = after(withAt(talking, innWorld.wayOut!), 1)
    expect(away.town!.talks).toEqual({})
  })

  it("goes by faster for who has a rest in bed, but only until the evening", () => {
    const rested = after(withAt(first, besideBeds(innWorld)[0]), 1, press)
    expect(rested.town!.rests).toEqual(["ann"])
    const evening = until(
      rested,
      ({ town }) => town!.rests.length === 0,
      {},
      200,
    )
    expect(minuteOf(evening)).toBeGreaterThanOrEqual(DAY.rests)
    expect(minuteOf(evening)).toBeLessThan(DAY.evening)
    const up = after(rested, 1, { ann: { ...pressing, moveX: 1 } })
    expect(up.town!.rests).toEqual([])
  })
})

describe("who was hurt", () => {
  const given = heardOut(withBaker, patient)

  it("gets the medicine, and is better each day, and up in the end", () => {
    expect(given.town!.stock.medicine).toBe(0)
    expect(given.town!.patient!.since).toBe(today(given))
    const later = (days: number): WholeState => ({
      ...withTown(given, {
        patient: { id: patient, since: today(given) - days },
      }),
    })
    const next = after(later(1), 2)
    expect(guestOf(next, patient)!.doing).toBe("working")
    const up = after(later(RECOVERY.days), 2)
    const place = guestOf(up, patient)!.place
    expect(findRoom(innWorld, place)).toBe(findRoom(innWorld, innWorld.desk))
    const paid = after(besideThem(up, patient), 1, press)
    expect(lineOfAnn(paid)).toBe("patientUp")
    expect(moneyOf(paid) - moneyOf(up)).toBe(RECOVERY.pays)
    for (const state of [given, next, up, paid])
      expect(stateOf(state, innWorld)).not.toBeNull()
  })

  it("gets it out of the backpack of who comes with it, if there is some", () => {
    const has = withTown(withBaker, { packs: { ann: packOf(["medicine"]) } })
    const own = heardOut(has, patient).town!
    expect(own.packs.ann).toEqual([])
    expect(own.stock.medicine).toBe(1)
    expect(own.patient!.since).toBeDefined()
    const stock = { ...first.town!.stock, medicine: 0 }
    const other = withTown(has, { stock, packs: { bob: packOf(["medicine"]) } })
    expect(heardOut(other, patient).town!.patient!.since).toBeUndefined()
  })
})

describe("the armorer at home", () => {
  const withArmorer = withTown(first, {
    residents: {
      armorer: {
        ...{ since: 0, thanked: [] },
        place: lobbySeats(innWorld).at(-1)!.beside,
      },
    },
  })

  it("is the first who is found out there, and the baker the next", () => {
    const outside = (state: WholeState) =>
      goOut(state, state.town!).town!.night!.captive?.who
    expect(outside(first)).toBe("armorer")
    expect(outside(withArmorer)).toBe("baker")
  })

  it("tells of the baker, once he has said his thanks", () => {
    const thanked = heardOut(withArmorer, "armorer")
    expect(thanked.town!.residents.armorer!.thanked).toEqual(["ann"])
    expect(thanked.town!.heard).toEqual([])
    const told = heardOut(thanked, "armorer")
    expect(told.town!.heard).toEqual(["baker"])
    expect(lineOfAnn(after(besideThem(told, "armorer"), 1, press))).toBe(
      "armorerHasNoRoom",
    )
  })

  it("stays where he is while somebody talks to him", () => {
    const talking = after(besideThem(withArmorer, "armorer"), 1, press)
    const { armorer } = talking.town!.residents
    expect(after(talking, 40).town!.residents.armorer).toEqual(armorer)
  })

  it("sits in the lobby as long as he has no room", () => {
    const later = until(
      withArmorer,
      ({ town }) => town!.residents.armorer!.seat !== undefined,
    )
    const seat = lobbySeats(innWorld).find(
      ({ id }) => id === later.town!.residents.armorer!.seat,
    )!
    const down = until(
      later,
      ({ town }) => farBetween(town!.residents.armorer!.place, seat.down) === 0,
    )
    expect(after(down, 200).town!.residents).toEqual(down.town!.residents)
    expect(stateOf(down, innWorld)).not.toBeNull()
  })

  it("leaves nobody to tell of him", () => {
    const { teller } = after(withArmorer, 1).town!
    expect(teller).toBeUndefined()
  })
})

describe("the baker at home", () => {
  it("is seen among the guests, and thanks who freed them, and then has news", () => {
    const seen = withHousemates(innWorld, withBaker)
    expect(seen.guests.map(({ id }) => id)).toContain("baker")
    expect(withHousemates(innWorld, first)).toBe(first)
    const thanked = heardOut(withBaker, "baker")
    expect(thanked.town!.residents.baker!.thanked).toEqual(["ann"])
    expect(lineOfAnn(after(besideThem(thanked, "baker"), 1, press))).toBe(
      "bakerTells",
    )
    expect(heardOut(thanked, "baker").town!.heard).toContain("villa")
  })

  it("says that there is nothing to bake in, as long as there isn't", () => {
    const said = (state: WholeState) =>
      lineOfAnn(after(besideThem(state, "baker"), 1, press))
    const seat = lobbySeats(innWorld).at(-1)!
    const baker = { seat: seat.id, place: seat.beside, thanked: ["ann"] }
    const inLobby = (state: WholeState) =>
      withTown(livingHere(state, { baker }), { heard: ["villa"] })
    expect(said(inLobby(begun(["ann"], 5, false)))).toBe("bakerHasNoOven")
    expect(said(inLobby(first))).toBe("bakerRests")
  })

  it("has a day of their own: at work, and in a seat of the lobby", () => {
    const works = bakesAt(innWorld, CONFIG)!
    let now = withBaker
    const rooms = new Set<string>()
    for (let i = 0; i < 40; i += 1) {
      now = after(now, 100)
      rooms.add(findRoom(innWorld, now.town!.residents.baker!.place)!)
      expect(stateOf(now, innWorld)).not.toBeNull()
    }
    expect(rooms).toContain(findRoom(innWorld, works))
    expect(rooms).toContain(findRoom(innWorld, innWorld.desk))
  })

  it("bakes bread that guests order, and pay for once it is brought", () => {
    // What they brought with them is for the first day.
    const baked = after(withBaker, 1)
    expect(baked.town!.bread!.loaves).toBe(BREAD.loaves)
    const wanted = until(
      // Who sits in the lobby has told what they had to tell.
      withTown(baked, { teller: undefined }),
      ({ town }) => town!.bread!.wanted.length > 0,
      {},
      3000,
    )
    const [{ guest }] = wanted.town!.bread!.wanted
    const thanked = withTown(wanted, {
      residents: {
        baker: { ...wanted.town!.residents.baker!, thanked: ["ann"] },
      },
      heard: ["villa"],
    })
    const has = after(withAt(thanked, bakesAt(innWorld, CONFIG)!), 1, press)
    expect(has.town!.carries).toEqual(["ann"])
    expect(has.town!.bread!.loaves).toBe(BREAD.loaves - 1)
    const brought = after(besideThem(has, guest), 1, press)
    expect(brought.town!.carries).toEqual([])
    expect(brought.town!.bread!.wanted).toEqual([])
    expect(moneyOf(brought) - moneyOf(has)).toBe(BREAD.price)
  })

  it("needs flour for every day after the first", () => {
    const yesterday = {
      ...{ day: today(first) - 1, loaves: 0, wanted: [], had: [] },
    }
    const next = after(withTown(withBaker, { bread: yesterday }), 1).town!
    expect(next.bread!.loaves).toBe(BREAD.loaves)
    expect(next.stock.flour).toBe(1)
    const none = withTown(withBaker, {
      ...{ bread: yesterday, stock: first.town!.stock },
    })
    expect(after(none, 1).town!.bread!.loaves).toBe(0)
  })
})

describe("getting ready", () => {
  const both = begun(["ann", "bob"])
  const rich: WholeState = withTown(
    { ...first, takenBefore: first.takenBefore + 1000 },
    { stock: { ...first.town!.stock, wood: 5, metal: 5 } },
  )
  const hung = waresAt(innWorld, CONFIG)

  it("is by the front door, for money and what was brought home", () => {
    for (const { ware, place } of hung) {
      const before = withAt(rich, place)
      const bought = after(before, 1, press)
      expect(bought.town!.owns).toEqual([ware])
      expect(moneyOf(before) - moneyOf(bought)).toBe(WARES[ware].price)
      const poor = withTown(before, { stock: first.town!.stock })
      expect(after(poor, 1, press).town!.owns).toEqual([])
    }
    expect(hung).toHaveLength(WARE_ROWS.length)
  })

  const buysAt = (state: WholeState) => {
    const act = actOf(innWorld, state, state.players[0], CONFIG)
    return act?.kind === "buy" ? act.ware : undefined
  }
  /** Where one can stand and make the filter. */
  const { place: byFilter } = hung.find(({ ware }) => ware === "filter")!
  const aroundFilter = [-8, -6, -4, -2, 0, 2, 4, 6, 8]
    .flatMap((dx, _, all) => all.map((dy) => [dx, dy]))
    .map(([dx, dy]) => ({
      x: byFilter.x + (dx * CONFIG.unitsPerTile) / 5,
      y: byFilter.y + (dy * CONFIG.unitsPerTile) / 5,
    }))
    .filter((each) => buysAt(withAt(first, each)) === "filter")

  it("hangs all of it by the front door, nearer than any seat", () => {
    const room = findRoom(innWorld, innWorld.desk)!
    const door = placeOf(innWorld.rooms, { room, marker: "front-door" })
    const [seat] = lobbySeats(innWorld)
      .map(({ down }) => farBetween(down, door))
      .toSorted((one, other) => one - other)
    for (const { place } of hung)
      expect(farBetween(place, door)).toBeLessThan(0.6 * seat)
  })

  it("has the nearest thing where two are in reach", () => {
    for (const one of hung)
      for (const other of hung) {
        const between = {
          x: Math.round(0.55 * one.place.x + 0.45 * other.place.x),
          y: Math.round(0.55 * one.place.y + 0.45 * other.place.y),
        }
        expect([one.ware, undefined]).toContain(buysAt(withAt(first, between)))
      }
  })

  it("leaves E as it was for who sits in the lobby, where the filter is made", () => {
    const tapOf = (guest: Guest, place: Place, down: Place) => {
      const guests = [{ ...guest, place: down }]
      // Without Sally, who may be about in the lobby
      const { here: _, ...maid } = first.maid
      void _
      const there = { ...withAt(first, place), guests, maid }
      return interactionsOf(innWorld, there, there.players[0], CONFIG).tap
    }
    const [{ beside, down }] = lobbySeats(innWorld)
    // One who has nothing to ask for, and is only greeted
    const someone = first.guests.find(
      (guest) => tapOf(guest, beside, down)?.kind === "greet",
    )!
    const downs = lobbySeats(innWorld).map(({ down }) => down)
    expect(someone).toBeDefined()
    expect(aroundFilter.length).toBeGreaterThan(5)
    for (const place of aroundFilter)
      for (const down of downs) expect(tapOf(someone, place, down)).toBeFalsy()
  })

  it("has a filter that is made of scrap metal, and costs no money", () => {
    const { place } = hung.find(({ ware }) => ware === "filter")!
    const { metal } = WARES.filter.needs
    const withMetal = (many: number) =>
      withTown(withAt(first, place), {
        stock: { ...first.town!.stock, metal: many },
      })
    const penniless = {
      ...withMetal(metal),
      takenBefore: first.takenBefore - moneyOf(first),
    }
    expect(moneyOf(penniless)).toBe(0)
    const made = after(penniless, 1, press)
    expect(made.town!.owns).toEqual(["filter"])
    expect(made.town!.stock.metal).toBe(0)
    expect(after(withMetal(metal - 1), 1, press).town!.owns).toEqual([])
  })

  it("has the first of each row that the inn hasn't got yet", () => {
    const all = WARE_ROWS.flat()
    const owns = WARE_ROWS.map(([first]) => first)
    for (const { ware } of waresAt(innWorld, CONFIG, owns))
      expect(owns).not.toContain(ware)
    expect(waresAt(innWorld, CONFIG, all)).toEqual([])
  })

  it("takes all along who go out", () => {
    const clocks = (owns: readonly WareId[]) => {
      const { town, yard } = goOut(both, { ...both.town!, owns })
      return ["ann", "bob"].map(
        (id) => clockOf(TOWN, { yard: yard!, night: town!.night! }, id)!.left,
      )
    }
    const { most } = NIGHT.clock
    expect(clocks([])).toEqual([most, most])
    const { outdoors } = WARES.filter
    expect(clocks(["filter"])).toEqual([outdoors, outdoors])
  })
})

it("has a hot dinner lift those who are held for a day too, and no longer", () => {
  const now = Math.floor(timeOf(first, CONFIG))
  const ate = (ago: number): WholeState => ({
    ...first,
    dinner: { from: now - ago, until: now - ago + 1 },
    guests: first.guests.map((guest) => ({ ...guest, dined: now - ago })),
  })
  const { liftsFor } = CONFIG.dinner
  for (const id of [patient, teller]) {
    expect(guestOf(after(ate(60), 2), id)!.dined).toBe(now - 60)
    expect(guestOf(after(ate(liftsFor + 60), 2), id)!.dined).toBeUndefined()
  }
})
