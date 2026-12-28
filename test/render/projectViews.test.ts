import type { Object3D } from "three"
import { describe, expect, it } from "vitest"
import { createInnScene } from "@/src/render/innScene"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { withProjects } from "@/src/sim/projects"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type Project } from "@/src/sim/state"
import { shownIn } from "../shared/render/looking"
import { still } from "./still"

/* What is seen of something that is being built, by how far it is. */

describe("what is being built", () => {
  const { scene, show } = createInnScene(innWorld)
  const kitchen = innWorld.kitchen!
  const state = withProjects(
    innWorld,
    createGame(innWorld, { seed: 1, players: ["ann"] }),
    ["kitchen", "room-4"],
  )
  const seenAt = (
    place: Readonly<{ x: number; y: number }>,
    projects: Record<string, Project>,
  ) => {
    // As it is once all has been made ready to be drawn
    scene.traverse((each: Object3D) => {
      if (each.name) each.visible = true
    })
    const players = [{ id: "ann", place }]
    show(still({ ...state, players, projects }), "ann")
    return shownIn(scene)
  }
  const inKitchen = innWorld.rooms[kitchen].markers.entrance

  it("has nothing to cook with in a kitchen that isn't there yet", () => {
    const seen = seenAt(inKitchen, { kitchen: { stage: 0, work: 0 } })
    expect(seen).toContain("kitchen being built")
    for (const name of [
      ...["pan on the cooker", "pot of soup", "skillet on its plate"],
      ...["press for juice", "tray 1 on its shelf", "slices of bread"],
    ])
      expect(seen).not.toContain(name)
  })

  it("has fewer boards on the door of a room by the work on it, and then none", () => {
    const { hallwayEntrance } = innWorld.guestRooms["room-4"]
    const planks = `planks ${doorOf(innWorld, "room-4")!.id}`
    const { workSteps } = CONFIG.projects["room-4"].stages[0]
    const all: Project[] = [
      { stage: 0, work: 0 },
      { stage: 0, work: 0.5 * workSteps, paid: true },
      { stage: 0, work: workSteps - 1, paid: true },
      { stage: 1, work: 0 },
    ]
    const boards = all.map((project) => {
      const seen = seenAt(hallwayEntrance, { "room-4": project })
      if (!seen.includes(planks)) return 0
      let count = 0
      scene.traverse((each) => {
        if (each.name === planks && "geometry" in each)
          count = (each.geometry as { drawRange: { count: number } }).drawRange
            .count
      })
      return count
    })
    expect(boards.at(-1)).toBe(0)
    expect(boards).toEqual([...new Set(boards)].toSorted((a, b) => b - a))
    expect(boards).toHaveLength(4)
  })
})
