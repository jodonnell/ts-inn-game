import { expect, it } from "vitest"
import type { Lamp } from "@/src/outside/town/render/lampMap"
import { createShine } from "@/src/outside/town/render/building"
import { HOUSE_LOOKS } from "@/src/outside/town/render/looks"
import { createMason } from "@/src/outside/town/render/mason"
import { FROST } from "@/src/outside/town/render/roadsideThings"
import { ROADSIDE_SCENERY } from "@/src/outside/town/render/roadsideScenery"
import { planOf } from "@/src/outside/town/sim/map/plans"

const plan = planOf()
const houseOf = (id: string) => plan.houses.find((each) => each.id === id)!

it("is of another color in the shop than over the pumps: greener, and less blue", () => {
  const greenOf = (color: number) => ((color >> 8) & 255) - (color & 255)
  const { lamps, glass } = HOUSE_LOOKS.gasStation
  expect(greenOf(glass!)).toBeGreaterThan(greenOf(FROST) + 20)
  expect(greenOf(lamps![0].color)).toBeGreaterThan(greenOf(FROST) + 20)
})

it("shines from what burns by itself there, seen or not", () => {
  const { staysLit } = ROADSIDE_SCENERY
  for (const kind of [
    "fuelPump",
    "canopyPost",
    "priceSign",
    "campTent",
    "campfire",
  ] as const)
    expect(staysLit.has(kind)).toBe(true)
  expect(staysLit.has("pine")).toBe(false)
})

it("is one red band on the ground before the canopy's name, with no white in it", () => {
  const { x, y, width, depth } = houseOf("canopy")
  const lamps: Lamp[] = []
  const m = createMason()
  const shine = createShine(lamps, m.placeOf)
  ROADSIDE_SCENERY.dressHouses({ m, shine, sign: () => {} })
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
