import { describe, expect, it } from "vitest"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE } from "@/src/outside/town/sim/place"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { doing } from "../../combat/sim/yard/play"
import {
  at,
  FIELD,
  played,
  street,
  withFighter,
  withFoe,
  withNight,
  type Street,
} from "./field"

const holding = { ann: doing({}, { interactHeld: true }) }
const { x, y } = FIELD.people.baker
const beside = withFighter(street(), { x: x - TILE, y })
const does = ({ night }: Street) => night.captive?.does
const following = played(beside, NIGHT.freed.helped, holding).at(-1)!

describe("somebody shut in out there", () => {
  it("waits until somebody has held E beside them for a while", () => {
    expect(does(played(beside, 100).at(-1)!)).toBe("waits")
    expect(does(played(beside, NIGHT.freed.helped - 2, holding).at(-1)!)).toBe(
      "waits",
    )
    expect(does(following)).toBe("follows")
  })

  it("then goes where they go", () => {
    const walked = played(following, 160, { ann: doing({}, { moveX: -1 }) })
    const { yard, night } = walked.at(-1)!
    expect(farBetween(yard.fighters.ann, night.captive!)).toBeLessThan(4 * TILE)
    expect(night.captive!.x).toBeLessThan(x - 8 * TILE)
  })

  it("ducks as long as somebody dangerous is near", () => {
    const { ann } = following.yard.fighters
    const place = { x: ann.x, y: ann.y + 4 * TILE }
    const near = withFoe(following, place, { way: 3072 })
    // Whoever knows of nobody is none.
    const behind = withFoe(following, place, { way: 1024 })
    expect(does(played(behind, 3).at(-1)!)).toBe("follows")
    const gone = played(near, 40).find((each) => does(each) === "ducks")!
    expect(gone).toBeDefined()
    const alone = {
      yard: { ...gone.yard, foes: {} },
      night: gone.night,
    }
    expect(does(played(alone, 3, {}, { first: 40 }).at(-1)!)).toBe("follows")
  })

  it("has a scare first, and then runs back to where they were", () => {
    const from = withNight(following, {
      captive: { ...following.night.captive!, ...at(20, 20) },
    })
    const placed = withFighter(from, { ...at(20, 23), hearts: 6 })
    const hit = withFoe(placed, at(20, 20), { does: "runs", way: 0 })
    const [scared] = played(hit, 1)
    expect(scared.night.captive!.hurt).toBeDefined()
    expect(does(scared)).not.toBe("flees")
    const first = NIGHT.freed.spared + 5
    const again = withFoe(scared, scared.night.captive!, {
      ...{ does: "runs", way: 0, since: first },
    })
    const [fled] = played(again, 1, {}, { first })
    expect(does(fled)).toBe("flees")
    const quiet = {
      yard: { ...fled.yard, foes: {} },
      night: fled.night,
    }
    const last = played(quiet, 200, holding, { first: first + 1 }).at(-1)!
    expect(does(last)).toBe("hides")
    expect(farBetween(last.night.captive!, FIELD.people.baker)).toBeLessThan(
      TILE,
    )
    // Nobody gets them out again that night.
    const back = withFighter(last, { x: x - TILE, y })
    expect(
      does(
        played(back, 100, holding, {
          first: first + 300,
        }).at(-1)!,
      ),
    ).toBe("hides")
  })

  it("isn't there once all of them live in the inn", () => {
    expect(street().night.captive).toBeDefined()
    const { night } = withNight(street(), {})
    const { captive: _, ...rest } = night
    void _
    const without = { ...street(), night: rest }
    expect(played(without, 3).at(-1)!.night.captive).toBeUndefined()
  })
})
