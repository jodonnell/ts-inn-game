import type { BufferGeometry } from "three"
import { isRunning, shareDoneOf } from "@/src/sim/laundry"
import { cutSince, isPowerOut } from "@/src/sim/power"
import { areaOf } from "./areas"
import type { Frame } from "./frame"
import {
  block,
  glazed,
  IRON,
  join,
  polished,
  turnedSouth,
  type Area,
  type Corner,
} from "@/src/shared/render/shapes"
import type { Stage } from "./stage"
import { createLampLight, litLamp } from "./machineLamps"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { createWalkingView } from "./walkingWasher"

/*
 * The washer and the dryer in the supply closet, with their backs to the north. They
 * were never bought together: one is white and the other green. What is in them turns
 * behind the glass while they run. A row of lamps shows how far they are: the first is on
 * from the start, one more after each third, and all of them once it is done.
 */

/** How high they are: the shelf on the wall over them is clear of that. */
export const MACHINE_TOP = 0.88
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
  turnedSouth([x + width / 2 + right, height, z + FRONT], profile, color, sides)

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
          ...([0.705, 0.14, panel, 0.01] as const),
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
      // Dark behind the lamps, for their light to stand out from
      glazed(
        block(
          {
            ...{ x: x + width / 2 + STRIP.from, z: z + FRONT },
            ...{ width: STRIP.to - STRIP.from, depth: 0.018 },
          },
          ...([0.713, 0.124, STRIP.color, 0.004] as const),
        ),
      ),
      // The knob that it is set with
      polished(
        onFront(
          ...([area, [-0.305, LAMP_HEIGHT]] as const),
          [
            [0.038, 0],
            [0.032, 0.045],
            [0, 0.045],
          ],
          ...([CHROME, 10] as const),
        ),
      ),
      ...LAMPS.map(({ right }) => glazed(lampOff(area, right))),
    ]
  }

/** The lamps on the panel, in the order that they go on: where, and how they look then. */
const LAMPS = [
  { name: "red", right: -0.155, color: 0xff3b30 },
  { name: "orange", right: 0.005, color: 0xff8a1c },
  { name: "yellow", right: 0.165, color: 0xffe23d },
  { name: "green", right: 0.325, color: 0x4fe06a },
] as const
const LAMP_OFF = 0x50575b
/** What they are on: how far to the right of the middle it is. */
const STRIP = { from: -0.235, to: 0.392, color: 0x202427 }
/** How high the middle of them is, and of the knob beside them. */
const LAMP_HEIGHT = 0.775

/** From the panel to the top of a lamp: how far out, and how far before the front. */
const LAMP: readonly Corner[] = [
  [0.06, 0.01],
  [0.05, 0.045],
  [0, 0.057],
]

/** One that is off. It is smaller than one that is on, which hides it. */
const lampOff = (area: Area, right: number) =>
  onFront(
    ...([area, [right, LAMP_HEIGHT]] as const),
    LAMP.map(([out, high]) => [0.9 * out, Math.max(0.01, 0.9 * high)] as const),
    ...([LAMP_OFF, 14] as const),
  )

/** Where the lamps of a machine are on its front, in the order that they go on. */
export const lampsOf = ({ x, z, width }: Area) =>
  LAMPS.map(({ name, right, color }) => ({
    ...{ name, color },
    at: [x + width / 2 + right, LAMP_HEIGHT, z + FRONT] as const,
  }))

/** How many lamps are on while a machine runs that has done this share: never the last. */
const lampsWhile = (share: number) => {
  const most = LAMPS.length - 1
  return Math.min(1 + Math.floor(share * most), most)
}

export const washer = machine("washer")
export const dryer = machine("dryer")

/** Where the middle of what is in a machine is, seen through its door. */
const inDrum = ({ x, z, width }: Area) => ({
  ...{ x: x + width / 2, y: DOOR.height, z: z + FRONT + 0.04 },
})

/**
 * Sheets and towels pressed to the glass, around the middle of it, to turn about that. They are
 * all to one side of it, so that one sees them turn.
 */
const inWashing = (): BufferGeometry => {
  const { glass } = DOOR
  const lump = (angle: number, out: number, size: number, color: number) =>
    turnedSouth(
      [out * glass * Math.cos(angle), out * glass * Math.sin(angle), 0],
      [
        [size, 0],
        [0.8 * size, 0.012],
        [0, 0.02],
      ],
      color,
      9,
    )
  return join([
    lump(-1.6, 0.42, 0.095, 0xf4f1e8),
    lump(-0.6, 0.55, 0.075, 0xcfdfe8),
    lump(-2.6, 0.55, 0.075, 0x3f78b0),
    lump(0.3, 0.62, 0.05, 0xf4f1e8),
  ])
}

/** How fast what is in a washer or a dryer goes round. */
const TURNS_PER_SECOND = 0.6
/** What the washer and the dryer have in them, and their lamps, and the washer itself. */
export const createMachineViews = (stage: Stage, map: string) => {
  const { world, config, inn, roomOf, material, materialOf, meshOf } = stage
  const { furniture } = world.rooms[map]
  if (!furniture.some(({ kind }) => kind === "washer" || kind === "dryer"))
    return undefined
  const lampLight = createLampLight()
  const machines = (["washer", "dryer"] as const).flatMap((kind) => {
    const piece = furniture.find((each) => each.kind === kind)
    if (!piece) return []
    const area = areaOf(piece, config)
    // The washer may walk off, to where other lamps are: see walkingWasher.ts in src/sim/.
    const own = kind === "washer" ? material : materialOf(map)
    const load = meshOf(inWashing(), `${kind}: laundry`, own)
    const { x, y, z } = inDrum(area)
    load.position.set(x, y, z)
    const lamps = lampsOf(area).map(({ name, at, color }) => {
      const shape = litLamp(at, LAMP, color)
      const lamp = readyMesh(shape, lampLight, `${kind}: ${name}`)
      // Seen through a door before it just as the machine is
      lamp.renderOrder = -1
      return lamp
    })
    const all = [load, ...lamps]
    if (kind === "dryer") roomOf(map).group.add(...all)
    const walking =
      kind === "washer"
        ? createWalkingView(stage, [
            meshOf(join(washer(area)), kind, own),
            ...all,
          ])
        : undefined
    if (walking) inn.add(walking.group)
    return [{ kind, load, lamps, walk: walking?.show }]
  })
  const show = (
    frame: Frame,
    /** The rooms that are drawn. */
    shown: readonly string[],
    isCalm: boolean,
  ) => {
    const { current, alpha } = frame
    for (const { kind, load, lamps, walk } of machines) {
      const walker = walk && current.walker
      const isOn = isRunning(current, kind, config) && walker?.does !== "off"
      const isOut = isPowerOut(current)
      // Foam alone turns in it too.
      load.visible = current.laundry[kind] !== null || (isOn && !walker)
      const isDone = load.visible && !isOn && !walker
      const share = shareDoneOf(current, kind, config) ?? 0
      const lit = isDone ? lamps.length : isOn ? lampsWhile(share) : 0
      lamps.forEach((lamp, i) => {
        lamp.visible = !isOut && i < lit
      })
      // Without power it stays as it was.
      const step = cutSince(current.power) ?? current.step + alpha
      const seconds = step / config.stepsPerSecond
      load.rotation.z =
        isOn && !isCalm ? -((seconds * TURNS_PER_SECOND) % 1) * 2 * Math.PI : 0
      walk?.(frame, shown, isCalm)
    }
  }
  return { show, dispose: () => lampLight.dispose() }
}
