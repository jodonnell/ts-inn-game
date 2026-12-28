import { Box3 } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createEventsView } from "@/src/game/render/events"
import { besideGenerator } from "@/src/game/sim/places"
import type { Hose } from "@/src/game/sim/events/state"
import type { WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { begun, withAt, withTown } from "../sim/days"

/* What is seen of what the day brought, besides people. */

let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createEventsView]] as const),
  )
})
afterAll(() => inn.dispose())

/** The boxes round all that is seen with this in its name. */
const seen = (state: WholeState, name: string) => {
  inn.show({ previous: state, current: state, alpha: 1 }, "ann")
  const all: Box3[] = []
  inn.scene.traverseVisible((each) => {
    if (each.name.startsWith(name)) all.push(new Box3().setFromObject(each))
  })
  return all
}

const at = besideGenerator(innWorld, CONFIG)!
const lobby = innWorld.desk
const withHose = (does: Hose["does"], drops: Hose["drops"]) =>
  withTown(begun(), {
    events: {
      hose: {
        ...{ who: begun().guests[0].id, does, drops },
        ...{ since: 1, took: 0, most: 100 },
      },
    },
  })

it("has a drop wherever somebody lost one, in the rooms that are seen", () => {
  const state = withHose("hides", [at, lobby])
  const [box, ...others] = seen(withAt(state, lobby), "drop")
  expect(others).toEqual([])
  expect(box.min.x * CONFIG.unitsPerTile).toBeLessThan(lobby.x)
  expect(box.max.x * CONFIG.unitsPerTile).toBeGreaterThan(lobby.x)
  expect(seen(withAt(state, at), "drop")).toHaveLength(1)
  expect(seen(withAt(begun(), lobby), "drop")).toEqual([])
})

it("has a hose between the generator and a can, while that runs", () => {
  expect(seen(withAt(withHose("siphons", []), at), "hose")).toHaveLength(1)
  expect(seen(withAt(withHose("back", []), at), "hose")).toEqual([])
})
