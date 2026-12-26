import { Group, type Mesh } from "three"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { createTrack } from "./animalTrack"
import type { Frame } from "./frame"
import { eggShape, henBody, henHead, henLeg, HIP, NECK } from "./henShapes"
import { toSpace } from "@/src/shared/render/space"
import type { Stage } from "./stage"
import { SIDES, signOf } from "@/src/shared/render/stance"

/** How often she pecks at the floor while she stands, in seconds, and for how long. */
const PECKS_EVERY = 1.7
const PECKS_FOR = 0.9
/** How many steps she takes to a tile. */
const STEPS_PER_TILE = 1.7
/** How many times as large she is as her shapes. */
const SIZE = 1.4

/** The hen, and the eggs of hers that lie about, as far as they are in view. */
export const createHenView = (stage: Stage) => {
  const { config, inn, meshOf } = stage
  const shapes = {
    ...{ body: henBody(), head: henHead(), leg: henLeg(), egg: eggShape() },
  }
  const hen = new Group()
  const head = meshOf(shapes.head, "hen's head")
  head.position.set(0, NECK.y, NECK.z)
  const legs = SIDES.map((side) => {
    const leg = meshOf(shapes.leg, "hen's leg")
    leg.position.set(signOf(side) * HIP.x, HIP.y, HIP.z)
    return leg
  })
  const body = meshOf(shapes.body, "hen")
  hen.add(body, head, ...legs)
  hen.scale.setScalar(SIZE)
  hen.visible = false
  inn.add(hen)
  const follow = createTrack(stage, config)

  /** They are used again and again, for whatever eggs there are. */
  const eggs: Mesh[] = []
  const addEgg = () => {
    const mesh = meshOf(shapes.egg, "egg")
    eggs.push(mesh)
    inn.add(mesh)
    return mesh
  }
  const showEggs = ({ hen }: GameState, shown: readonly string[]) => {
    const here = (hen?.eggs ?? []).filter(({ place }) =>
      shown.includes(roomAt(stage.world, place)),
    )
    here.forEach(({ place }, i) => {
      const { x, z } = toSpace(place, 0, config)
      const mesh = eggs[i] ?? addEgg()
      mesh.position.set(x, 0, z)
      // None lies as another does.
      mesh.rotation.y = x + 2 * z
    })
    eggs.forEach((mesh, i) => {
      mesh.visible = i < here.length
    })
  }

  return {
    /** For the graphics card to take in before any of them is there. */
    spares: Object.values(shapes),
    show(
      frame: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      const { previous, current } = frame
      showEggs(current, shown)
      const bird = current.hen?.bird
      hen.visible =
        bird !== undefined && shown.includes(roomAt(stage.world, bird.place))
      if (!bird) return
      const from = previous.hen?.bird?.place ?? bird.place
      const { x, z, heading, walked, pace } = follow(
        ...([frame, from, bird.place, seconds] as const),
      )
      hen.position.set(x, 0, z)
      hen.rotation.y = heading
      const goes = Math.min(1, pace)
      const stride = Math.PI * STEPS_PER_TILE * walked
      legs.forEach((leg, i) => {
        leg.rotation.x = 0.7 * goes * Math.sin(stride + i * Math.PI)
      })
      body.rotation.z = isCalm ? 0 : 0.1 * goes * Math.sin(stride)
      const into = seconds % PECKS_EVERY
      const isPecking = !isCalm && !bird.flees && into < PECKS_FOR
      // Twice, down to the floor and up again
      const down = isPecking
        ? Math.abs(Math.sin((2 * Math.PI * into) / PECKS_FOR))
        : 0
      head.rotation.x = 1.9 * (1 - goes) * down
      // And with each step her head goes forward, as those of hens do.
      head.position.z =
        NECK.z + (isCalm ? 0 : 0.035 * goes * Math.sin(2 * stride))
    },
  }
}
