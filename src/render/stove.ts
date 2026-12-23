import { PlaneGeometry, type BufferGeometry } from "three"
import {
  BRASS,
  block,
  cover,
  glazed,
  polished,
  rod,
  spindle,
  type Area,
  type Corner,
} from "./shapes"

/*
 * An iron stove to warm up at, with its back to the north. Its pipe goes up
 * and into the wall behind it.
 */

const IRON = { body: 0x3b4149, trim: 0x525a63, dark: 0x23272d }
const SLATE = 0x66757c
const ENAMEL = 0x3f74a3

const iron = (...args: Parameters<typeof block>) =>
  cover(block(...args), "plain", 0.6)

/** How high its top is, to boil water on. */
const TOP = 0.8
const PIPE = { radius: 0.07, bend: 1.52 }
/** Where one sees the fire, from its middle to each side and up the front. */
const DOOR = { half: 0.2, bottom: 0.3, top: 0.62 }

/** Where the parts of a stove are that others go by. */
const stoveOn = ({ x, z, width }: Area) => ({
  ...{ middle: x + width / 2, half: 0.33 },
  ...{ back: z + 0.12, face: z + 0.66 },
})

/** The middle of its door, which wood goes in by. */
export const stoveDoorOf = (area: Area) => {
  const { middle, face } = stoveOn(area)
  return { x: middle, z: face }
}

/** To keep water hot in. */
const kettle = (x: number, z: number) => {
  const at = (profile: readonly Corner[]) =>
    glazed(
      spindle(
        { x, z },
        profile.map(([out, up]) => [out, TOP + up]),
        ENAMEL,
        14,
      ),
    )
  return [
    at([
      [0, 0],
      [0.1, 0],
      [0.115, 0.03],
      [0.1, 0.1],
      [0.05, 0.135],
      [0.018, 0.14],
      [0.02, 0.165],
      [0, 0.17],
    ]),
    glazed(
      rod(
        [
          [x + 0.09, TOP + 0.04, z + 0.02],
          [x + 0.15, TOP + 0.08, z + 0.035],
          [x + 0.18, TOP + 0.13, z + 0.04],
        ],
        ...([0.018, ENAMEL] as const),
      ),
    ),
    rod(
      [
        [x - 0.085, TOP + 0.1, z],
        [x - 0.06, TOP + 0.21, z],
        [x + 0.06, TOP + 0.21, z],
        [x + 0.085, TOP + 0.1, z],
      ],
      ...([0.013, 0x2b2320] as const),
    ),
  ]
}

export const stove = (area: Area): BufferGeometry[] => {
  const { x, z, width, depth } = area
  const { middle, half, back, face } = stoveOn(area)
  const deep = face - back
  const pipe = { x: middle, z: z + 0.22 }
  const across = (more: number, from: number): Area => ({
    ...{ x: middle - half - more, width: 2 * (half + more) },
    ...{ z: back + from, depth: deep - from + more },
  })
  const { half: wide, bottom, top } = DOOR
  return [
    // Stone under it, for what falls out
    cover(
      block(
        { x: x + 0.05, z: z + 0.02, width: width - 0.1, depth: depth - 0.04 },
        ...([0, 0.035, SLATE, 0.015] as const),
      ),
      ...(["plain", 0.4] as const),
    ),
    ...[-1, 1].flatMap((side) =>
      [back + 0.07, face - 0.06].map((south) =>
        cover(
          spindle(
            { x: middle + side * (half - 0.05), z: south },
            [
              [0.045, 0.035],
              [0.025, 0.1],
              [0.05, 0.2],
            ],
            ...([IRON.dark, 8] as const),
          ),
          ...(["plain", 0.6] as const),
        ),
      ),
    ),
    iron(across(0.03, 0), 0.17, 0.06, IRON.trim, 0.02),
    iron(across(0, 0), 0.2, TOP - 0.24, IRON.body, 0.05),
    iron(across(0.05, -0.02), TOP - 0.055, 0.055, IRON.trim, 0.022),
    // A frame around the fire, and bars in front of it
    ...(
      [
        [-wide - 0.045, 0.045, bottom - 0.045, top - bottom + 0.09],
        [wide, 0.045, bottom - 0.045, top - bottom + 0.09],
        [-wide, 2 * wide, bottom - 0.045, 0.045],
        [-wide, 2 * wide, top, 0.045],
      ] as const
    ).map(([from, size, low, tall]) =>
      iron(
        { x: middle + from, z: face - 0.01, width: size, depth: 0.045 },
        ...([low, tall, IRON.trim, 0] as const),
      ),
    ),
    ...[-0.12, -0.04, 0.04, 0.12].map((by) =>
      iron(
        { x: middle + by - 0.009, z: face + 0.008, width: 0.018, depth: 0.015 },
        ...([bottom, top - bottom, IRON.dark, 0] as const),
      ),
    ),
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0.012, 0],
          [0.026, 0.03],
          [0, 0.045],
        ],
        ...([BRASS, 8] as const),
      )
        .rotateX(Math.PI / 2)
        .translate(middle + wide + 0.024, (bottom + top) / 2, face + 0.034),
    ),
    // A brass rail to dry gloves on
    polished(
      rod(
        [
          [middle - half + 0.02, TOP - 0.1, face + 0.06],
          [middle + half - 0.02, TOP - 0.1, face + 0.06],
        ],
        ...([0.014, BRASS, 1] as const),
      ),
    ),
    // The pipe, with a ring at its foot and where it bends
    cover(
      rod(
        [
          [pipe.x, TOP - 0.02, pipe.z],
          [pipe.x, PIPE.bend - 0.2, pipe.z],
          [pipe.x, PIPE.bend, pipe.z - 0.045],
          [pipe.x, PIPE.bend + 0.03, z + 0.02],
        ],
        ...([PIPE.radius, IRON.body, 14] as const),
      ),
      ...(["plain", 0.6] as const),
    ),
    ...[TOP, 1.2].map((height) =>
      cover(
        spindle(
          pipe,
          [
            [PIPE.radius, height],
            [PIPE.radius + 0.018, height + 0.008],
            [PIPE.radius + 0.018, height + 0.032],
            [PIPE.radius, height + 0.04],
          ],
          ...([IRON.trim, 16] as const),
        ),
        ...(["plain", 0.6] as const),
      ),
    ),
    ...kettle(middle - 0.17, back + 0.34),
  ]
}

/**
 * What burns in it, behind its bars. Its texture coordinates go from 0 to 1
 * over all of the fire.
 */
export const fireOf = (area: Area): BufferGeometry => {
  const { middle, face } = stoveOn(area)
  const { half, bottom, top } = DOOR
  return new PlaneGeometry(2 * half, top - bottom).translate(
    middle,
    (bottom + top) / 2,
    face + 0.004,
  )
}
