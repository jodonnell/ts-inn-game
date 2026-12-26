import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { boardAt, pinnedIn, type Pin } from "@/src/sim/stories/board"
import { isCardThere } from "@/src/sim/stories/card"
import { deskOf } from "@/src/sim/eggs"
import { roomAt } from "@/src/sim/world"
import { spotsOnTop } from "./ornaments"
import { block, join } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"
import { putOnWall } from "./windowsAndLamps"

/*
 * The board on the wall behind the desk, with what the stories of many days have left on it:
 * see board.ts in src/sim. It hangs there from the first of that on.
 */

export const STORY_BOARD = "story-board"

const CORK = 0xc89a62
const FRAME = 0x7a5232
const PIN = 0xb2403a
/** How far up it is, how high and how wide, and how much of that each thing has. */
const [LOW, HIGH, WIDE] = [1.05, 0.72, 0.96]
const PLACES = [
  ...([{ x: -0.3, up: 0.4 } as const, { x: 0.02, up: 0.44 } as const] as const),
  ...([
    { x: 0.32, up: 0.38 } as const,
    { x: -0.28, up: 0.1 } as const,
  ] as const),
  ...([{ x: 0.04, up: 0.08 } as const, { x: 0.33, up: 0.1 } as const] as const),
]

const board = () =>
  join([
    block(
      { x: -WIDE / 2, z: 0, width: WIDE, depth: 0.03 },
      ...([LOW, HIGH, FRAME] as const),
    ),
    block(
      { x: -WIDE / 2 + 0.04, z: 0.02, width: WIDE - 0.08, depth: 0.014 },
      ...([LOW + 0.04, HIGH - 0.08, CORK, 0] as const),
    ),
  ])

/** A card with a view: the sky, what is under it, and a sun, another for each. */
const SKIES = [0x9ccbe0, 0xf0b98a, 0xb9c4d8, 0xa8d5c4]
const GROUNDS = [0x3f7f9c, 0x6f8f4a, 0x5d6b8c, 0xc9a35c]
const postcard = (look: number) => {
  const [width, high] = [0.24, 0.17]
  const at = (inset: number, z: number) => ({
    ...{ x: -width / 2 + inset, z, width: width - 2 * inset, depth: 0.006 },
  })
  return [
    block(at(0, 0.036), ...([0, high, 0xfbf4df, 0] as const)),
    block(
      at(0.012, 0.04),
      ...([0.07, high - 0.082, SKIES[look % SKIES.length], 0] as const),
    ),
    block(
      at(0.012, 0.041),
      ...([0.012, 0.06, GROUNDS[look % GROUNDS.length], 0] as const),
    ),
    block(
      { x: 0.03, z: 0.042, width: 0.03, depth: 0.006 },
      ...([0.11, 0.03, 0xf7e08a, 0] as const),
    ),
  ]
}

/** A black one, by a string, with its teeth down. */
const comb = () => [
  block(
    { x: -0.002, z: 0.044, width: 0.004, depth: 0.004 },
    ...([0.06, 0.095, 0xe9dcc0, 0] as const),
  ),
  block(
    { x: -0.085, z: 0.036, width: 0.17, depth: 0.012 },
    ...([0.04, 0.026, 0x23222a, 0] as const),
  ),
  ...Array.from({ length: 12 }, (_, i) =>
    block(
      { x: -0.083 + i * 0.0142, z: 0.038, width: 0.008, depth: 0.008 },
      ...([0, 0.042, 0x23222a, 0] as const),
    ),
  ),
]

/** Two people close together, in a white frame, one of them in red. */
const photo = () => {
  const box = (x: number, width: number, z: number) => ({
    ...{ x, z, width, depth: 0.006 },
  })
  return [
    block(box(-0.09, 0.18, 0.036), ...([-0.02, 0.21, 0xfbf4df, 0] as const)),
    block(box(-0.076, 0.152, 0.04), ...([0.022, 0.154, 0x8fa79a, 0] as const)),
    ...[
      { x: -0.055, coat: 0xb2403a, skin: 0xd9b08c, high: 0.055 },
      { x: 0.002, coat: 0x4a4038, skin: 0xb9cba0, high: 0.065 },
    ].flatMap(({ x, coat, skin, high }) => [
      block(box(x, 0.054, 0.043), ...([0.022, high, coat, 0] as const)),
      block(
        box(x + 0.008, 0.038, 0.044),
        ...([0.022 + high, 0.045, skin, 0] as const),
      ),
    ]),
  ]
}

