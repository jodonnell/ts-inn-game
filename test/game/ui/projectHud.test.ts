import { expect, it } from "vitest"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { openingInTown } from "@/src/game/sim/opening"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { SCRUBBER_STEPS } from "@/src/game/render/scrubberSteps"
import { heightOver, projectsShownTo } from "@/src/game/ui/projectHud"
import {
  placeOfWork,
  projectsAtFirst,
  type ProjectId,
} from "@/src/sim/projects"
import { innWorld as world } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import type { Project } from "@/src/sim/state"
import { middleOf, type Place } from "@/src/sim/world"
import { HEAD_HEIGHT } from "@/src/ui/Floating"
import { begun, withAt, withTown } from "../sim/days"

/* What is still missing for something that is to be built, shown at the thing itself. */

const first = begun(["ann"], 5, false)
const by = (id: ProjectId, stage = 0): Place =>
  middleOf(placeOfWork(world, id, stage, config)!)
const withStage = (id: ProjectId, project: Project): WholeState => ({
  ...first,
  projects: { ...first.projects, [id]: project },
})
const shown = (state: WholeState) => projectsShownTo(world, state, "ann")

it("shows what a stage takes and how much of that there is, to who is by it", () => {
  for (const id of projectsAtFirst(world)) {
    const [one, ...more] = shown(withAt(first, by(id)))
    expect(more).toEqual([])
    const { takes } = config.projects[id].stages[0]
    expect(one).toMatchObject({ id, stage: 0 })
    expect(one.needs).toEqual(
      Object.entries(takes).map(([what, many]) => ({
        ...{ what, takes: many, has: 0 },
      })),
    )
  }
})

it("shows it in a wing too, once that is open", () => {
  const state = WING_TRIALS["town-wing-open"](world, {
    ...{ seed: 5, players: ["ann"] },
  })
  const [id] = Object.keys(state.projects!).filter((each) =>
    world.wings!["east-wing"].guestRooms.includes(each),
  ) as ProjectId[]
  const at = placeOfWork(worldOf(world, state), id, 0, config)!
  const [{ needs }] = shown(withAt(state, middleOf(at)))
  // There is more than enough.
  const wood = config.projects[id].stages[0].takes.wood!
  expect(needs).toEqual([{ what: "wood", takes: wood, has: wood }])
})

it("counts what is in the chest too, and never more than it takes", () => {
  const chest = [0, 1, 2].map((y) => ({ what: "wood" as const, x: 0, y }))
  const state = withAt(withTown(first, { chest }), by("kitchen"))
  expect(shown(state)[0].needs).toEqual([{ what: "wood", takes: 2, has: 2 }])
})

it("tells who has some of what is missing in their own backpack that it is there", () => {
  const packs = { ann: [{ what: "wood" as const, x: 0, y: 0 }] }
  const at = withAt(withTown(first, { packs }), by("kitchen"))
  const [{ needs, isInPack }] = shown(at)
  expect(needs[0].has).toBe(0)
  expect(isInPack).toBe(true)
  const chest = [0, 1].map((y) => ({ what: "wood" as const, x: 0, y }))
  expect(shown(withTown(at, { chest }))[0].isInPack).toBeUndefined()
  const other = withTown(at, { packs: { bob: packs.ann } })
  expect(shown(other)[0].isInPack).toBeUndefined()
})

it("shows nothing from far off, from another room, once it is paid, or in the classic game", () => {
  expect(shown(withAt(first, world.desk))).toEqual([])
  const paid = withStage("kitchen", { stage: 0, work: 5, paid: true })
  expect(shown(withAt(paid, by("kitchen")))).toEqual([])
  const { town: _, projects: __, ...usual } = first
  void [_, __]
  expect(shown(withAt(usual, by("kitchen")))).toEqual([])
})

it("shows nothing in the dark of the opening, when nobody can build", () => {
  const opening = openingInTown(world, { seed: 5, players: ["ann"] })
  const projects = first.projects
  expect(shown(withAt({ ...opening, projects }, by("kitchen")))).toEqual([])
})

it("is over all that the scrubber has on top of it, and else over one's head", () => {
  const area = { x: 0, z: 0, width: 1, depth: 1 }
  const tops = SCRUBBER_STEPS.map(([, shapeOf]) => {
    const shape = shapeOf(area)
    shape.computeBoundingBox()
    return shape.boundingBox!.max.y
  })
  expect(heightOver("scrubber")).toBeGreaterThan(Math.max(...tops))
  expect(heightOver("kitchen")).toBe(HEAD_HEIGHT)
})
