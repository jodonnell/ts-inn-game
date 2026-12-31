import { describe, expect, it } from "vitest"
import type { Refuge, RefugeState } from "@/src/game/sim/refuge/state"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { asOne } from "@/src/game/sim/spotter/seats"
import { comeHome, goOutThere } from "@/src/game/sim/spotter/trip"
import { nextOf, signsOf } from "@/src/game/ui/refuge/guide"

/* What somebody is told to do next, who has never played. */

const PLAYERS = ["p1", "p2"]
const begun = beginSpotter({ seed: 5, players: PLAYERS })
const before = asOne(begun, "p1").refuge
const home = asOne(comeHome(goOutThere(begun, "p1"), "home"), "p1").refuge
const EMPTY = Object.fromEntries(
  Object.keys(home.bag).map((each) => [each, 0]),
) as Record<keyof Refuge["bag"], number>
const withBag = (bag: Partial<Refuge["bag"]>): Refuge => ({
  ...home,
  bag: { ...EMPTY, ...bag },
})

describe("what there is to do next", () => {
  it("is to go out, or to fly, at first", () => {
    expect(nextOf(before)).toBe("leave")
  })

  it("is to give away what somebody asked for, then to eat, and then to lie down", () => {
    const { wants } = home.wishes!.mother
    expect(nextOf(withBag({ [wants]: 1, food: 1 }))).toBe("give")
    const fed = Object.fromEntries(
      Object.entries(home.wishes!).map(([who, wish]) => [
        ...[who, { ...wish, met: true }],
      ]),
    ) as Refuge["wishes"]
    const given = { ...withBag({ food: 1 }), wishes: fed }
    expect(nextOf(given)).toBe("eat")
    expect(nextOf({ ...given, ate: true })).toBe("sleep")
    expect(nextOf(withBag({}))).toBe("sleep")
  })

  it("is nothing any more from the second day on, or where nobody asks for one thing", () => {
    expect(nextOf({ ...before, day: 2 })).toBeNull()
    const { wishes: _, ...old } = before
    void _
    expect(nextOf(old)).toBeNull()
  })
})

describe("the signs in the room", () => {
  const ids = (refuge: Refuge) =>
    signsOf({ ...begun, refuge } as RefugeState).map(({ id }) => id)

  it("are at the door and the desk before one goes out", () => {
    expect(ids(before)).toEqual(["door", "station"])
  })

  it("are where the next thing is to be done in the evening", () => {
    expect(ids({ ...withBag({}), ate: true })).toEqual(["bed"])
  })
})
