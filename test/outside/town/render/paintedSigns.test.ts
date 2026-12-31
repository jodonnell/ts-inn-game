import { Color } from "three"
import { expect, it } from "vitest"
import { createShine, type Tools } from "@/src/outside/town/render/building"
import { createLampMap, type Lamp } from "@/src/outside/town/render/lampMap"
import { createMason, MOON, type Vec } from "@/src/outside/town/render/mason"
import { buildHouse } from "@/src/outside/town/render/houses"
import { putThing } from "@/src/outside/town/render/putThing"
import { ROADSIDE_SCENERY } from "@/src/outside/town/render/roadsideScenery"
import type { Sign } from "@/src/outside/town/render/signs"
import { skyAt } from "@/src/outside/town/render/sky"
import { wallsOf } from "@/src/outside/town/sim/map/town"
import { playedTownOf } from "@/src/outside/town/sim/theMap"
import { GLOWS_FROM } from "@/src/shared/render/finish"

/*
 * Paint is no lamp. Letters as bright as what glows are swallowed by their own glow, on a real
 * graphics card, and can't be read. So how bright each is by night is worked out here, by the
 * same sum as in material.ts.
 */

const { plan, things } = playedTownOf()
const lamps: Lamp[] = []
const signs: Readonly<{ sign: Sign; at: Vec; way: Vec }>[] = []
const m = createMason()
const tools: Tools = {
  ...{ m, shine: createShine(lamps, m.placeOf) },
  sign: (sign, at, _size, { faces } = {}) =>
    void signs.push({
      ...{ sign, at: m.placeOf(at) },
      way: m.wayOf(faces === "up" ? [0, 1, 0] : [0, 0, 1]),
    }),
}
const { dressing, dressHouses } = ROADSIDE_SCENERY
plan.houses.forEach((house, i) => buildHouse(tools, house, i))
for (const thing of things) putThing(tools, thing, plan.houses)
for (const { make } of dressing) make(tools)
dressHouses(tools)
const map = createLampMap(
  plan.size,
  plan.houses.flatMap((house) => wallsOf(house).filter(({ glass }) => !glass)),
)
for (const step of map.light(lamps)) void step

/** At night, and from when a day begins at each time that looks different, in the sun and under clouds */
const SKIES = [0, 0.4].flatMap((rain) =>
  [0, 6, 7, 8, 9, 12, 17.3, 18, 19].map((hour) =>
    skyAt(hour * 60, { rain, flash: 0 }),
  ),
)
const [BY_NIGHT] = SKIES
/** Red, green and blue of what is painted there in this colour. */
const seenOf = (
  color: string,
  { sign, at, way }: (typeof signs)[number],
  { sky, light, moon, moonlight, lamps, glow } = BY_NIGHT,
) => {
  const [x, y, z] = at
  const beside = [x + way[0] * 0.5, z + way[2] * 0.5] as const
  // Lamps at their brightest, whichever way they flicker, and compressed as they are there
  const all =
    lamps * [0, 1, 2].reduce((sum, by) => sum + map.lightAt(...beside, by), 0)
  const lit =
    (all / (1 + 0.3 * all)) *
    Math.exp(-Math.max(0, y - 2.3) * 0.55) *
    (0.72 + 0.28 * way[1])
  const long = Math.hypot(...MOON)
  const toMoon = way.reduce((sum, by, i) => sum + (by * MOON[i]) / long, 0)
  const own = new Color(color)
  return (["r", "g", "b"] as const).map(
    (by) =>
      own[by] *
      ((sky[by] * light + moon[by] * moonlight * Math.max(0, toMoon)) /
        Math.PI +
        lit +
        (sign.glow ?? 0) * glow),
  )
}
/** As the finish weighs them */
const brightOf = ([r, g, b]: readonly number[]) =>
  0.299 * r + 0.587 * g + 0.114 * b

it("lets no painted letter glow", () => {
  const painted = signs.filter(({ sign }) => sign.board !== undefined)
  expect(painted.length).toBeGreaterThan(10)
  const glowing = painted.flatMap((each) => {
    const { ink, board, text } = each.sign
    const most = Math.max(
      ...[ink, board!].flatMap((color) =>
        SKIES.map((sky) => brightOf(seenOf(color, each, sky))),
      ),
    )
    // With room to spare, for mist, and for a lamp beside it that isn't of the town
    return most > 0.9 * GLOWS_FROM ? [`${text.en}: ${most.toFixed(2)}`] : []
  })
  expect(glowing).toEqual([])
})

it("still has the letters of the wooden signs lighter than all about them", () => {
  const wooden = signs.filter(({ sign }) =>
    /PIE$|GAS$|SLEEP|HOLLOW|TOWNSPEOPLE/.test(sign.text.en),
  )
  expect(wooden.length).toBeGreaterThan(1)
  for (const each of wooden) {
    const [ink, board] = [each.sign.ink, each.sign.board!].map((color) =>
      brightOf(seenOf(color, each)),
    )
    expect(ink, each.sign.text.en).toBeGreaterThan(0.35)
    expect(ink, each.sign.text.en).toBeGreaterThan(5 * board)
  }
})