/** A yellow box that is lit from inside, with a black band. */
const taxi = () => [
  block(
    { x: -0.12, z: 0.036, width: 0.24, depth: 0.05 },
    ...([0.03, 0.11, 0xf2c53d, 0.012] as const),
  ),
  block(
    { x: -0.085, z: 0.082, width: 0.17, depth: 0.008 },
    ...([0.055, 0.055, 0xfff3c4, 0] as const),
  ),
  ...Array.from({ length: 6 }, (_, i) =>
    block(
      { x: -0.12 + i * 0.04, z: 0.084, width: 0.02, depth: 0.005 },
      ...([0.032, 0.016, 0x23222a, 0] as const),
    ),
  ),
]

const SHAPES: Readonly<
  Record<Pin["kind"], (look: number) => ReturnType<typeof postcard>>
> = { postcard, photo, comb, taxi }

/** One of them at its place, with the pin that holds it. */
const pinned = (kind: Pin["kind"], place: number) => {
  const { x, up } = PLACES[place]
  const tilt = ((place * 5) % 7) / 60 - 0.05
  const held = block(
    { x: -0.012, z: 0.046, width: 0.024, depth: 0.02 },
    ...([0.145, 0.024, PIN] as const),
  )
  return join(
    [...SHAPES[kind](place), held].map((shape) =>
      shape.rotateZ(tilt).translate(x, LOW + up, 0),
    ),
  )
}

/** Has it hang there or not, with as much on it as there is, by the state. */
export const createStoryBoardView = (
  { world, roomOf, materialOf, meshOf }: Stage,
  map: string,
  config: Config,
) => {
  const at = boardAt(world)
  if (!at || map !== roomAt(world, world.desk)) return undefined
  const [floor] = world.rooms[map].floors
  const { group } = roomOf(map)
  const hang = (shape: ReturnType<typeof board>, name: string) => {
    const onWall = putOnWall(shape, { x: floor.x, y: at.y, facing: "east" })
    const mesh = meshOf(onWall, name, materialOf(map))
    group.add(mesh)
    return mesh
  }
  let shown: readonly ReturnType<typeof hang>[] = []
  let has = ""
  return (state: GameState) => {
    if (!state.stories && has === "") return
    const pins = pinnedIn(state, config).slice(-PLACES.length)
    const now = pins.map(({ kind }) => kind).join()
    if (now === has) return
    has = now
    for (const mesh of shown) {
      group.remove(mesh)
      mesh.geometry.dispose()
    }
    shown =
      pins.length === 0
        ? []
        : [
            hang(board(), STORY_BOARD),
            ...pins.map(({ kind }, i) =>
              hang(pinned(kind, i), `${STORY_BOARD}-${i}`),
            ),
          ]
  }
}

export const STORY_CARD = "story-card"

/** A white card with a black edge, folded to stand by itself. */
const card = () =>
  join([
    block(
      { x: -0.15, z: -0.016, width: 0.3, depth: 0.016 },
      ...([0, 0.25, 0x1c1a1f, 0] as const),
    ),
    ...[-0.024, 0.001].map((z) =>
      block(
        { x: -0.125, z, width: 0.25, depth: 0.007 },
        ...([0.025, 0.2, 0xfbf6ea, 0] as const),
      ),
    ),
  ])

/** The card on the front desk, beside the bell, for as long as it has to be answered. */
export const createStoryCardView = (
  { world, roomOf, materialOf, meshOf }: Stage,
  map: string,
) => {
  if (map !== roomAt(world, world.desk)) return undefined
  const desk = deskOf(world)
  const [bell] = spotsOnTop(world.rooms[map], "bell")
  if (!desk || !bell) return undefined
  const mesh = meshOf(card(), STORY_CARD, materialOf(map))
  mesh.position.copy(bell)
  const along = desk.width > desk.height ? "x" : "z"
  mesh.position[along] += BESIDE
  // Towards where players stand
  mesh.rotation.y = along === "x" ? 0 : Math.PI / 2
  roomOf(map).group.add(mesh)
  return (state: GameState) => {
    mesh.visible = isCardThere(state)
  }
}
const BESIDE = -0.55
