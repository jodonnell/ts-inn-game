import { describe, expect, it } from "vitest"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { lobbySeats } from "@/src/game/sim/places"
import { nextToFind, RESIDENTS, withHousemates } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { lineOf } from "@/src/outside/town/sim/lines"
import { RESCUED } from "@/src/outside/town/sim/place"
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
] as const
const HEARD = RESCUED.flatMap((who) => {
  const { hears } = lineOf(RESIDENTS[who].tells)
  return [who, ...(hears ? [hears] : [])]
})
/** The day after that on which one of them has got a room, so late, with work to do. */
const day = (who: (typeof STAFF)[number][0], minute: number): WholeState => {
  const home = withTown(livingHere(begun(), { [who]: { thanked: ["ann"] } }), {
    heard: [...new Set(HEARD)],
  })
  const dirty = withMess(emptied(home, "room-2"), ["room-2"])
  // With all cobwebs there are
  return atTime({ ...dirty, webs: {} } as WholeState, 24 * HOUR + minute)
}
const ofAll = <T>(all: readonly Readonly<{ id: string }>[], is: T) =>
  Object.fromEntries(all.map(({ id }) => [id, is]))
/** When each begins to work, in minutes after midnight. */
const beginsAt = (who: (typeof STAFF)[number][0]) =>
  RESIDENTS[who].routine.find(({ at }) => at === "work")!.from

it("begins with days that can be", () => {
  for (const [who] of STAFF)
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
      const { place } = idle.town!.residents[who]!
      const said = after(withAt(idle, place), 1, press)
      expect(said.town!.talks.ann?.line).toBe(RESIDENTS[who].says[what])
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
