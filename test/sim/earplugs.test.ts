import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { hearsAtNight } from "@/src/sim/earplugs"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { frozenTick } from "./frozen"
import { singerOf, partyNight, PASSED } from "./party"
import { asleepWith } from "./racket"
import { at, DAY, HOUR, minutesOf, UP_ALL_NIGHT } from "./saturday"
import { PRESS } from "./states"
import { asleepSince } from "./tired"
import { tick } from "@/src/sim/tick"

/*
 * Earplugs by each bed, once the inn has bought them: see earplugs.ts.
 */

const { percent, night } = CONFIG.innShop.earplugs
const OWNED = ["earplugs"] as const
const DARK = DAY + 2 * HOUR

describe("noise at night with earplugs", () => {
  const heard = (minutes: number, innOwns: GameState["innOwns"] = OWNED) =>
    hearsAtNight({ innOwns }, 40, minutes, CONFIG)

  it("wakes guests half as often", () => {
    expect(percent).toBe(50)
    expect(heard(DARK)).toBe(20)
    expect(heard(DARK, [])).toBe(40)
  })

  it("is as loud as ever by day", () => {
    expect(heard(DAY + 14 * HOUR)).toBe(40)
    expect(heard(DAY + night.from)).toBe(20)
    expect(heard(DAY + night.from - 1)).toBe(40)
    expect(heard(DAY + night.until)).toBe(40)
    expect(heard(DAY + night.until - 1)).toBe(20)
  })

  /** In which a song wakes who hears it at all, but not through plugs that let nothing in. */
  const through = (percent: number): Config => ({
    ...UP_ALL_NIGHT,
    singing: { ...CONFIG.singing, wakes: { loudly: 100, softly: 100 } },
    noise: { door: 100, runStep: 100 },
    innShop: {
      ...CONFIG.innShop,
      earplugs: { ...CONFIG.innShop.earplugs, percent },
    },
  })

  it("keeps a song out", () => {
    const wokenWith = (innOwns: GameState["innOwns"]) => {
      let state: GameState = { ...partyNight(world), innOwns }
      while (singerOf(state).plan !== "stay")
        state = tick(world, state, {}, through(0))
      return PASSED.filter((room) =>
        state.guests.some((each) => each.room === room && each.heardSinging),
      )
    }
    expect(wokenWith([])).toEqual(PASSED)
    expect(wokenWith(OWNED)).toEqual([])
  })

  it("keeps a player out who opens their door", () => {
    const [room] = PASSED
    const { hallwayEntrance } = world.guestRooms[room]
    const press = { ann: PRESS }
    const wokenWith = (innOwns: GameState["innOwns"]) => {
      const start = asleepWith(innOwns)
      const players = [{ id: "ann", place: hallwayEntrance }]
      const next = frozenTick(world, { ...start, players }, press, through(0))
      expect(next.doors).not.toEqual(start.doors)
      return next.guests.find((each) => each.room === room)!.woken ?? 0
    }
    expect(wokenWith([])).toBe(1)
    expect(wokenWith(OWNED)).toBe(0)
  })
})

describe("an alarm with earplugs in", () => {
  const missing = (missesAlarm: number): Config => ({
    ...UP_ALL_NIGHT,
    innShop: {
      ...CONFIG.innShop,
      earplugs: { ...CONFIG.innShop.earplugs, missesAlarm },
    },
  })
  const ALARM = DAY + 7 * HOUR
  /** Just before it goes off for one who went to bed late, and is to check out that day. */
  const before = (
    innOwns: GameState["innOwns"],
    change: Partial<Guest> = {},
  ): GameState => {
    const start = at(asleepWith(innOwns), ALARM - 1)
    const [first] = start.guests.filter(({ hungover }) => !hungover)
    const guest: Guest = {
      ...{ ...first, checksOut: 1, alarm: ALARM },
      ...{ ...asleepSince(DAY + 3 * HOUR), ...change },
    }
    return { ...start, guests: [guest], keys: keysOf(start, guest) }
  }
  const keysOf = ({ keys }: GameState, { room, id }: Guest) =>
    Object.fromEntries(
      Object.keys(keys).map((each) => [
        each,
        each === room ? ({ kind: "guest", id } as const) : ("rack" as const),
      ]),
    )
  const until = (start: GameState, minutes: number, config: Config) => {
    let state = start
    while (minutesOf(state) < minutes)
      state = frozenTick(world, state, {}, config)
    expect(stateOf(state, world, config)).toBe(state)
    return state.guests[0]
  }

  it("is slept through by who doesn't hear it, until they have slept enough", () => {
    const start = before(OWNED)
    const later = until(start, ALARM + 5, missing(100))
    expect(later.doing).toBe("sleeping")
    expect(later).not.toHaveProperty("alarm")
    const heard = until(start, ALARM + 5, missing(0))
    expect(heard).not.toHaveProperty("abed")
    expect(heard.checkOutAt).toBeDefined()
    // They still check out on that day, but late.
    const up = until(start, DAY + 12 * HOUR, missing(100))
    expect(up).not.toHaveProperty("abed")
    expect(["bringKey", "checkOut", "leave"]).toContain(up.plan)
  })

  it("wakes everybody without them, and draws nothing for it", () => {
    const [alone, other] = [100, 0].map((missesAlarm) =>
      until(before([]), ALARM + 5, missing(missesAlarm)),
    )
    expect(alone).toEqual(other)
    expect(alone).not.toHaveProperty("abed")
  })

  it("is missed by some, not by all", () => {
    const { missesAlarm } = CONFIG.innShop.earplugs
    expect(missesAlarm).toBeGreaterThan(0)
    expect(missesAlarm).toBeLessThan(100)
  })
})
