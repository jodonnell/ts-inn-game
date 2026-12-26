import { Group, type Material } from "three"
import type { Config } from "@/src/sim/config"
import type { Raccoon } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { createTrack } from "./animalTrack"
import type { Frame } from "./frame"
import { createMouse } from "./mouse"
import { createMouseActor, type MouseMood } from "./mouseMoves"
import { makeRaccoonShape } from "./raccoon"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import type { Here } from "./stage"

/*
 * The raccoon while it is about, where it is, and facing the way it runs or the bin that it
 * digs in.
 */

/** How many times as large as the mouse it is. */
const LARGER = 1.9
/** How it rummages: how often a second, and how far to its sides, in radians. */
const RUMMAGES = { often: 2.6, far: 0.22 }

const moodOf = ({ way, flees }: Raccoon): MouseMood => {
  if (way) return flees ? "flee" : "scurry"
  return flees ? "freeze" : "sit"
}

export const createRaccoons = (
  here: Here,
  config: Config,
  makeMaterial: () => Material,
) => {
  const shape = makeRaccoonShape()
  const { mesh, hold, dispose } = createMouse(shape, makeMaterial())
  makeReady(mesh, "raccoon", SHADED)
  mesh.visible = false
  mesh.scale.setScalar(LARGER)
  const group = new Group()
  group.add(mesh)
  const follow = createTrack(here, config)
  const act = createMouseActor(7)

  return {
    group,
    show(
      { previous, current, alpha }: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      const { raccoon } = current
      const room = raccoon && roomAt(here.world, raccoon.place)
      mesh.visible = room !== undefined && shown.includes(room)
      if (!raccoon || room === undefined) return
      const { place, does } = raccoon
      const { bin } = here.world.rooms[room]
      const { x, z, ground, heading, walked, pace } = follow(
        { previous, current, alpha },
        ...([previous.raccoon?.place ?? place, place, seconds] as const),
        does === "digs" && bin ? middleOf(bin) : undefined,
      )
      const rummages =
        does && !isCalm
          ? RUMMAGES.far * Math.sin(2 * Math.PI * RUMMAGES.often * seconds)
          : 0
      mesh.position.set(x, ground, z)
      mesh.rotation.y = heading + rummages
      hold(
        act(
          {
            ...{ mood: moodOf(raccoon), heading, towards: null },
            // In its own sizes
            ...{ walked: walked / LARGER, pace: pace / LARGER },
          },
          ...([seconds, isCalm] as const),
        ),
      )
    },
    dispose() {
      dispose()
      shape.dispose()
    },
  }
}
