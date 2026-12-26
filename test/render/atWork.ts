import {
  Box3,
  Mesh,
  Raycaster,
  Vector3,
  type Object3D,
  type SkinnedMesh,
} from "three"
import { JOINTS } from "@/src/render/figures"
import { FURNITURE } from "@/src/render/furniture"
import { createInnScene, type InnScene } from "@/src/render/innScene"
import { join } from "@/src/render/shapes"
import { toSpace } from "@/src/render/space"
import { BODY, HEAD } from "@/src/render/stance"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import type { Job } from "@/src/sim/jobs"
import type { GameState } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { findRoom, type Place, type Rect, type World } from "@/src/sim/world"
import { still } from "./still"

/*
 * People at a job that they step up to, as they are drawn: for tests of how it looks.
 */

const { playerHalfSize, stepsPerSecond, unitsPerTile } = CONFIG

/** So far apart are the places that are tried, in tiles. */
const APART = 0.25

/** Everywhere that one can stand to work on something, `working` there. */
export const standsFor = (
  world: World,
  { x, y, width, height }: Rect,
  type: Job["type"],
  working: (places: readonly Place[]) => GameState,
): Place[] => {
  const along = (from: number, size: number) => {
    const least = from - 2 * unitsPerTile
    const beside = [from - playerHalfSize - 1, from + size + playerHalfSize + 1]
    const count = (size / unitsPerTile + 4) / APART
    const all = Array.from({ length: count + 1 }, (_, i) =>
      Math.round(least + i * APART * unitsPerTile),
    )
    return [...all, ...beside]
  }
  return along(x, width).flatMap((east) =>
    along(y, height)
      .map((south) => ({ x: east, y: south }))
      .filter((place) => {
        if (findRoom(world, place) === undefined) return false
        const state = working([place])
        if (isStuckIn(world, state.doors, place, CONFIG, state.junk))
          return false
        const { hold } = interactionsOf(world, state, state.players[0], CONFIG)
        return hold?.type === type
      }),
  )
}

/** The inn, built once it is needed, in which the time goes on. */
export const createStage = (world: World) => {
  let inn: InnScene | undefined
  let step = 0
  const found = new Map<string, Object3D>()
  const isIn = (scene: Object3D, thing: Object3D | null): boolean =>
    thing === scene || (thing !== null && isIn(scene, thing.parent))
  /** Looks through the whole inn only for what it hasn't found before. */
  const named = (name: string) => {
    const { scene } = inn!
    const known = found.get(name)
    if (known?.name === name && isIn(scene, known)) return known
    const thing = scene.getObjectByName(name)!
    found.set(name, thing)
    return thing
  }
  const boneOf = (id: string, name: (typeof JOINTS)[number]) => {
    const mesh = named(id) as SkinnedMesh
    return mesh.skeleton.bones[JOINTS.indexOf(name)]
  }
  return {
    boneOf,
    named,
    /** Back to the first morning, for the next test: what there is to do changes by night. */
    startOver() {
      step = 0
    },
    /** What was shown last. */
    shown: () => inn!.scene,
    /**
     * Shows this so many steps after what was shown before. Where each thing of
     * the whole inn is isn't worked out here, as that takes longer than all else:
     * whoever asks for a place works out that one.
     */
    showAt(state: GameState, passed: number, isCalm = false) {
      inn ??= createInnScene(world)
      step += passed
      const now = { ...state, step }
      const [viewer] = state.players
      inn.show(still(now), viewer.id, isCalm)
      return inn.scene
    },
    spotOf: (name: string) => named(name).getWorldPosition(new Vector3()),
    handsOf: (id: string) =>
      (["leftForearm", "rightForearm"] as const).map((name) =>
        boneOf(id, name).localToWorld(new Vector3(0, -BODY.arm.lower, 0)),
      ),
    headOf: (id: string) =>
      boneOf(id, "head").localToWorld(new Vector3(0, HEAD.y - BODY.neck, 0)),
    /** Every corner of their body and head. */
    cornersOf(id: string) {
      const joints = ["body", "head"] as const
      const own = new Set(joints.map((name) => JOINTS.indexOf(name)))
      const mesh = named(id) as SkinnedMesh
      mesh.updateWorldMatrix(true, false)
      mesh.updateMatrixWorld(true)
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes
      return Array.from({ length: position.count }, (_, i) => i)
        .filter((i) => {
          const share = [0, 1, 2, 3]
            .filter((by) => own.has(skinIndex.getComponent(i, by)))
            .reduce((sum, by) => sum + skinWeight.getComponent(i, by), 0)
          return share > 0.5
        })
        .map((i) => mesh.getVertexPosition(i, new Vector3()))
        .map((point) => mesh.localToWorld(point))
    },
    dispose: () => inn?.dispose(),
  }
}

/** Shows them at work for so many steps, once they are there, and looks at each. */
export const watch = (
  { showAt }: ReturnType<typeof createStage>,
  state: GameState,
  steps: number,
  look: () => void,
) => {
  showAt(state, stepsPerSecond)
  for (let i = 0; i < steps; i += 1) {
    showAt(state, 1)
    look()
  }
}

/** Says how far a point is under the top of a piece of furniture there, if it is at all. */
export const depthsIn = (
  kind: keyof typeof FURNITURE,
  { width, height, ...corner }: Rect,
) => {
  const { x, z } = toSpace(corner)
  const size = { width: width / unitsPerTile, depth: height / unitsPerTile }
  const piece = new Mesh(join(FURNITURE[kind]({ x, z, ...size })))
  const around = new Box3().setFromObject(piece)
  const down = new Vector3(0, -1, 0)
  return (point: Vector3) => {
    if (!around.containsPoint(point)) return 0
    const above = point.clone().setY(around.max.y + 1)
    const [top] = new Raycaster(above, down).intersectObject(piece)
    return top ? Math.max(0, top.point.y - point.y) : 0
  }
}
