import { Group, type Material } from "three"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { createTrack } from "./animalTrack"
import { HEAD_SIZE, runningAt } from "./children"
import { makeChild, TODDLER } from "./childShapes"
import { createFigure } from "@/src/shared/render/figures"
import type { Frame } from "./frame"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import { standing, type Stance } from "@/src/shared/render/stance"
import { strideOf, walkAt } from "@/src/shared/render/stride"
import type { Here } from "./stage"

/*
 * The toddler who is on the run from bedtime, as they are drawn: one of the children,
 * made smaller, who has the time of their life. Where they are is in src/sim/toddler.ts.
 */

const SIZE = 0.5
/** How often they bob up and down as they giggle, in a second. */
const GIGGLES = 5

const LAUGHS = { eyes: 1, brows: 1, worry: 0, smile: 1, open: 1 } as const

/** They stand there and shake with laughing, but keep still with reduced motion. */
const gigglingAt = (seconds: number, isCalm: boolean): Stance => {
  const still = standing()
  const bob = isCalm ? 0 : Math.sin(2 * Math.PI * GIGGLES * seconds)
  return {
    ...still,
    // Never up off the floor
    body: { ...still.body, lean: 0.12, rise: -0.02 + 0.015 * bob },
    head: { ...still.head, tilt: 0.08 * bob },
    face: LAUGHS,
  }
}

/** They walk along, one hand up in that of whoever has caught them, or off to bed. */
const walkingAt = (walked: number, pace: number, isLed: boolean): Stance => {
  const steps = walked / (SIZE * strideOf(pace / SIZE))
  const stance = pace > 0 ? walkAt(steps, pace / SIZE) : standing()
  const { left } = stance.arms
  const up = { forward: 2.3, out: 0.35, reach: 1, elbow: 0.2 }
  return {
    ...stance,
    arms: { ...stance.arms, left: isLed ? up : left },
    face: isLed ? LAUGHS : { ...stance.face, eyes: 0.4, open: 0.4 },
  }
}

export const createToddler = (
  here: Here,
  config: Config,
  makeMaterial: () => Material,
) => {
  const shape = makeChild(TODDLER)
  const group = new Group()
  const { mesh, hold, dispose } = createFigure(shape, makeMaterial(), HEAD_SIZE)
  makeReady(mesh, "toddler", SHADED)
  mesh.scale.setScalar(SIZE)
  mesh.visible = false
  group.add(mesh)
  const follow = createTrack(here, config)

  return {
    group,
    show(
      frame: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      const { previous, current } = frame
      const { toddler } = current
      mesh.visible =
        toddler !== undefined &&
        shown.includes(roomAt(here.world, toddler.place))
      if (!toddler) return
      const { place, does, by } = toddler
      const from = previous.toddler?.place ?? place
      const holder: GameState["players"][number] | undefined =
        current.players.find(({ id }) => id === by)
      const { x, z, ground, heading, walked, pace } = follow(
        ...([frame, from, place, seconds, holder?.place] as const),
      )
      mesh.position.set(x, ground, z)
      mesh.rotation.y = heading
      if (does === "held" || does === "goesHome")
        return hold(walkingAt(walked, pace, does === "held"))
      hold(
        pace > 0
          ? runningAt(walked, pace, 0, SIZE)
          : gigglingAt(seconds, isCalm),
      )
    },
    dispose() {
      dispose()
      shape.dispose()
    },
  }
}
