import { Box3, Mesh, type Material, type Object3D } from "three"
import { inset } from "./areas"
import { HIDDEN_PER_HEIGHT } from "./camera"
import type { StandingDoor } from "./room"
import type { Area } from "./shapes"
import type { SpacePoint } from "./space"
import { createSwings } from "./swinging"

/*
 * Doors in low walls stand taller than those, so one that is shut would hide who
 * is right behind it, or mud there. It is seen through while it does.
 */

/** How much is left to see of a door that is seen through. */
const FAINT = 0.35

/** How long a door takes to fade. */
const FADE_SECONDS = 0.25

/** What shouldn't be hidden: its middle, as low as it matters, and its reach. */
export type Spot = SpacePoint & Readonly<{ reach: number }>

type Obstacle = Readonly<{ area: Area; top: number }>

/** Whether something this tall is between a spot and the camera. */
const hides = ({ area, top }: Obstacle, { x, y, z, reach }: Spot) => {
  const { width, depth, ...corner } = inset(area, -reach)
  // Towards the camera, as far to the east as to the south
  const from = Math.max(0, corner.x - x, corner.z - z)
  const to = Math.min(corner.x + width - x, corner.z + depth - z)
  return from < to && y + from / HIDDEN_PER_HEIGHT < top
}

const obstacleOf = (...objects: readonly Object3D[]): Obstacle => {
  const bounds = new Box3()
  for (const object of objects) bounds.expandByObject(object)
  const { min, max } = bounds
  const size = { width: max.x - min.x, depth: max.z - min.z }
  return { area: { x: min.x, z: min.z, ...size }, top: max.y }
}

/** Meshes that fade together, with a material that they have while they do. */
const createVeil = (meshes: readonly Mesh[], faint: Material) => {
  const solid = meshes.map(({ material }) => material)
  faint.transparent = true
  return (share: number) => {
    faint.opacity = 1 - share * (1 - FAINT)
    meshes.forEach((mesh, i) => {
      mesh.material = share > 0 ? faint : solid[i]
    })
  }
}

const meshesIn = (object: Object3D) => {
  const meshes: Mesh[] = []
  object.traverse((each) => {
    if (each instanceof Mesh) meshes.push(each)
  })
  return meshes
}

/**
 * Has these doors seen through while they hide something. Whatever is on their
 * leaves has to be there already.
 */
export const createSeeThrough = (
  doors: readonly (StandingDoor &
    Readonly<{ room: string; makeMaterial: () => Material }>)[],
) => {
  const veiled = doors.map(({ id, room, pivot, turn, frame, makeMaterial }) => {
    const shut = obstacleOf(pivot, frame)
    const before = pivot.rotation.y
    pivot.rotation.y = turn
    const open = obstacleOf(pivot)
    pivot.rotation.y = before
    return {
      ...{ id, room, shut, open, name: `${room} ${id}` },
      showLeaf: createVeil(meshesIn(pivot), makeMaterial()),
      showFrame: createVeil(meshesIn(frame), makeMaterial()),
    }
  })
  const fades = createSwings(FADE_SECONDS)
  return {
    /** It has to be asked for every picture. */
    show(
      /** For a door that is shut, and any frame. */
      spots: readonly Spot[],
      /** For a leaf that stands open, which is aside: less has to be seen. */
      pastOpen: readonly Spot[],
      rooms: readonly string[],
      openOf: (id: string) => number,
      seconds: number,
      reducedMotion: boolean,
    ) {
      const hiding: Record<string, boolean> = {}
      for (const { id, room, name, shut, open } of veiled) {
        const isShown = rooms.includes(room)
        const isHiding = isShown && spots.some((spot) => hides(shut, spot))
        hiding[`frame ${name}`] = isHiding
        hiding[`leaf ${name}`] =
          openOf(id) === 0
            ? isHiding
            : isShown && pastOpen.some((spot) => hides(open, spot))
      }
      const shareOf = fades.at(hiding, seconds, reducedMotion)
      for (const { name, showLeaf, showFrame } of veiled) {
        showLeaf(shareOf(`leaf ${name}`))
        showFrame(shareOf(`frame ${name}`))
      }
    },
    /** All seen through, for the graphics card to take that in. */
    showAll() {
      for (const { showLeaf, showFrame } of veiled) {
        showLeaf(1)
        showFrame(1)
      }
    },
  }
}
