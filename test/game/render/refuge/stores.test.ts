import { Box3, MeshLambertMaterial, Vector3, type Mesh } from "three"
import { afterAll, describe, expect, it } from "vitest"
import { createStores, MOST } from "@/src/game/render/refuge/stores"
import { NOTHING } from "@/src/game/sim/refuge/begin"
import { inTown } from "@/src/game/sim/refuge/places"
import { THINGS, type Bag, type Thing } from "@/src/game/sim/refuge/state"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { REFUGE_TOWN } from "@/src/outside/town/sim/map/refuge"
import { TILE } from "@/src/outside/town/sim/place"

/* What lies on the shelf behind the diner's counter: as much of each as there is. */

const material = new MeshLambertMaterial()
const stores = createStores(material)
afterAll(() => {
  stores.dispose()
  material.dispose()
})
const begun = beginSpotter({ seed: 5, players: ["p1", "p2"] })
const show = (bag: Partial<Bag>) =>
  stores.show({
    ...begun,
    refuge: { ...begun.refuge, bag: { ...NOTHING, ...bag } },
  })
const meshOf = (thing: Thing) =>
  stores.group.getObjectByName(`stored ${thing}`) as Mesh
/** How much of its shape is drawn: that of so many pieces. */
const drawn = (thing: Thing) => {
  const mesh = meshOf(thing)
  return mesh.visible ? mesh.geometry.drawRange.count : 0
}
const partsOf = (mesh: Mesh) => mesh.geometry.getAttribute("position").count

describe.each(THINGS)("%s", (thing) => {
  it("lies there as often as there is of it, until its place is full", () => {
    show({})
    expect(drawn(thing)).toBe(0)
    show({ [thing]: 1 })
    const one = drawn(thing)
    expect(one).toBeGreaterThan(0)
    show({ [thing]: 2 })
    expect(drawn(thing)).toBe(2 * one)
    show({ [thing]: MOST[thing] + 5 })
    expect(drawn(thing)).toBe(MOST[thing] * one)
    expect(partsOf(meshOf(thing))).toBe(MOST[thing] * one)
  })
})

it("lies on the shelf, and nothing in anything else", () => {
  show({})
  const { x, y, width, depth } = REFUGE_TOWN.things.find(
    ({ kind }) => kind === "storeShelf",
  )!
  const from = inTown(begun.yard.map, { x, y })
  const [west, north] = [from.x / TILE, from.y / TILE]
  const boxes = THINGS.map((thing) => {
    const mesh = meshOf(thing)
    mesh.geometry.computeBoundingBox()
    return mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld)
  })
  const shelf = new Box3(
    new Vector3(west, 0, north),
    new Vector3(west + width, 3, north + depth),
  )
  for (const [i, box] of boxes.entries()) {
    expect(shelf.containsBox(box), THINGS[i]).toBe(true)
    for (const [k, other] of boxes.entries())
      if (k > i)
        expect(box.intersectsBox(other), `${THINGS[i]}, ${THINGS[k]}`).toBe(
          false,
        )
  }
})

it("takes few triangles, however much there is", () => {
  const all = THINGS.reduce((sum, each) => sum + partsOf(meshOf(each)) / 3, 0)
  expect(all).toBeLessThan(12_000)
})
