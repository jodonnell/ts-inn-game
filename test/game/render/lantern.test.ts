import { PointLight, type Object3D } from "three"
import { afterAll, beforeAll, expect, it } from "vitest"
import { createLanternView } from "@/src/game/render/lantern"
import { atNight, openingInTown } from "@/src/game/sim/opening"
import type { WholeState } from "@/src/game/sim/state"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { NO_INPUT } from "@/src/shared/sim/input"
import { worldOf } from "@/src/sim/wings"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { runDry } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { placeOf } from "@/src/sim/world"
import { begun, until, withAt, withTown } from "../sim/days"

/* The lantern that each player has in hand wherever the power is out. */

const { unitsPerTile: TILE } = CONFIG
let inn: InnScene
beforeAll(() => {
  inn = createInnScene(
    ...([innWorld, CONFIG, undefined, undefined, undefined] as const),
    ...([undefined, undefined, [createLanternView]] as const),
  )
})
afterAll(() => inn.dispose())

const opens = openingInTown(innWorld, { seed: 5, players: ["ann", "bob"] })
const wakeUp = (state: WholeState) =>
  withTown(state, { opening: { ...state.town!.opening!, at: "seeks" } })
const awake = wakeUp(opens)
const alone = wakeUp(openingInTown(innWorld, { seed: 5, players: ["ann"] }))
const show = (state: WholeState) => {
  const drawn = atNight(innWorld, state)
  inn.show({ previous: drawn, current: drawn, alpha: 1 }, "ann")
}
const seen = (isIt: (each: Object3D) => boolean) => {
  const all: Object3D[] = []
  inn.scene.traverseVisible((each) => {
    if (isIt(each)) all.push(each)
  })
  return all
}
const lanterns = () => seen(({ name }) => name === "lantern")
/** How far the nearest light that is on is from a player, in tiles. */
const lightFrom = ({ players }: WholeState, id: string) => {
  const { place } = players.find((each) => each.id === id)!
  return Math.min(
    ...seen((each) => each instanceof PointLight && each.intensity > 0).map(
      ({ position: { x, z } }) =>
        Math.hypot(x - place.x / TILE, z - place.y / TILE),
    ),
  )
}

it("is in the hand of each, and lights where they are", () => {
  show(awake)
  expect(lanterns()).toHaveLength(2)
  for (const id of ["ann", "bob"]) expect(lightFrom(awake, id)).toBeLessThan(1)
})

it("goes with them into any room", () => {
  for (const [room, marker] of [
    ["lobby", "hallway-door"],
    ["hallway", "supply-closet-door"],
    ["lean-to", "entrance"],
  ]) {
    const place = placeOf(innWorld.rooms, { room, marker })
    const there = withAt(alone, place)
    show(there)
    expect(lanterns()).toHaveLength(1)
    expect(lightFrom(there, "ann")).toBeLessThan(1)
  }
})

it("isn't lit before they are awake", () => {
  show(opens)
  expect(lanterns()).toEqual([])
})

it("is there on any later day without power, and not on others", () => {
  const day = begun()
  show(day)
  expect(lanterns()).toEqual([])
  const dark = runDry(day)
  show({ ...dark, step: dark.step + 200 })
  expect(lanterns()).toHaveLength(1)
})

it("lights the hallway of a wing whose lamps have no power yet, and only there", () => {
  const begins = WING_TRIALS["town-wing"](innWorld, {
    ...{ seed: 5, players: ["ann"] },
  })
  const { workSteps } = CONFIG.projects["east-wing"].stages[0]
  const project = { stage: 0, work: workSteps - 1, paid: true } as const
  const holds = { ...NO_INPUT, interactPressed: true, interactHeld: true }
  const open = until(
    { ...begins, projects: { ...begins.projects, "east-wing": project } },
    ({ wings }) => wings !== undefined,
    { ann: holds },
  )
  const world = worldOf(innWorld, open)
  const { hallway } = world.wings!["east-wing"]
  inn.growTo(world)
  const place = placeOf(world.rooms, { room: hallway, marker: "way-out" })
  const inThere = withAt(open, place)
  inn.show({ previous: inThere, current: inThere, alpha: 1 }, "ann")
  expect(lanterns()).toHaveLength(1)
  expect(lightFrom(inThere, "ann")).toBeLessThan(1)
  inn.show({ previous: open, current: open, alpha: 1 }, "ann")
  expect(lanterns()).toEqual([])
  inn.growTo(innWorld)
})
