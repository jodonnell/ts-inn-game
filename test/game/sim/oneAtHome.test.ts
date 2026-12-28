import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { DINNER } from "@/src/game/sim/dinner"
import { comeIn, goOut } from "@/src/game/sim/leaving"
import { isOut } from "@/src/game/sim/people"
import { behindDesk } from "@/src/game/sim/shopByDay"
import type { WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import { DAY } from "@/src/outside/town/sim/hours"
import { NO_INPUT } from "@/src/shared/sim/input"
import { dayOf, timeOf } from "@/src/sim/clock"
import { isDinnerOn } from "@/src/sim/dinner"
import { LYLE } from "@/src/sim/hiring"
import { placeOfWork } from "@/src/sim/projects"
import { pageOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import { middleOf, roomAt } from "@/src/sim/world"
import { unhunted } from "../../outside/town/sim/field"
import { after, atTime, begun, pressing, until, withAt, withTown } from "./days"

/* Who stays at the inn while the other is out builds, has dinner and opens the shop as ever. */

const NOON = 12 * 60
const PLAYERS = ["ann", "bob"]

describe.each([
  ["ann", "bob"],
  ["bob", "ann"],
])("with %s at the inn and %s out", (inside, outside) => {
  /** The other in the street, where nobody hunts. */
  const withOneOut = (state: WholeState): WholeState => {
    const out = goOut(state, state.town!, false, [outside])
    return {
      ...withTown(out, { night: unhunted(out.town!.night!) }),
      yard: { ...out.yard!, foes: {} },
    }
  }
  const input = (more: Partial<typeof NO_INPUT>) => ({
    [inside]: { ...NO_INPUT, ...more },
  })

  it("builds, with what was brought home", () => {
    const thing = placeOfWork(world, "kitchen", 0, config)!
    const { y, height } = thing
    const at = middleOf(thing)
    const [floor] = world.rooms[roomAt(world, at)].floors
    const off = config.playerHalfSize + 1
    const place = {
      x: at.x,
      y: at.y < floor.y + floor.height / 2 ? y + height + off : y - off,
    }
    const first = begun(PLAYERS, 5, false)
    const stock = { ...first.town!.stock, wood: 9, metal: 9 }
    const begins = after(
      withOneOut(withAt(withTown(first, { stock }), place, inside)),
      1,
      input({ interactPressed: true, interactHeld: true }),
    )
    expect(begins.projects!.kitchen!.paid).toBe(true)
    expect(innHas(begins.town!, "wood")).toBeLessThan(stock.wood)
    const works = after(begins, 20, input({ interactHeld: true }))
    expect(works.projects!.kitchen!.work).toBeGreaterThan(0)
    expect(isOut(works, outside)).toBe(true)
    expect(stateOf(works, world)).not.toBeNull()
  })

  it("has the first hot dinner at its hour, and doesn't wait for the other", () => {
    const early = atTime(begun(PLAYERS), DINNER.at - 2)
    const first = until(withOneOut(early), (state) => isDinnerOn(state, config))
    expect(timeOf(first, config) % (24 * 60)).toBeLessThan(DINNER.at + 1)
    expect(first.dinner!.isFirst).toBe(true)
    expect(first.town!.hasDined).toBe(true)
    expect(isOut(first, outside)).toBe(true)
    expect(stateOf(first, world)).not.toBeNull()
  })

  it("has it wait while both are out", () => {
    const early = atTime(begun(PLAYERS), DINNER.at - 2)
    const out = goOut(withOneOut(early), withOneOut(early).town!, false, [
      inside,
    ])
    const due = after(atTime(out, DINNER.at + 1), 2)
    expect(isDinnerOn(due, config)).toBe(false)
    expect(due.town!.hasDined).toBeUndefined()
  })

  /** Behind the desk, with nobody there to talk to, and money. */
  const atDesk = () => {
    const state = atTime(
      withAt(begun(PLAYERS), behindDesk(world, config)!, inside),
      NOON,
    )
    const day = dayOf(timeOf(state, config), config)
    return withOneOut({
      ...state,
      guests: state.guests.filter(({ place }) =>
        Object.hasOwn(world.guestRooms, roomAt(world, place)),
      ),
      earned: { inAll: 500, day, onDay: 0 },
    })
  }

  it("opens the shop, hires there, and has them paid once as each comes home late", () => {
    const open = after(atDesk(), 1, { [inside]: pressing })
    const own = open.players.find(({ id }) => id === inside)!
    expect(pageOf(own)).toBe("shop")
    const hired = after(
      after(open, config.closeSteps + 1),
      1,
      input({ choice: LYLE }),
    )
    expect(hired.handyman).toBeDefined()
    expect(isOut(hired, outside)).toBe(true)
    const day = dayOf(timeOf(hired, config), config)
    const handyman = { ...hired.handyman!, hired: [day] }
    const late = atTime({ ...hired, handyman }, DAY.midnight + 60)
    const both = goOut(late, late.town!, false, [inside])
    const paidFor = (state: WholeState) => state.spent.wages - late.spent.wages
    const one = comeIn(world, both, [outside], "home", config)
    expect(paidFor(one)).toBe(config.handyman.perDay)
    const other = comeIn(world, one, [inside], "down", config)
    expect(paidFor(other)).toBe(config.handyman.perDay)
  })
})
