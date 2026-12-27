import type { HouseId } from "@/src/outside/town/sim/map/kinds"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { AMBER } from "./building"
import { createGlow } from "./glow"
import { FROST, NEON, SICKLY } from "./roadsideThings"

const houseOf = (id: HouseId) => ROADSIDE.houses.find((each) => each.id === id)!

/** By what each of the places is known from afar, through the trees: the light that lies about it. */
export const createRoadsideGlow = () => {
  const { pool, sheet, three, finish } = createGlow()
  const canopy = houseOf("canopy")
  const { x, y, width, depth } = canopy
  // As hard as light can be: the same all over, and then none
  sheet([x + 0.2, y + 0.2, width - 0.4, depth - 0.4], 0.6, 0.13, FROST)
  pool(x + width / 2, y + depth / 2, 12, 0.025, FROST)
  // Out of the windows and the door of the shop
  const shop = houseOf("gasStation")
  const wall = shop.y + shop.depth
  for (const { side, at, wide } of shop.openings) {
    if (side !== "south" || at > 9) continue
    const [l, r] = [shop.x + at, shop.x + at + wide]
    const [a, b] = [
      [l, wall + 0.1, 0.13] as const,
      [r, wall + 0.1, 0.13] as const,
    ]
    const [c, d] = [
      [r + 0.8, wall + 3, 0] as const,
      [l - 0.5, wall + 3, 0] as const,
    ]
    three(SICKLY, a, d, c)
    three(SICKLY, a, c, b)
  }

  const diner = houseOf("diner")
  const front = diner.y + diner.depth
  // Close to its walls, and in one pool before the door: what is between stays dark.
  sheet(
    [diner.x + 0.5, front + 0.1, diner.width - 1, 0.3],
    1.5,
    0.08,
    NEON.pink,
  )
  pool(diner.x + diner.width / 2, front + 1.2, 4.2, 0.11, NEON.pink)
  sheet(
    [diner.x + diner.width + 0.1, diner.y + 1, 0.3, diner.depth - 2],
    ...([1.5, 0.08, NEON.pink] as const),
  )
  // Out of the windows, wider the further it goes
  for (const { side, at, wide } of diner.openings) {
    if (side !== "south") continue
    const [left, far] = [diner.x + at, 3.4]
    const [a, b] = [
      [left, front + 0.1, 0.14],
      [left + wide, front + 0.1, 0.14],
    ] as const
    const [c, d] = [
      [left + wide + 0.9, front + far, 0],
      [left - 0.3, front + far, 0],
    ] as const
    three(AMBER, a, d, c)
    three(AMBER, a, c, b)
  }
  return finish("light of the diner and the pumps")
}
