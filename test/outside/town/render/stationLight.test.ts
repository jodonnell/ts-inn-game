import { expect, it } from "vitest"
import { createShine } from "@/src/outside/town/render/building"
import { buildHouse } from "@/src/outside/town/render/houses"
import { createLampMap, type Lamp } from "@/src/outside/town/render/lampMap"
import { CHANNELS, createMason } from "@/src/outside/town/render/mason"
import { putThing } from "@/src/outside/town/render/putThing"
import { ROADSIDE_SCENERY } from "@/src/outside/town/render/roadsideScenery"
import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { wallsOf } from "@/src/outside/town/sim/map/town"
import { playedTownOf } from "@/src/outside/town/sim/theMap"

/* What burns in the station all the time, without the lamp that is about to die */

const { plan, things } = playedTownOf()
const station = plan.houses.find(({ id }) => id === "gasStation")!
const [right, front] = [station.x + station.width, station.y + station.depth]
const lamps: Lamp[] = []
const m = createMason()
const tools = { m, shine: createShine(lamps, m.placeOf), sign: () => {} }
buildHouse(tools, station, 0)
const within = things.filter(
  ({ x, y }) => x > station.x && x < right && y > station.y && y < front,
)
for (const thing of within) putThing(tools, thing, plan.houses)
const { dressing, dressHouses } = ROADSIDE_SCENERY
for (const { make } of dressing) make(tools)
dressHouses(tools)
const map = createLampMap(
  plan.size,
  wallsOf(station).filter(({ glass }) => !glass),
)
for (const each of map.light(lamps)) void each

/** On average, all over there: that of the old lamp too, if it is on */
const lightOn = ({ x, y, width, depth }: Piece, isOldOn = false) => {
  let [sum, many] = [0, 0]
  for (let px = x + 0.1; px < x + width; px += 0.2)
    for (let pz = y + 0.1; pz < y + depth; pz += 0.2) {
      sum += map.lightAt(px, pz)
      if (isOldOn) sum += map.lightAt(px, pz, CHANNELS.dying)
      many += 1
    }
  return sum / many
}
const between = station.walls![0].x
const inside = { y: station.y + 0.4, depth: station.depth - 0.8 }
const shop = { ...inside, x: station.x + 0.4, width: between - station.x - 0.8 }
const garage = { ...inside, x: between + 0.4, width: right - between - 0.8 }
const whereIs = (kind: string) =>
  within.find((each) => each.kind === kind && each.x > between)!

it("lights where work is done in the garage, whether or not its old lamp is on", () => {
  const work = {
    "the tools on the wall": {
      ...{ x: station.x + 10.9, y: station.y + 0.4, width: 2.4, depth: 0.5 },
    },
    "the drums": whereIs("barrels"),
    "the bench": whereIs("workbench"),
  }
  for (const [name, place] of Object.entries(work))
    expect(lightOn(place), name).toBeGreaterThan(lightOn(shop) / 3)
})

it("leaves the garage darker than the shop, with corners that are dark", () => {
  expect(lightOn(garage, true)).toBeLessThan(lightOn(shop) * 0.8)
  const corners = [garage.y, garage.y + garage.depth - 0.8].flatMap((y) =>
    [garage.x, garage.x + garage.width - 0.8].map((x) =>
      lightOn({ x, y, width: 0.8, depth: 0.8 }),
    ),
  )
  expect(Math.min(...corners)).toBeLessThan(lightOn(garage) / 2)
})
