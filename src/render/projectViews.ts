import type { BufferGeometry, Mesh } from "three"
import { randomFrom } from "@/src/shared/sim/random"
import {
  ball,
  block,
  BRASS,
  cover,
  IRON,
  join,
  mixed,
  polished,
  rod,
  spindle,
  type Area,
} from "@/src/shared/render/shapes"
import type { Config } from "@/src/sim/config"
import { isProject, PROJECT_IDS } from "@/src/sim/projects"
import type { GameState } from "@/src/sim/state"
import type { Furniture } from "@/src/sim/world"
import { areaOf } from "./areas"
import { BOARDS } from "./barePatches"
import { frontsOfDoors } from "./doorBoards"
import { furnitureShapes, piecesOf } from "./furniture"
import { cooker, COUNTER, rangeTop, VESSEL_SHAPES } from "./kitchen"
import { partOf, PARTS } from "./projectParts"
import type { Stage } from "./stage"

/*
 * What is being built by hand, as far as it is: the kitchen, from bare frames to its pots, and
 * what leans by the door of a boarded room until it is used up. Only an inn that builds has
 * any of it, so it is made when it is first shown. The boards on such a door are in doorBoards.ts.
 */

const TIMBER = 0xb58d5c
const PLANKS = [0xd2ab78, 0xc39a66, 0xcaa26f] as const
const ZINC = 0x9aa3a6
const RUST = 0x8a4b2c
const CARD = 0xb08a5a
const SOOT = 0x3b3733

const timber = (area: Area, bottom: number, height: number, color = TIMBER) =>
  cover(block(area, bottom, height, color, 0.006), "wood", 0.1)

/** What is left of a cupboard: its corner posts, a rail around them, and a shelf below. */
const bareFrame = ({ x, z, width }: Area): BufferGeometry[] => {
  const [deep, thick, north] = [0.7, 0.06, z + 0.03]
  const [east, south] = [x + width - thick - 0.02, north + deep - thick]
  const west = x + 0.02
  const high = COUNTER - 0.05
  return [
    ...[west, east].flatMap((left) =>
      [north, south].map((back) =>
        timber(
          { x: left, z: back, width: thick, depth: thick },
          ...([0, high] as const),
        ),
      ),
    ),
    ...[north, south].map((back) =>
      timber(
        { x: west, z: back, width: width - 0.04, depth: thick },
        ...([high - 0.09, 0.09, BOARDS[0]] as const),
      ),
    ),
    timber(
      { x: west, z: north, width: width - 0.04, depth: deep },
      ...([0.14, 0.03, BOARDS[1]] as const),
    ),
  ]
}

/** Rough planks over all of it, this share of them from the west. */
const planksOver = ({ x, z, width }: Area, share: number, seed: number) => {
  const random = randomFrom(seed)
  const count = 3
  return Array.from({ length: count }, (_, i) => {
    const wide = 0.72 / count
    const long = Math.max(0, Math.min(1, share * count - i)) * width
    if (long === 0) return []
    return timber(
      {
        ...{ x: x + 0.01 * random(), z: z + 0.02 + i * wide },
        ...{ width: long, depth: wide - 0.012 },
      },
      ...([COUNTER - 0.05, 0.05, PLANKS[i]] as const),
    )
  }).flat()
}

/** Where the stove belongs: a pipe that ends there, and what it left on the floor. */
const gapForStove = ({ x, z, width }: Area) => {
  const middle = x + width / 2
  return [
    cover(
      spindle(
        { x: middle, z: z + 0.42 },
        [
          [0.44, 0.006],
          [0, 0.008],
        ],
        ...([SOOT, 14] as const),
      ),
      ...(["plain", 0] as const),
    ),
    polished(
      rod(
        [
          [middle + 0.25, 0, z + 0.1],
          [middle + 0.25, 0.42, z + 0.1],
          [middle + 0.02, 0.42, z + 0.1],
        ],
        ...([0.03, RUST, 6] as const),
      ),
    ),
    ball({ x: middle, z: z + 0.1 }, 0.42, 0.045, BRASS),
    // The box that somebody has put there since
    timber(
      { x: x + 0.12, z: z + 0.25, width: 0.55, depth: 0.42 },
      ...([0.01, 0.3, CARD] as const),
    ),
  ]
}

/** The stove as far as it is put together, from its sides to all but its ring. */
const stoveOf = (area: Area, part: number): BufferGeometry[] => {
  if (part === 0) return gapForStove(area)
  const { x, z, width } = area
  const side = (left: number) =>
    polished(
      block(
        { x: left, z: z + 0.04, width: 0.04, depth: 0.66 },
        ...([0.06, COUNTER - 0.1, ZINC, 0.004] as const),
      ),
    )
  const back = polished(
    block(
      { x: x + 0.02, z: z + 0.04, width: width - 0.04, depth: 0.04 },
      ...([0.06, COUNTER - 0.1, mixed(ZINC, IRON, 0.3), 0.004] as const),
    ),
  )
  const foot = block(
    { x: x + 0.05, z: z + 0.05, width: width - 0.1, depth: 0.62 },
    ...([0, 0.08, IRON, 0] as const),
  )
  const open = [foot, back, side(x + 0.02), side(x + width - 0.06)]
  if (part === 1) return open
  const top = block(
    { x, z: z + 0.02, width, depth: 0.72 },
    ...([COUNTER - 0.03, 0.05, IRON, 0.015] as const),
  )
  return part === 2 ? [...open, top] : cooker(area, { isDone: false })
}

