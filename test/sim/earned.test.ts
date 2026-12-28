import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { moneyOf } from "@/src/sim/money"
import { dayReportOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { frozenTick } from "./frozen"
import { DAY, passing } from "./passerBy"
import { emptyInn } from "./sallysDay"

describe("what is earned besides what guests pay for their rooms", () => {
  const state: GameState = {
    ...{ ...passing(), guests: [], keys: emptyInn(DAY, 0).keys },
    earned: { inAll: 30, day: DAY, onDay: 12 },
  }

  it("is in the report on its day, and not on others", () => {
    expect(dayReportOf(world, state, DAY, CONFIG).taken).toBe(12)
    expect(dayReportOf(world, state, DAY - 1, CONFIG).taken).toBe(0)
  })

  it("can be spent in the shop, and is gone then", () => {
    const { price } = CONFIG.shop.keyRing
    const shopping: GameState = {
      ...{ ...state, earned: { inAll: price, day: DAY, onDay: price } },
      players: [
        {
          ...{ id: "ann", place: world.desk },
          ...{ inBed: DAY, page: "shop", reads: 0 },
        },
      ],
    }
    const input = { ann: { ...NO_INPUT, choice: "keyRing" } }
    const bought = frozenTick(world, shopping, input)
    expect(bought.players[0].owns).toEqual(["keyRing"])
    expect(moneyOf(bought)).toBe(0)
    const poor = { ...shopping, earned: { ...shopping.earned!, inAll: 1 } }
    const { players } = frozenTick(
      ...([
        world,
        { ...poor, earned: { inAll: 1, day: DAY, onDay: 1 } },
      ] as const),
      input,
    )
    expect(players[0].owns).toBeUndefined()
  })

  it("is refused where it can't be", () => {
    const read = (earned: unknown) =>
      stateOf({ ...state, earned } as GameState, world)
    expect(read(state.earned)).not.toBeNull()
    for (const wrong of [
      { inAll: 3, day: DAY, onDay: 4 },
      { inAll: 3, day: DAY + 1, onDay: 3 },
      { inAll: -1, day: DAY, onDay: -1 },
      { inAll: 3 },
    ])
      expect(read(wrong)).toBeNull()
  })
})
