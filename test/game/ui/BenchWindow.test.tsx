// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { WholeState } from "@/src/game/sim/state"
import { STORIES } from "@/src/game/sim/stories/residents"
import { benchOf } from "@/src/game/ui/benchHud"
import { BENCH_WORDS } from "@/src/game/ui/benchWords"
import { BenchWindow } from "@/src/game/ui/BenchWindow"
import { homeHudOf } from "@/src/game/ui/homeHud"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { PISTOL_STEPS, STEP_COSTS } from "@/src/outside/town/sim/gives"
import { packOf } from "@/src/outside/town/sim/packing"
import { TOWN_WORDS } from "@/src/outside/town/ui/townWords"
import { wayToDesk } from "@/src/sim/beds"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { besideArmorer } from "../sim/atBench"
import { after, pressing, withAt, withTown } from "../sim/days"
import { grown } from "../sim/grown"

/* All that the armorer makes, on one panel. */

const text = TOWN_WORDS.en
const own = BENCH_WORDS.en
afterEach(cleanup)

const open = after(besideArmorer(["ann"], 3), 1, { ann: pressing })
const pocketAt = (i: number) => {
  const mark = { side: "there", i } as const
  const pocket = {
    ...{ mark: () => mark, places: () => null, throwing: () => 0 },
    ...{ watch: () => () => {}, hold: () => () => {} },
    ...{ pointAt: vi.fn(), choose: vi.fn() },
  } satisfies Pocket
  return pocket
}
const mount = (state: WholeState, pocket = pocketAt(0)) => {
  const bench = benchOf(innWorld, state, "ann")!
  render(<BenchWindow {...{ bench, text, own, pocket }} />)
  return pocket
}
const rows = () => screen.getAllByRole("button")

describe("the panel of what he makes", () => {
  it("is there while one has it open, and the chest isn't", () => {
    const hud = homeHudOf(innWorld, open, "ann")!
    expect(hud.bench).not.toBeNull()
    expect(hud.chest).toBeNull()
    const closed = withTown(open, { looks: undefined })
    expect(homeHudOf(innWorld, closed, "ann")!.bench).toBeNull()
  })

  it("is there too in a wing of the inn that was opened later", () => {
    const evening = grown(14 * 60)
    const [room] = Object.entries(evening.livedIn!).find(
      ([, who]) => who === "armorer",
    )!
    const world = worldOf(innWorld, evening)
    const desk = wayToDesk(world, room)!
    const armorer = { ...evening.town!.residents.armorer!, place: desk.down }
    const { people, residents } = evening.town!
    const there = withAt(
      withTown(evening, {
        residents: { ...residents, armorer },
        people: { ...people, ann: { ...people.ann, blue: 0 } },
        looks: { ann: { since: evening.step, maker: "armorer" } },
      }),
      desk.beside,
    )
    const { offers } = homeHudOf(innWorld, there, "ann")!.bench!
    expect(offers.length).toBeGreaterThan(1)
    // The keys go by the same.
    expect(benchOf(innWorld, there, "ann")!.offers).toEqual(offers)
  })

  it("has a place of its own for each, with guns beside all else", () => {
    const { offers } = benchOf(innWorld, open, "ann")!
    const places = offers.map(({ x, y }) => `${x} ${y}`)
    expect(new Set(places).size).toBe(offers.length)
    for (const { kind, x } of offers) expect(x).toBe(kind === "step" ? 1 : 0)
  })

  it("says what each costs, and what one has of it and for it", () => {
    mount(open)
    const { price, needs } = STEP_COSTS[0]
    const costs = text.price(price, [
      `${needs.metal} × ${text.loot.metal.toLowerCase()}`,
    ])
    const step = screen.getByRole("button", {
      name: RegExp(own.steps.pistol[0]),
    })
    expect(step.textContent).toContain(costs)
    const { metal, money } = benchOf(innWorld, open, "ann")!
    expect(screen.getByText(own.has(money, metal))).toBeDefined()
    expect(
      screen.getByRole("button", { name: RegExp(text.loot.cartridges) })
        .textContent,
    ).toContain(own.youHave(10))
  })

  it("has a click make it, and the mouse mark it", () => {
    const pocket = mount(open)
    const at = benchOf(innWorld, open, "ann")!.offers.findIndex(
      ({ choice }) => choice === "make pistol 1",
    )
    fireEvent.mouseEnter(rows()[at])
    expect(pocket.pointAt).toHaveBeenCalledWith({ side: "there", i: at })
    fireEvent.click(rows()[at])
    expect(pocket.choose).toHaveBeenCalledWith("make pistol 1")
  })

  it("says why something can't be had, and that nothing is left to better", () => {
    const poor = withTown(open, { chest: [], owns: PISTOL_STEPS })
    mount(poor)
    expect(screen.getByText(own.isDone)).toBeDefined()
    expect(screen.getAllByText(own.lacks.metal).length).toBeGreaterThan(0)
    const dim = rows().filter((row) => row.dataset.canHave === "false")
    expect(dim).toHaveLength(rows().length)
  })

  it("says so of what costs half, as it was made before", () => {
    const again = withTown(open, {
      made: { nailer: [1] },
      packs: { ann: packOf(["nailer"]) },
    })
    mount(again)
    expect(screen.getByText(own.again)).toBeDefined()
  })

  it("says that a blue heart is mended for nothing, once it is", () => {
    const { people } = open.town!
    mount(
      withTown(open, {
        people: { ann: { ...people.ann, blue: 0 } },
        stories: { residents: {}, made: ["ticket"] },
      }),
    )
    expect(rows()[0].textContent).toContain(own.mend)
    expect(rows()[0].textContent).toContain(own.free)
  })

  it("has him say what he waits for, if he wants something", () => {
    const { waits } = STORIES.ambrose.steps[0]
    const ambrose = { step: 0, does: "waits", since: 0 } as const
    mount(withTown(open, { stories: { residents: { ambrose }, made: [] } }))
    expect(screen.getByText(text.lines[waits][0])).toBeDefined()
    cleanup()
    // What he only has to say to who talks to him isn't cut short there.
    const asks = { step: 0, does: "asks", since: 0 } as const
    mount(
      withTown(open, { stories: { residents: { ambrose: asks }, made: [] } }),
    )
    const [first] = text.lines[STORIES.ambrose.steps[0].asks]
    expect(screen.queryByText(first)).toBeNull()
  })
})