/** How a piece of furniture is while the kitchen has come so far. */
const pieceOf = (
  { kind, ...piece }: ReturnType<typeof piecesOf>[number],
  { stage, part }: Readonly<{ stage: number; part: number }>,
  config: Config,
): BufferGeometry[] => {
  const area = areaOf(piece, config)
  const whole = () => furnitureShapes(kind, area, "good")
  if (OLD.includes(kind)) return whole()
  if (kind === "cooker")
    return stage > 1 ? whole() : stoveOf(area, part * stage)
  if (stage > 0) return whole()
  return [
    ...bareFrame(area),
    ...planksOver(area, part / PARTS, Math.round(area.x * 10)),
  ]
}
/** What was left there, and is still good. */
const OLD: readonly string[] = ["trash", "stool", "sink", "cabinet"]

/** The pots that were brought, as they are put where they go: one more for each part. */
const potsOf = (
  furniture: readonly Furniture[],
  part: number,
  config: Config,
) => {
  const on = (kind: Furniture["kind"]) =>
    areaOf(
      furniture.find((each) => each.kind === kind)!,
      config,
    )
  const [pot, range] = [on("pot"), on("cooker")]
  const mid = ({ x, z, width }: Area) => [x + width / 2, z + 0.38] as const
  const [[potX, potZ], [rangeX, rangeZ]] = [mid(pot), mid(range)]
  return [
    () => VESSEL_SHAPES.pot.empty().translate(potX, COUNTER, potZ),
    () => VESSEL_SHAPES.pan.empty().translate(rangeX, rangeTop, rangeZ),
    () => VESSEL_SHAPES.skillet.empty().translate(potX - 0.95, COUNTER, potZ),
  ]
    .slice(0, part)
    .map((make) => make())
}

/** What leans on the wall by a door: planks for the floor, and then pipes, fewer by the part. */
const leaningOf = (
  { stage, part }: Readonly<{ stage: number; part: number }>,
  { x, z, facing }: Readonly<{ x: number; z: number; facing: string }>,
): BufferGeometry[] => {
  if (stage === 0) return []
  const left = PARTS + 1 - part
  // Before a wall at the back, or behind a low one
  const out = facing === "north" ? -1 : 1
  const lean = (shape: BufferGeometry, i: number, slant: number) =>
    shape
      .rotateX(-0.16 * out)
      .rotateZ(slant)
      .translate(x + 0.13 * i, 0, z + 0.3 * out)
  if (stage === 1)
    return Array.from({ length: left }, (_, i) =>
      lean(
        timber(
          { x: -0.09, z: -0.0125, width: 0.18, depth: 0.025 },
          ...([0, 1.25 - 0.09 * (i % 3), PLANKS[i % 3]] as const),
        ),
        i,
        0.05 * ((i % 3) - 1),
      ),
    )
  return Array.from({ length: left }, (_, i) =>
    lean(
      polished(
        rod(
          [
            [0, 0, 0],
            [0, 1.3 - 0.12 * (i % 2), 0],
          ],
          ...([0.032, i % 2 ? RUST : ZINC, 8] as const),
        ),
      ),
      i,
      0.04 * ((i % 3) - 1),
    ),
  )
}

/** A mesh whose shape is made anew as this changes, and which is gone while there is none. */
const changing = (
  { meshOf, materialOf }: Stage,
  map: string,
  name: string,
  addTo: { add: (mesh: Mesh) => unknown },
) => {
  let mesh: Mesh | undefined
  let was = ""
  return (is: string, make: () => BufferGeometry[]) => {
    if (is === was) return
    was = is
    const shapes = is === "" ? [] : make()
    if (mesh) mesh.visible = shapes.length > 0
    if (shapes.length === 0) return
    const shape = join(shapes)
    if (!mesh) {
      mesh = meshOf(shape, name, materialOf(map))
      addTo.add(mesh)
      return
    }
    mesh.geometry.dispose()
    mesh.geometry = shape
  }
}

export const createProjectViews = (stage: Stage, map: string) => {
  const { world, config, roomOf } = stage
  const { group, furniture } = roomOf(map)
  const room = world.rooms[map]
  const showKitchen = changing(stage, map, "kitchen being built", group)
  const byDoor = frontsOfDoors(stage, map).flatMap(
    ({ room, middle, wall, facing }) => {
      const id = PROJECT_IDS.find((each) => each === room)
      if (!id) return []
      const show = changing(stage, map, `beside the door of ${id}`, group)
      return [{ id, at: { x: middle + 0.72, z: wall, facing }, show }]
    },
  )
  return (state: Pick<GameState, "projects">) => {
    if (map === world.kitchen) {
      const project = state.projects?.kitchen
      if (furniture) furniture.visible = project === undefined
      const how = project && {
        ...{ stage: project.stage, part: partOf("kitchen", project, config) },
      }
      showKitchen(how ? `${how.stage} ${how.part}` : "", () => [
        ...piecesOf(room).flatMap((piece) => pieceOf(piece, how!, config)),
        ...(how!.stage === 2 ? potsOf(room.furniture, how!.part, config) : []),
      ])
    }
    for (const { id, at, show } of byDoor) {
      const project = isProject(state, id) ? state.projects![id] : undefined
      const how = project && {
        ...{ stage: project.stage, part: partOf(id, project, config) },
      }
      show(how ? `${how.stage} ${how.part}` : "", () => leaningOf(how!, at))
    }
  }
}
