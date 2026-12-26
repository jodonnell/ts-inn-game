import { Group, type BufferGeometry, type Material } from "three"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { roomAt } from "@/src/sim/world"
import { createTrack } from "./animalTrack"
import { lump } from "@/src/shared/render/bodies"
import type { Frame } from "./frame"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import { cover, cutout, join, type Corner } from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"
import type { Here } from "./stage"

/*
 * The bat while it is about: larger than life, as the mouse is, for all to see it at once.
 * It is a body and two stiff wings that flap, over everybody's heads.
 */

const FUR = 0xa98fd0
const SKIN = 0xe07fb4
const EAR = 0xffc2d6
const WHITE = 0xfffaf0
const BLACK = 0x17120f

/** Lighter than any bat, to be seen in the dark, and so much larger than it is built. */
const SIZE = 1.6

/** One wing from where it starts, outwards and ahead, scalloped behind. */
const WING: readonly Corner[] = [
  ...([
    [0, 0.07],
    [0.15, 0.17],
    [0.34, 0.13],
    [0.52, 0],
  ] as const),
  ...([
    [0.47, -0.14],
    [0.38, -0.07],
    [0.3, -0.19],
    [0.21, -0.09],
    [0.12, -0.18],
    [0, -0.1],
  ] as const),
]
/** Where a wing starts, to the side of its middle. */
const SHOULDER = 0.06

/** How high it flies, how far it bobs, and how often it does and flaps in a second. */
const FLIES = { height: 1.45, bobs: 0.09, perSecond: 0.9, flaps: 4.5 }
/** How far its wings are up in the middle of a flap, and how much further they go. */
const BEAT = { up: 0.25, far: 0.75 }

const makeBody = (): BufferGeometry => {
  const head = SIDES.flatMap((side) => {
    const sign = signOf(side)
    return [
      lump([sign * 0.065, 0.2, 0.1], [0.04, 0.085, 0.018], FUR, {
        tilt: sign * -0.3,
      }),
      lump([sign * 0.066, 0.195, 0.115], [0.024, 0.06, 0.01], EAR, {
        tilt: sign * -0.3,
      }),
      lump([sign * 0.036, 0.09, 0.185], [0.03, 0.034, 0.02], WHITE),
      lump([sign * 0.03, 0.09, 0.204], [0.012, 0.015, 0.006], BLACK),
      lump([sign * 0.02, 0.022, 0.2], [0.007, 0.018, 0.007], WHITE),
      lump([sign * 0.03, -0.07, -0.15], [0.014, 0.014, 0.05], SKIN),
    ]
  })
  return join([
    lump([0, 0, -0.03], [0.09, 0.09, 0.15], FUR),
    lump([0, 0.07, 0.11], [0.09, 0.085, 0.085], FUR),
    lump([0, 0.05, 0.2], [0.022, 0.018, 0.016], EAR),
    ...head,
  ])
}

const makeWing = (sign: number): BufferGeometry =>
  join([
    cover(
      cutout(
        WING.map(([x, y]): Corner => [sign * x, y]),
        ...([-0.006, 0.012, SKIN] as const),
      ).rotateX(Math.PI / 2),
      "plain",
      0,
    ),
  ])

export const createBatView = (
  here: Here,
  config: Config,
  material: Material,
) => {
  const group = new Group()
  group.name = "bat"
  group.visible = false
  group.scale.setScalar(SIZE)
  group.add(readyMesh(makeBody(), material, "bat: body", SHADED))
  const wings = SIDES.map((side) => {
    const sign = signOf(side)
    const wing = readyMesh(
      ...([makeWing(sign), material, `bat: ${side} wing`, SHADED] as const),
    )
    wing.position.set(sign * SHOULDER, 0.03, 0)
    group.add(wing)
    return { wing, sign }
  })
  const follow = createTrack(here, config)
  const placeIn = ({ bat }: GameState) => bat?.flies.place

  return {
    group,
    show(
      frame: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      const place = placeIn(frame.current)
      group.visible =
        place !== undefined && shown.includes(roomAt(here.world, place))
      if (!place) return
      const from = placeIn(frame.previous) ?? place
      const { x, z, heading } = follow(frame, from, place, seconds)
      const wave = (perSecond: number) =>
        isCalm ? 0 : Math.sin(2 * Math.PI * seconds * perSecond)
      const y = FLIES.height + FLIES.bobs * wave(FLIES.perSecond)
      group.position.set(x, y, z)
      group.rotation.y = heading
      const up = BEAT.up + BEAT.far * wave(FLIES.flaps)
      for (const { wing, sign } of wings) wing.rotation.z = sign * up
    },
  }
}
