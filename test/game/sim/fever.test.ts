import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { drawnFor } from "@/src/game/sim/events/draw"
import { EVENT_LINES } from "@/src/game/sim/events/lines"
import { FEVER } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { lateFever } from "@/src/game/sim/feverTryOut"
import { heldIn } from "@/src/game/sim/held"
import { goOut } from "@/src/game/sim/leaving"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { PORTIONS, portionsOf, withFewer } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { bedOf } from "@/src/sim/beds"
import { stepsIn, timeOf, todayOf } from "@/src/sim/clock"
import { packOf } from "@/src/outside/town/sim/packing"
import { innWorld } from "@/src/sim/rooms"
import { findRoom } from "@/src/sim/world"
import { moneyOf } from "@/src/sim/money"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import {
  after,
  atTime,
  begun,
  hidden,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* A guest who falls ill, and has to have medicine by the next evening. */

const feverOf = (state: WholeState) => state.town?.events?.fever
const illIn = (state: WholeState, who = feverOf(state)!.who) =>
  state.guests.find(({ id }) => id === who)!

const before = eventInTown(innWorld, {
  ...{ seed: 5, players: ["ann"], event: "fever" },
})
const begins = until(before, (state) => feverOf(state) !== undefined)
const lies = until(begins, (state) => feverOf(state)!.does === "lies")

describe("the day somebody falls ill", () => {
  const dueOn = (state: WholeState, day: number) =>
    drawnFor(state, day, CONFIG).due.map(({ id }) => id)
  const seeds = Array.from({ length: 20 }, (_, i): WholeState => {
    const state = begun()
    return {
      ...state,
      troubles: {
        ...state.troubles,
        random: Math.imul(i + 1, 2654435761) >>> 0,
        seen: [],
      },
    }
  })

  it("is the third, whatever else might have come", () => {
    for (const state of seeds) {
      expect(dueOn(state, FEVER.fromDay - 1)).not.toContain("fever")
      expect(dueOn(state, FEVER.fromDay)).toEqual(["fever"])
    }
  })

  it("is the next one if nobody could that day, and only once", () => {
    const [state] = seeds
    expect(dueOn(state, FEVER.fromDay + 1)).toEqual(["fever"])
    const nobody = { ...before, guests: [] }
    const { at } = before.troubles.due[0]
    const later = until(nobody, (state) => timeOf(state, CONFIG) > at + 1)
    expect(feverOf(later)).toBeUndefined()
    expect(dueOn(later, FEVER.fromDay + 1)).toEqual(["fever"])
    expect(todayOf(begins, CONFIG)).toBe(begins.town!.fevered)
    for (let day = 1; day < FEVER.apart; day += 1)
      expect(dueOn(begins, begins.town!.fevered! + day)).not.toContain("fever")
  })

  it("may come again much later, but is one of many then", () => {
    const again = seeds.map(({ troubles }) => {
      const state = withTown({ ...begun(), troubles }, { fevered: 0 })
      return dueOn(state, FEVER.apart + 1).includes("fever")
    })
    expect(again).toContain(true)
    expect(again.filter(Boolean).length).toBeLessThan(again.length / 3)
  })
})

describe("a guest who falls ill", () => {
  it("is one who stays there, and does nothing else for the town", () => {
    const who = illIn(begins)
    expect(before.guests.map(({ id }) => id)).toContain(who.id)
    expect(who.room).not.toBeNull()
    expect(heldIn(before.town!)).not.toContain(who.id)
    expect(heldIn(begins.town!)).toContain(who.id)
  })

  it("goes to their bed and stays in it", () => {
    const who = illIn(lies)
    expect(who.ill).toBe(true)
    expect(findRoom(innWorld, who.place)).toBe(who.room)
    const bed = bedOf(innWorld, who.room!)!
    expect(who.place.x).toBeGreaterThan(bed.x)
    expect(who.place.x).toBeLessThan(bed.x + bed.width)
    const later = after(lies, 400)
    expect(illIn(later).place).toEqual(who.place)
    expect(illIn(later).ill).toBe(true)
  })

  it("is a right state all the while", () => {
    for (const state of [begins, lies])
      expect(stateOf(state, innWorld)).not.toBeNull()
  })
})

const press = { ann: pressing }
const besideThem = (state: WholeState, who?: string) =>
  withAt(state, illIn(state, who).place)
/** What they say to Ann, who has come to them. */
const lineOf = (state: WholeState) => state.town?.events?.talks?.ann?.line
const asked = (state: WholeState) => after(besideThem(state), 1, press)
/** After all of it, but no more. */
const heardOut = (state: WholeState): WholeState => {
  let now = asked(state)
  for (let i = 0; i < 9 && lineOf(now); i += 1) now = after(now, 1, press)
  return now
}
const having = (state: WholeState, what: "medicine" | "water", many = 1) =>
  withTown(state, { stock: { ...state.town!.stock, [what]: many } })
const stockOf = (state: WholeState) => state.town!.stock
const waterIn = (state: WholeState) => portionsOf(state.town!, "water")
/** That hour, so many days after they fell ill. */
const daysLater = (state: WholeState, days: number, minute: number) =>
  atTime(state, days * MINUTES_PER_DAY + minute)

const dry: WholeState = {
  ...lies,
  town: withFewer(lies.town!, portionsOf(lies.town!, "water"), "water"),
}
const known = heardOut(dry)
const { who } = feverOf(lies)!

describe("somebody who lies ill", () => {
  it("says what they need and where it is, and then only waits", () => {
    expect(lineOf(asked(dry))).toBe("feverAsks")
    expect(feverOf(dry)!.isTold).toBeUndefined()
    expect(feverOf(known)!.isTold).toBe(true)
    expect(lineOf(asked(known))).toBe("feverWaits")
    expect(stateOf(known, innWorld)).not.toBeNull()
  })

  it("says so first, also to who has medicine with them already", () => {
    const has = having(dry, "medicine")
    expect(lineOf(asked(has))).toBe("feverAsks")
    expect(lineOf(asked(heardOut(has)))).toBe("feverGets")
  })

  it("can have a glass of water once, a portion of what there is, which buys some hours", () => {
    const thirsty = having(known, "water", 2)
    expect(lineOf(asked(thirsty))).toBe("feverThirsts")
    const drunk = heardOut(thirsty)
    expect(waterIn(drunk)).toBe(waterIn(thirsty) - 1)
    const bought = feverOf(drunk)!.until - feverOf(known)!.until
    expect(bought).toBe(FEVER.water)
    expect(bought).toBeGreaterThan(2 * 60)
    expect(lineOf(asked(drunk))).toBe("feverWaits")
    expect(stateOf(drunk, innWorld)).not.toBeNull()
  })

  it("has it out of the backpack of who comes, and the rest of that stays at the inn", () => {
    const has = withTown(known, { packs: { ann: packOf(["water"]) } })
    const drunk = heardOut(has)
    expect(feverOf(drunk)!.water).toBe(true)
    expect(drunk.town!.packs.ann).toEqual([])
    expect(waterIn(drunk)).toBe(PORTIONS.box - 1)
    expect(stateOf(drunk, innWorld)).not.toBeNull()
  })

  it("has it of a bottle that is open already, if no other is left", () => {
    const drunk = heardOut(withTown(known, { openedWater: 1 }))
    expect(feverOf(drunk)!.water).toBe(true)
    expect(waterIn(drunk)).toBe(0)
    expect(stateOf(drunk, innWorld)).not.toBeNull()
  })

  it("doesn't get any if one walks off before that", () => {
    const off = after(withAt(asked(having(known, "water")), innWorld.desk), 2)
    expect(lineOf(off)).toBeUndefined()
    expect(stockOf(off).water).toBe(1)
    expect(feverOf(off)!.water).toBeUndefined()
  })
})

const given = heardOut(having(known, "medicine"))

describe("somebody who gets their medicine in time", () => {
  it("takes it, and the hour that was the last goes by", () => {
    expect(stockOf(given).medicine).toBe(0)
    expect(feverOf(given)!.given).toBe(todayOf(given, CONFIG))
    expect(lineOf(asked(given))).toBe("feverBetter")
    const late = after(daysLater(given, 1, FEVER.until + 1), 1)
    expect(illIn(late).plan).toBe("stay")
    expect(feverOf(late)).toBeDefined()
  })

  const next = after(daysLater(given, 1, 9 * 60), 1)
  const up = after(daysLater(given, FEVER.days, 9 * 60), 1)

  it("gets it out of the backpack of who comes with it, if there is some", () => {
    const has = withTown(known, { packs: { ann: packOf(["medicine"]) } })
    const own = heardOut(having(has, "medicine"))
    expect(own.town!.packs.ann).toEqual([])
    expect(stockOf(own).medicine).toBe(1)
    expect(feverOf(own)!.given).toBeDefined()
    const other = withTown(known, { packs: { bob: packOf(["medicine"]) } })
    expect(lineOf(asked(other))).toBe("feverWaits")
  })

  it("is better each day, and up in the lobby in the end", () => {
    expect(illIn(next).doing).toBe("working")
    expect(illIn(next).ill).toBeUndefined()
    expect(findRoom(innWorld, illIn(next).place)).toBe(illIn(next).room)
    expect(findRoom(innWorld, illIn(up).place)).toBe(
      findRoom(innWorld, innWorld.desk),
    )
    for (const state of [given, next, up])
      expect(stateOf(state, innWorld)).not.toBeNull()
  })

  it("pays well then, tells where something lies, and is as all others", () => {
    expect(lineOf(asked(up))).toBe("feverUp")
    const paid = heardOut(up)
    expect(moneyOf(paid) - moneyOf(up)).toBe(FEVER.pays)
    expect(paid.town!.tips).toHaveLength((up.town!.tips ?? []).length + 1)
    expect(feverOf(paid)).toBeUndefined()
    expect(heldIn(paid.town!)).not.toContain(who)
    expect(illIn(paid, who)).toMatchObject({
      ...{ nursed: true, checksOut: todayOf(paid, CONFIG) + 1 },
    })
    expect(stateOf(paid, innWorld)).not.toBeNull()
  })
})

describe("somebody who is well again on what was to be their last day", () => {
  const ending = atTime(given, FEVER.days * MINUTES_PER_DAY + 9 * 60)
  // With the alarm that they had set for it before they fell ill
  const isLast = {
    ...{ checksOut: todayOf(ending, CONFIG), abed: undefined },
    alarm: timeOf(ending, CONFIG) - 60,
  }
  const up = after(
    {
      ...ending,
      guests: ending.guests.map((each) =>
        each.id === who ? { ...each, ...isLast } : each,
      ),
    },
    1,
  )

  it("stays until the next, for which they pay", () => {
    const paid = heardOut(up)
    const later = after(paid, stepsIn(4 * 60, CONFIG))
    expect(todayOf(later, CONFIG)).toBe(isLast.checksOut)
    expect(illIn(later, who).plan).not.toBe("checkOut")
    expect(illIn(later, who).checkOutAt).toBeUndefined()
  })
})

describe("somebody who doesn't get it in time", () => {
  const late = after(daysLater(known, 1, FEVER.until - 1), 1)

  it("is still there until that hour", () => {
    expect(illIn(late).ill).toBe(true)
    expect(feverOf(late)!.does).toBe("lies")
  })

  const taken = after(late, 30)
  it("is fetched by a car then, and goes without paying", () => {
    expect(feverOf(taken)!.does).toBe("leaves")
    expect(taken.town!.events!.note).toMatchObject({
      ...{ id: "feverTaken", room: illIn(late).room },
    })
    expect(illIn(taken).plan).toBe("leave")
    expect(taken.payments.at(-1)).toMatchObject({ guest: who, amount: 0 })
    expect(moneyOf(taken)).toBe(moneyOf(late))
    expect(stateOf(taken, innWorld)).not.toBeNull()
  })

  it("has a word for who meets them on the way out", () => {
    expect(lineOf(asked(taken))).toBe("feverGoes")
  })

  it("is gone soon after, and so is the car", () => {
    const gone = until(taken, ({ guests }) =>
      guests.every(({ id }) => id !== who),
    )
    expect(feverOf(gone)).toBeDefined()
    const over = until(gone, (state) => feverOf(state) === undefined, {}, 400)
    expect(over.keys[illIn(late).room!]).toBe("rack")
    expect(stateOf(over, innWorld)).not.toBeNull()
  })

  it("has some hours more after a glass of water, but not for ever", () => {
    const drunk = heardOut(having(known, "water"))
    const still = after(daysLater(drunk, 1, FEVER.until + 10), 1)
    expect(illIn(still).ill).toBe(true)
    const end = after(daysLater(drunk, 1, FEVER.until + FEVER.water + 1), 1)
    expect(feverOf(end)!.does).toBe("leaves")
  })
})

describe("two who are both at their bed", () => {
  const both = (state: WholeState): WholeState => {
    const [ann] = state.players
    return withTown(
      { ...state, players: [ann, { ...ann, id: "bob" }] },
      { people: { ann: state.town!.people.ann, bob: state.town!.people.ann } },
    )
  }
  const presses = { ann: pressing, bob: pressing }
  const allOut = (state: WholeState) =>
    Array.from({ length: 9 }).reduce<WholeState>(
      (now) => after(now, 1, presses),
      besideThem(state),
    )

  it("give them one medicine, and one glass", () => {
    const two = allOut(both(having(known, "medicine", 2)))
    expect(stockOf(two).medicine).toBe(1)
    const thirsty = both(having(known, "water", 2))
    const drunk = allOut(thirsty)
    expect(waterIn(drunk)).toBe(waterIn(thirsty) - 1)
    const bought = feverOf(drunk)!.until - feverOf(known)!.until
    expect(bought).toBe(FEVER.water)
  })

  it("keep the water if the other gives them their medicine in that moment", () => {
    const has = both(having(having(known, "medicine"), "water"))
    const { guests, town } = has
    const talk = (line: "feverGets" | "feverThirsts") => {
      const page = EVENT_LINES[line].pages - 1
      return { who, line, page, place: guests[0].place }
    }
    const talks = { ann: talk("feverGets"), bob: talk("feverThirsts") }
    const events = { ...town!.events, talks }
    const next = after(
      besideThem({ ...has, town: { ...town!, events } }),
      1,
      presses,
    )
    expect(feverOf(next)!.given).toBeDefined()
    expect(waterIn(next)).toBe(waterIn(has))
  })

  it("are paid once", () => {
    const up = after(daysLater(given, FEVER.days, 9 * 60), 1)
    expect(moneyOf(allOut(both(up))) - moneyOf(up)).toBe(FEVER.pays)
  })
})

describe.each([undefined, "old"] as const)(
  "the medicine out there (%s)",
  (map) => {
    const { id } = mapOf(map).spots.find(
      ({ whenNeeded }) => whenNeeded === "medicine",
    )!
    const on = (state: WholeState) => withTown(state, { map })
    const manyIn = ({ town }: WholeState) =>
      (town!.night!.lies[id] ?? []).filter((what) => what === "medicine").length
    const gone = (state: WholeState) => goOut(state, state.town!)
    /** As the same trip is without anybody ill. */
    const usual = manyIn(gone(on(withTown(known, { events: undefined }))))

    it("lies there only for somebody who needs it, until there is some", () => {
      // Some may lie there by chance, as anywhere.
      expect(usual).toBe(0)
      expect(manyIn(gone(on(known)))).toBe(1)
      expect(manyIn(gone(on(lies)))).toBe(1)
      const pack = packOf(["medicine"])
      for (const has of [
        having(known, "medicine"),
        withTown(known, { packs: { ann: pack } }),
        given,
      ])
        expect(manyIn(gone(on(has)))).toBe(0)
    })

    it("is there too for who is out already as somebody falls ill", () => {
      const [ann] = before.players
      const people = {
        ann: before.town!.people.ann,
        bob: before.town!.people.ann,
      }
      const two = withTown(
        on({ ...before, players: [ann, { ...ann, id: "bob" }] }),
        { people },
      )
      const out = hidden(goOut(two, two.town!, false, ["bob"]))
      expect(manyIn(out)).toBe(0)
      const fell = until(out, (state) => feverOf(state) !== undefined)
      expect(manyIn(fell)).toBe(1)
    })
  },
)

describe.each([[["ann"]], [["ann", "ben"]]])(
  "tried out late, by %j",
  (players) => {
    const late = lateFever(innWorld, { seed: 5, players })

    it("begins some hours before the car comes, and as they have said what they need", () => {
      expect(stateOf(late, innWorld)).not.toBeNull()
      const { until: ends, does, isTold } = feverOf(late)!
      expect({ does, isTold }).toEqual({ does: "lies", isTold: true })
      const left = ends - timeOf(late, CONFIG)
      expect(left).toBeGreaterThan(2 * 60)
      expect(left).toBeLessThan(6 * 60)
    })

    it("has it end the same evening", () => {
      const { who, until: ends } = feverOf(late)!
      const gone = until(late, (state) => feverOf(state)?.does !== "lies")
      expect(timeOf(gone, CONFIG)).toBeGreaterThanOrEqual(ends)
      expect(todayOf(gone, CONFIG)).toBe(todayOf(late, CONFIG))
      expect(illIn(gone, who).takenIll).toBe(true)
    })
  },
)
