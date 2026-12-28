import { Box3, Vector3 } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createEventsView } from "@/src/game/render/events"
import { besideGenerator, pieceIn } from "@/src/game/sim/places"
import type { Hose, Pantry } from "@/src/game/sim/events/state"
import { FILTER } from "@/src/game/sim/events/numbers"
import type { WholeState } from "@/src/game/sim/state"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { begun, beside, withAt, withTown } from "../sim/days"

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

it("has what is in the pantry where it is, on its legs or curled up, but not by day", () => {
  const place = innWorld.rooms["supply-closet"].markers.entrance
  const withIt = (does: Pantry["does"]) =>
    withAt(
      withTown(begun(), {
        events: {
          pantry: { ...{ does, place, to: place }, since: 1, dashes: 0 },
        },
      }),
      place,
    )
  const [box, ...others] = seen(withIt("about"), "pantry")
  expect(others).toEqual([])
  const middle = box.getCenter(new Vector3())
  const { unitsPerTile } = CONFIG
  expect(Math.abs(middle.x - place.x / unitsPerTile)).toBeLessThan(0.2)
  // It stands on the floor, and is no larger than a loaf of bread is to them.
  expect(Math.abs(box.min.y)).toBeLessThan(0.02)
  const { x, y, z } = box.getSize(new Vector3())
  expect(Math.max(x, y, z)).toBeLessThan(0.9)
  const [ball] = seen(withIt("curls"), "pantry")
  const size = ball.getSize(new Vector3())
  expect(size.y / Math.max(size.x, size.z)).toBeGreaterThan(0.8)
  expect(seen(withIt("hides"), "pantry")).toEqual([])
})

it("has more and more of what comes out of the filter before the scrubber", () => {
  const { area } = pieceIn(innWorld, "scrubber")!
  const withWork = (work: number) =>
    withAt(
      withTown(begun(), { events: { filter: { since: 1, work } } }),
      beside("scrubber"),
    )
  expect(seen(withWork(0), "out of the filter")).toEqual([])
  const [some, all] = [FILTER.takes / 4, FILTER.takes].map(
    (work) => seen(withWork(work), "out of the filter")[0],
  )
  const wide = (box: Box3) => box.max.x - box.min.x
  expect(wide(all)).toBeGreaterThan(wide(some))
  // On the floor before it
  const front = (area.y + area.height) / CONFIG.unitsPerTile
  expect(all.min.y).toBeGreaterThanOrEqual(0)
  expect(all.max.y).toBeLessThan(0.3)
  expect(all.max.z).toBeGreaterThan(front)
  expect(seen(withAt(begun(), beside("scrubber")), "out of")).toEqual([])
})
