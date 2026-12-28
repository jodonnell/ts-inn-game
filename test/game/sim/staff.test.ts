import { lineFor } from "@/src/game/sim/acts"
import { describe, expect, it } from "vitest"
import { doBreakfast, HELP_THEMSELVES } from "@/src/game/sim/breakfast"
import { SETS_OUT } from "@/src/game/sim/chefsBreakfast"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { forBreakfast, headsOf, portionsOf } from "@/src/game/sim/portions"
import { bakesAt, lobbySeats } from "@/src/game/sim/places"
import {
  asTheyDo,
  isAtIt,
  nextToFind,
  RESIDENTS,
  withHousemates,
} from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { lineOf } from "@/src/outside/town/sim/lines"
import { RESCUED, type RescuedId } from "@/src/outside/town/sim/place"
import { todayOf } from "@/src/sim/clock"
import { CONFIG as CLASSIC, type Config } from "@/src/sim/config"
import { CHEF, cleanersIn, LYLE } from "@/src/sim/hiring"
import { wagesOf } from "@/src/sim/money"
import { worldOf } from "@/src/sim/wings"
import { innWorld } from "@/src/sim/rooms"
import { isLivingIn } from "@/src/sim/livingIn"
import { isFullyClean } from "@/src/sim/faults"
import { waresFor } from "@/src/sim/shop"
import type { GameState } from "@/src/sim/state"
import { findRoom } from "@/src/sim/world"
import { withMess } from "../../sim/sallysDay"
import {
  after,
  atTime,
  begun,
  emptied,
  livingHere,
  minuteOf,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/*
 * Who works at the inn as its staff in a game with a town: they are found out there, live at the inn,
 * and do there what they do elsewhere once they are hired.
 */

const HOUR = 60
const press = { ann: pressing }
/** All of them there are, with where the inn has them at work. */
const STAFF = [
  ["sally", ({ maid }: GameState) => maid.here],
  ["lyle", ({ handyman }: GameState) => handyman?.here],
  ["ramona", ({ cleaners }: GameState) => cleaners?.ramona?.here],
] as const
const HEARD = RESCUED.flatMap((who) => {
  const { hears } = lineOf(RESIDENTS[who].tells)
  return [who, ...(hears ? [hears] : [])]
})
const today = (state: WholeState) => todayOf(state, CONFIG)
/** The day after that on which one of them has got a room, so late, with work to do. */
const day = (who: RescuedId, minute: number, hasKitchen = true): WholeState => {
  const first = begun(["ann"], undefined, hasKitchen)
  const home = withTown(livingHere(first, { [who]: { thanked: ["ann"] } }), {
    heard: [...new Set(HEARD)],
  })
  const dirty = withMess(emptied(home, "room-2"), ["room-2"])
  // With all cobwebs there are, and a wing that opens on that day for who works only there
  const [wing] = Object.keys(innWorld.wings!)
  const wings = { [wing]: { opensOn: today(home) + 1 } }
  // Bought rather than won back by hand, so that its rooms are open at once
  const more = { webs: {}, ...(who === "ramona" && { wings, projects: {} }) }
  const next = atTime({ ...dirty, ...more } as WholeState, 24 * HOUR + minute)
  return who === "ramona" ? after(next, 1) : next
}
const ofAll = <T>(all: readonly Readonly<{ id: string }>[], is: T) =>
  Object.fromEntries(all.map(({ id }) => [id, is]))
/** When each begins to work, in minutes after midnight. */
const beginsAt = (who: RescuedId) =>
  RESIDENTS[who].routine.find(({ at }) => at === "work")!.from

it("begins with days that can be", () => {
  for (const who of RESCUED)
    expect(stateOf(day(who, beginsAt(who)), innWorld), who).not.toBeNull()
})

it("tells of each only once the one before is home, and of one at a time", () => {
  RESCUED.slice(1).forEach((who, i) => {
    const before = RESCUED[i]
    expect(lineOf(RESIDENTS[before].tells).hears, before).toBe(who)
    const home = Object.fromEntries(
      RESCUED.slice(0, i + 1).map((each) => [
        each,
        { since: 0, place: { x: 0, y: 0 }, thanked: [] },
      ]),
    )
    expect(nextToFind({ residents: home })).toBe(who)
  })
})

describe.each(STAFF)("%s", (who, hereIn) => {
  const start = day(who, beginsAt(who) + 10)
  const atWork = until(start, (state) => hereIn(state) !== undefined, {}, 50)

  it("can't be hired, nor is paid, and doesn't come by day as nobody has found them", () => {
    const [ann] = start.players
    for (const ware of waresFor(innWorld, start, ann, CONFIG))
      expect("hand" in ware ? ware.hand : undefined).not.toBe(who)
    expect(isLivingIn(CONFIG, who)).toBe(true)
    const { residents: _, ...town } = start.town!
    void _
    const { livedIn: __, ...without } = start
    void __
    const alone = { ...without, town: { ...town, residents: {} } }
    expect(hereIn(after(alone, 200))).toBeUndefined()
  })

  it("begins from where they are, and is drawn once", () => {
    const { place } = hereIn(atWork)!
    expect(atWork.town!.residents[who]!.place).toEqual(place)
    const { guests } = withHousemates(innWorld, atWork)
    expect(guests.some(({ id }) => id === who)).toBe(false)
    expect(stateOf(atWork, innWorld)).not.toBeNull()
  })

  it.each([
    ["food", { hungry: true }],
    ["water", { thirsty: true }],
  ] as const)(
    "does nothing without a portion of %s, and says so",
    (what, lacks) => {
      const without = withTown(atWork, {
        residents: { [who]: { ...atWork.town!.residents[who]!, ...lacks } },
      })
      const idle = after(without, 80)
      expect(hereIn(idle)).toBeUndefined()
      expect(stateOf(idle, innWorld)).not.toBeNull()
      const line = asTheyDo(worldOf(innWorld, idle), idle, who, CONFIG)
      expect(line).toBe(RESIDENTS[who].says[what])
    },
  )

  it("has none of it without a room", () => {
    const { livedIn: _, ...homeless } = start
    void _
    expect(hereIn(after(homeless, 60))).toBeUndefined()
  })

  it("sits in the lobby after work, as those do who were brought home", () => {
    const { routine } = RESIDENTS[who]
    const { from } = routine.findLast(({ at }) => at === "seat")!
    const evening = after(day(who, from + 5), 800)
    expect(hereIn(evening)).toBeUndefined()
    const lobby = findRoom(innWorld, lobbySeats(innWorld)[0].beside)
    expect(findRoom(innWorld, evening.town!.residents[who]!.place)).toBe(lobby)
    const { guests } = withHousemates(innWorld, evening)
    expect(guests.some(({ id }) => id === who)).toBe(true)
  })

  it("stops for their thanks, and stands still for it", () => {
    const news = withTown(atWork, {
      residents: { [who]: { ...atWork.town!.residents[who]!, thanked: [] } },
    })
    const beside = withAt(news, hereIn(news)!.place)
    const [ann] = beside.players
    expect(actOf(innWorld, beside, ann, CONFIG)).toMatchObject({
      ...{ kind: "talk", who, line: RESIDENTS[who].thanks },
    })
    const talks = after(beside, 1, press)
    expect(hereIn(after(talks, 40))!.place).toEqual(hereIn(talks)!.place)
  })
})

describe("Sally", () => {
  it("makes up a room", () => {
    const start = day("sally", beginsAt("sally"))
    expect(isFullyClean(innWorld, start, "room-2")).toBe(false)
    until(start, (state) => isFullyClean(innWorld, state, "room-2"), {}, 6000)
  })

  it("is asked for nothing more in the shop, and grumbles to who greets her", () => {
    const start = day("sally", beginsAt("sally") + 10)
    const [ann] = start.players
    expect(
      waresFor(innWorld, start, ann, CONFIG).some(
        ({ kind }) => kind === "extra",
      ),
    ).toBe(false)
    const works = until(start, ({ maid }) => maid.here !== undefined)
    const said = after(withAt(works, works.maid.here!.place), 3, press)
    expect(said.maid.here!.says).toBeDefined()
    expect(said.town!.talks.ann).toBeUndefined()
  })
})

describe("who tells of another", () => {
  const seat = lobbySeats(innWorld)[0].beside
  it("doesn't once that one is home already", () => {
    const thanked = ["ann"]
    const alone = livingHere(begun(), { baker: { thanked, place: seat } })
    const both = livingHere(begun(), {
      ...{ baker: { thanked, place: seat }, sally: { thanked } },
    })
    const [tells, no] = [alone, both].map((state) =>
      lineFor(innWorld, state, "baker", "ann", CONFIG)!,
    )
    expect(tells.line).toBe("bakerTells")
    expect(no.line).not.toBe("bakerTells")
  })
})

describe("Lyle", () => {
  it("sweeps cobwebs, and sits down with none to sweep and no board to mend", () => {
    const start = day("lyle", beginsAt("lyle") + 10)
    const later = after(start, 1500)
    expect(Object.keys(later.webs).length).toBeGreaterThan(0)
    // There is nothing left for him in any room that is open.
    const rooms = Object.values(innWorld.rooms)
    const all = rooms.flatMap(({ webs = [] }) => webs)
    const broken = rooms.flatMap(({ boards = [] }) => boards)
    const done = {
      webs: ofAll(all, { backAt: 1_000_000 }),
      boards: ofAll(broken, "mended" as const),
    }
    const sits = after({ ...start, ...done }, 800)
    expect(sits.handyman?.here).toBeUndefined()
    expect(sits.town!.residents.lyle!.seat).toBeDefined()
  })

  it("comes every day, and tells nobody that he won't", () => {
    const start = day("lyle", beginsAt("lyle") + 10)
    const later = after(start, 200)
    expect(later.handyman!.turnsUp).toBeUndefined()
  })
})

describe("Ramona", () => {
  it("misses a wing to clean until there is one, and says so", () => {
    const small = livingHere(begun(), { ramona: { thanked: ["ann"] } })
    const start = atTime(
      withTown(small, { heard: [...new Set(HEARD)] }),
      24 * HOUR + beginsAt("ramona") + 10,
    )
    const idle = after(start, 60)
    expect(idle.cleaners).toBeUndefined()
    const said = after(
      withAt(idle, idle.town!.residents.ramona!.place),
      ...([1, press] as const),
    )
    expect(said.town!.talks.ann?.line).toBe("ramonaCannot")
  })

  it("waits until its hallway has light, where it is won back by hand", () => {
    const [name] = Object.keys(innWorld.wings!)
    const start = day("ramona", beginsAt("ramona") + 10)
    const dark = { ...start, projects: { [name]: { stage: 1, work: 0 } } }
    expect(isAtIt(start, "ramona", CONFIG)).toBe(true)
    expect(isAtIt(dark, "ramona", CONFIG)).toBe(false)
  })
})

/** On an evening on which each of them could be hired elsewhere. */
describe("the staff of either game", () => {
  const wings = Object.fromEntries(
    Object.keys(innWorld.wings!).map((name) => [name, { opensOn: 0 }]),
  )
  const state = { ...day("sally", beginsAt("sally")), wings }
  const [ann] = state.players
  const handsIn = (config: Config) =>
    waresFor(innWorld, state, ann, config).flatMap((ware) =>
      "hand" in ware ? [ware.hand] : [],
    )
  const all: readonly string[] = [LYLE, CHEF, ...cleanersIn(CLASSIC)]

  it("is hired and paid in the one without a town", () => {
    expect(handsIn(CLASSIC).toSorted()).toEqual(all.toSorted())
    expect(CLASSIC.residentStaff).toEqual([])
    expect(wagesOf(state, today(state), CLASSIC).due).toBeGreaterThan(0)
  })

  it("is neither in the one with it, where all but one of two of a kind are found", () => {
    expect(handsIn(CONFIG)).toEqual([])
    expect(wagesOf(state, today(state), CONFIG).due).toBe(0)
    const found: readonly string[] = RESCUED
    const left = ["sally", ...all].filter((id) => !found.includes(id))
    expect(left).toEqual(cleanersIn(CONFIG).slice(1))
  })
})

describe("Auguste", () => {
  const at = SETS_OUT - 2
  const start = day("auguste", at)
  const setOf = ({ town }: WholeState) => town!.breakfast?.set
  const placeOf = ({ town }: WholeState) => town!.residents.auguste!.place
  const isInKitchen = (state: WholeState) =>
    findRoom(innWorld, placeOf(state)) === innWorld.kitchen
  /** The same with so many boxes of food left. */
  const withFood = (boxes: number, opened: number) => {
    const { opened: _, ...town } = start.town!
    void _
    const stock = { ...town.stock, food: boxes }
    return { ...start, town: { ...town, stock, ...(opened && { opened }) } }
  }
  const served = until(start, (state) => setOf(state) !== undefined, {}, 3000)

  it("can't be hired where he can be found", () => {
    const [ann] = start.players
    for (const ware of waresFor(innWorld, start, ann, CONFIG))
      expect("hand" in ware ? ware.hand : undefined).not.toBe("auguste")
    expect(isLivingIn(CONFIG, "auguste")).toBe(true)
  })

  it("is in the kitchen in the morning, without standing where the baker does", () => {
    const early = after(day("auguste", beginsAt("auguste") + 5), 800)
    expect(isInKitchen(early)).toBe(true)
    expect(placeOf(early)).not.toEqual(bakesAt(innWorld, CONFIG))
  })

  it("sets out a whole breakfast for everybody, by himself, and goes back to his kitchen", () => {
    expect(setOf(served)!.how).toBe("proper")
    expect(minuteOf(served)).toBeLessThan(HELP_THEMSELVES)
    const { proper } = forBreakfast(headsOf(start).length, true)
    expect(portionsOf(served.town!)).toBe(portionsOf(start.town!) - proper)
    expect(stateOf(served, innWorld)).not.toBeNull()
    expect(isInKitchen(until(served, isInKitchen, {}, 1500))).toBe(true)
  })

  it("makes a thin one of what there is, if that is too little for more", () => {
    const { thin, proper } = forBreakfast(headsOf(start).length, false)
    expect(proper).toBeGreaterThan(thin)
    // The kitchen was done only today, so that breakfast is still a whole portion for each.
    const kitchen = { ...start.kitchen!, opensOn: today(start) }
    const few = { ...withFood(0, thin), kitchen }
    const set = until(few, (state) => setOf(state) !== undefined, {}, 3000)
    expect(setOf(set)!.how).toBe("thin")
    expect(set.town!.breakfast!.carries).toBeUndefined()
  })

  it("leaves it to a player who has it in hand", () => {
    const held = doBreakfast(start, "ann", "fetch", CONFIG)
    const later = after(held, 600)
    expect(later.town!.breakfast!.carries).toBe("ann")
    expect(setOf(later)).toBeUndefined()
  })

  it("clears the dishes away", () => {
    const dirty = withTown(served, {
      breakfast: { ...served.town!.breakfast!, isOver: true },
      dishes: true,
    })
    expect(until(dirty, ({ town }) => !town!.dishes, {}, 3000)).toBeDefined()
  })

  it.each([
    ["food", { hungry: true }],
    ["water", { thirsty: true }],
  ] as const)("does none of it without a portion of %s", (_, lacks) => {
    const { auguste } = start.town!.residents
    const residents = { auguste: { ...auguste!, ...lacks } }
    // There is nothing to drink, and nothing to eat until guests help themselves.
    const stock = { ...start.town!.stock, water: 0 }
    const lacking = withTown(start, { residents, stock })
    expect(setOf(after(lacking, 600))).toBeUndefined()
  })

  it("rests in the afternoon, whatever is left on the table, and says so", () => {
    const later = after(day("auguste", 13 * 60), 600)
    const dirty = withTown(later, {
      breakfast: { ...served.town!.breakfast!, isOver: true },
      dishes: true,
    })
    expect(asTheyDo(innWorld, dirty, "auguste", CONFIG)).toBe("augusteRests")
  })

  it("does nothing without a kitchen, and says what he misses", () => {
    const idle = after(day("auguste", at, false), 600)
    expect(setOf(idle)).toBeUndefined()
    expect(isInKitchen(idle)).toBe(false)
    const said = after(withAt(idle, placeOf(idle)), 1, press)
    expect(said.town!.talks.ann?.line).toBe("augusteCannot")
  })
})
