import type { BufferGeometry } from "three"
import {
  block,
  glazed,
  join,
  polished,
  spindle,
  type Area,
  type Corner,
} from "./shapes"

/*
 * The washer and the dryer in the supply closet, with their backs to the north. They
 * were never bought together: one is white and the other green. What is in them turns
 * behind the glass while they run. Of two lamps, one is on then, and the other once it
 * is done.
 */

/** How high they are: the shelf on the wall over them is clear of that. */
export const MACHINE_TOP = 0.88
const IRON = 0x2b2f35
const CHROME = 0xc9cdd0

/** How far their fronts are from the north of their area, and in from its sides. */
const FRONT = 0.76
const SIDE = 0.05

/** Their round doors: how high the middle is, and how wide the glass and its ring are. */
const DOOR = { height: 0.42, glass: 0.2, ring: 0.27 }

const LOOKS = {
  washer: { body: 0xf1ede2, panel: 0xb9d0d8, glass: 0x35566b },
  dryer: { body: 0xa3b183, panel: 0xe6d9b0, glass: 0x4a3328 },
} as const
export type Machine = keyof typeof LOOKS

/** Something round on the front of a machine: its `profile` goes out from there. */
export const onFront = (
  { x, z, width }: Area,
  [right, height]: readonly [number, number],
  profile: readonly Corner[],
  color: number,
  sides = 24,
) =>
  spindle({ x: 0, z: 0 }, profile, color, sides)
    .rotateX(Math.PI / 2)
    .translate(x + width / 2 + right, height, z + FRONT)

const machine =
  (kind: Machine) =>
  (area: Area): BufferGeometry[] => {
    const { body, panel, glass } = LOOKS[kind]
    const { x, z, width } = area
    const wide = width - 2 * SIDE
    const box = { x: x + SIDE, z: z + 0.04, width: wide, depth: FRONT - 0.04 }
    const { height, glass: inner, ring } = DOOR
    return [
      block(
        {
          ...{ x: box.x + 0.04, z: box.z, width: wide - 0.08 },
          depth: box.depth - 0.05,
        },
        ...([0, 0.07, IRON, 0] as const),
      ),
      glazed(block(box, 0.06, MACHINE_TOP - 0.06, body, 0.03)),
      glazed(
        block(
          {
            ...{ x: box.x + 0.05, z: z + FRONT - 0.01 },
            ...{ width: wide - 0.1, depth: 0.025 },
          },
          ...([0.72, 0.11, panel, 0.01] as const),
        ),
      ),
      polished(
        onFront(
          ...([area, [0, height]] as const),
          [
            [ring, 0],
            [ring, 0.03],
            [ring - 0.02, 0.045],
            [inner, 0.03],
          ],
          CHROME,
        ),
      ),
      glazed(
        onFront(
          ...([area, [0, height]] as const),
          [
            [inner, 0.02],
            [0.6 * inner, 0.035],
            [0, 0.04],
          ],
          glass,
        ),
      ),
      // The knob that it is set with
      polished(
        onFront(
          ...([area, [-0.24, 0.775]] as const),
          [
            [0.038, 0],
            [0.032, 0.045],
            [0, 0.045],
          ],
          ...([CHROME, 10] as const),
        ),
      ),
    ]
  }

export const washer = machine("washer")
export const dryer = machine("dryer")

/** Where the lamps are on the panel, and how they look when they are on. */
const LAMPS = {
  running: { right: 0.12, color: 0xffb020 },
  done: { right: 0.27, color: 0x4fe06a },
} as const

/** One of the lamps of a machine while it is on. */
export const machineLamp = (area: Area, lamp: keyof typeof LAMPS) => {
  const { right, color } = LAMPS[lamp]
  return onFront(
    ...([area, [right, 0.775]] as const),
    [
      [0.055, 0.01],
      [0.045, 0.045],
      [0, 0.055],
    ],
    ...([color, 14] as const),
  )
}

/** Where the middle of what is in a machine is, seen through its door. */
export const inDrum = ({ x, z, width }: Area) => ({
  ...{ x: x + width / 2, y: DOOR.height, z: z + FRONT + 0.04 },
})

/**
 * Sheets and towels pressed to the glass, around the middle of it, to turn about that. They are
 * all to one side of it, so that one sees them turn.
 */
export const inWashing = (): BufferGeometry => {
  const { glass } = DOOR
  const lump = (angle: number, out: number, size: number, color: number) =>
    spindle(
      { x: 0, z: 0 },
      [
        [size, 0],
        [0.8 * size, 0.012],
        [0, 0.02],
      ],
      ...([color, 9] as const),
    )
      .rotateX(Math.PI / 2)
      .translate(
        out * glass * Math.cos(angle),
        out * glass * Math.sin(angle),
        0,
      )
  return join([
    lump(-1.6, 0.42, 0.095, 0xf4f1e8),
    lump(-0.6, 0.55, 0.075, 0xcfdfe8),
    lump(-2.6, 0.55, 0.075, 0x3f78b0),
    lump(0.3, 0.62, 0.05, 0xf4f1e8),
  ])
}
