import { expect, it } from "vitest"
import type { Lamp } from "@/src/outside/town/render/lampMap"
import { createShine } from "@/src/outside/town/render/building"
import { HOUSE_LOOKS } from "@/src/outside/town/render/looks"
import { createMason } from "@/src/outside/town/render/mason"
import { FROST } from "@/src/outside/town/render/roadsideThings"
import { createRoadsideGlow } from "@/src/outside/town/render/roadsideLight"
import { sceneryOf } from "@/src/outside/town/render/scenery"
import { planOf } from "@/src/outside/town/sim/map/plans"

const plan = planOf()
const houseOf = (id: string) => plan.houses.find((each) => each.id === id)!

const glow = createRoadsideGlow()
/** The light that lies on the ground there, as red, green and blue. */
const lightAt = (x: number, z: number) => {
  const { position, color } = glow.mesh.geometry.attributes
  const sum = [0, 0, 0]
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map(
      (at) => [position.getX(at), position.getZ(at)] as const,
    )
    const half = (p: typeof a, q: typeof a) =>
      (p[0] - x) * (q[1] - z) - (q[0] - x) * (p[1] - z)
    const all = [half(b, c), half(c, a), half(a, b)]
    const area = all[0] + all[1] + all[2]
    const shares = all.map((each) => each / area)
    if (area === 0 || shares.some((share) => share < 0)) continue
    for (const by of [0, 1, 2])
      sum[by] += shares.reduce(
        (all, share, at) => all + share * color.getComponent(i + at, by),
        0,
      )
  }
  return sum
}

it("lies cold and hard all over the pumps, whether or not somebody looks", () => {
  const { x, y, width, depth } = houseOf("canopy")
  for (const [byX, byY] of [
    [0.15, 0.2],
    [0.85, 0.2],
    [0.5, 0.5],
    [0.15, 0.8],
    [0.85, 0.8],
  ]) {
    const [red, , blue] = lightAt(x + byX * width, y + byY * depth)
    expect(blue).toBeGreaterThan(0.12)
    expect(blue).toBeGreaterThan(red)
  }
})

it("ends where the roof over the pumps does, with the dark right beside it", () => {
  const { x, y, width, depth } = houseOf("canopy")
  const within = lightAt(x + width / 2, y + depth / 2)[2]
  for (const [px, pz] of [
    [x + width / 2, y + depth + 2],
    [x + width + 2, y + depth / 2],
    [x - 2, y + depth / 2],
  ])
    expect(lightAt(px, pz)[2]).toBeLessThan(within / 4)
})

it("is of another color in the shop than over the pumps: greener, and less blue", () => {
  const greenOf = (color: number) => ((color >> 8) & 255) - (color & 255)
  const { lamps, glass } = HOUSE_LOOKS.gasStation
  expect(greenOf(glass!)).toBeGreaterThan(greenOf(FROST) + 20)
  expect(greenOf(lamps![0].color)).toBeGreaterThan(greenOf(FROST) + 20)
})

it("falls pink before the diner, and warm out of its windows", () => {
  const { x, y, width, depth } = houseOf("diner")
  const [red, green, blue] = lightAt(x + width / 2, y + depth + 1.5)
  expect(red).toBeGreaterThan(0.1)
  expect(red).toBeGreaterThan(green)
  expect(blue).toBeGreaterThan(0)
})

it("shines from what burns by itself there, seen or not, and in the old town as before", () => {
  const { staysLit } = sceneryOf(plan)
  for (const kind of [
    "fuelPump",
    "canopyPost",
    "priceSign",
    "campTent",
    "campfire",
  ] as const)
    expect(staysLit?.has(kind)).toBe(true)
  expect(staysLit?.has("pine")).toBe(false)
  expect(sceneryOf(planOf("old")).staysLit).toBeUndefined()
})

it("is one red band on the ground before the canopy's name, with no white in it", () => {
  const { x, y, width, depth } = houseOf("canopy")
  const lamps: Lamp[] = []
  const m = createMason()
  const shine = createShine(lamps, m.placeOf)
  sceneryOf(plan).dressHouses({ m, shine, sign: () => {} })
  const isRed = ({ color }: Lamp) => color >> 16 > 2 * (color & 255)
  // What is seen mirrored there, by itself
  const before = lamps
    .filter((lamp) => !lamp.isUnseen && lamp.z > y + depth - 1)
    .filter((lamp) => lamp.x > x && lamp.x < x + width)
    .toSorted((a, b) => a.x - b.x)
  const red = before.filter(isRed)
  expect(red.length).toBeGreaterThan(1)
  // Each is about a tile wide in the map, so that they are one from less than half of it apart.
  for (let i = 1; i < red.length; i += 1)
    expect(red[i].x - red[i - 1].x).toBeLessThan(0.5)
  // It fades towards its ends.
  const middle = red[Math.floor(red.length / 2)]
  for (const end of [red[0], red.at(-1)!])
    expect(end.power).toBeLessThan(middle.power / 2)
  const [from, to] = [red[0].x, red.at(-1)!.x]
  for (const lamp of before)
    if (!isRed(lamp))
      expect(lamp.x < from - 1 || lamp.x > to + 1, `at ${lamp.x}`).toBe(true)
})
