import { type BufferGeometry, Color, PlaneGeometry } from "three"
import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Rect, type World } from "@/src/sim/world"
import type { InnLights } from "./lights"
import { readyMesh } from "@/src/shared/render/readyMesh"
import type { createShine } from "./shine"
import {
  ball,
  block,
  BRASS,
  cover,
  IRON,
  join,
  polished,
  rod,
} from "@/src/shared/render/shapes"
import { write } from "./signs"
import { toSpace } from "@/src/shared/render/space"
import { workedOut, type Here, type Stage } from "./stage"
import { openingOf } from "./windowsAndLamps"

/*
 * The neon sign out front, on its posts against the wall across the street, its switch in
 * the manager's room, and the red light of it in the window there. While it is off only the
 * NO before VACANCY is lit, too faintly to be seen from inside: see vacancy.ts in src/sim.
 */

const RED = 0xff1c12
/** How bright its tubes are, and the light in the air around them and on the glass. */
const LEVELS = { vacancy: 3.2, no: 1.5, glow: 0.85, room: 7 }
/** How much of the sky is seen on its tubes while they are off. */
const GLASS = new Color(0x6b4a4a)

/** The board: how high over the ground it is, how tall, and how thick. */
const BOARD = { bottom: 0.92, height: 0.98, deep: 0.1, color: 0x1d2a33 }
const FRAME = { color: 0xb8473a, edge: 0.05 }
const TUBE = 0.021
/** How tall each word is, and how far up the board it starts. */
const WORDS = {
  no: { text: "NO", tall: 0.24, up: 0.61 },
  vacancy: { text: "VACANCY", tall: 0.285, up: 0.17 },
}
type Word = keyof typeof WORDS

type Foot = Readonly<{ x: number; z: number }>

/** The tubes of each letter of a word, before the board of a sign whose middle is here. */
const lettersOf = ({ x, z }: Foot, word: Word): readonly BufferGeometry[] => {
  const { text, tall, up } = WORDS[word]
  const { letters, wide } = write(text)
  const place = ([right, high]: readonly [number, number]) =>
    [
      x + (right - wide / 2) * tall,
      BOARD.bottom + up + high * tall,
      z + BOARD.deep + 0.05,
    ] as const
  return letters.map((strokes) =>
    join(
      strokes.flatMap((stroke) => {
        const points = stroke.map(place)
        return [
          ...points
            .slice(1)
            .map((to, i) => rod([points[i], to], TUBE, 0xffffff, 1)),
          // Round where it bends, and at its ends
          ...points.map(([px, py, pz]) =>
            ball({ x: px, z: pz }, py, TUBE, 0xffffff),
          ),
        ]
      }),
    ),
  )
}
const tubesOf = (foot: Foot, word: Word) => join([...lettersOf(foot, word)])

/** Its board, in a frame, on two posts. */
const boardOf = ({ x, z }: Foot, width: number): BufferGeometry => {
  const { bottom, height, deep, color } = BOARD
  const { edge } = FRAME
  const plate = (inner: number, depth: number, paint: number) =>
    cover(
      block(
        {
          ...{ x: x - width / 2 + inner, z },
          ...{ width: width - 2 * inner, depth },
        },
        ...([bottom + inner, height - 2 * inner, paint, 0.012] as const),
      ),
      ...(["plain", 0.5] as const),
    )
  const posts = [-1, 1].map((side) =>
    cover(
      block(
        {
          x: x + side * 0.36 * width - 0.035,
          z: z + 0.01,
          width: 0.07,
          depth: 0.07,
        },
        ...([0, bottom + 0.1, IRON, 0.01] as const),
      ),
      ...(["plain", 0.4] as const),
    ),
  )
  return join([
    ...posts,
    plate(0, deep - 0.02, FRAME.color),
    plate(edge, deep, color),
  ])
}

/** A plate of brass on the wall with a rocker in it, whose middle is here at the foot. */
const switchOf = ({ x, z }: Foot): BufferGeometry =>
  join([
    polished(
      block(
        { x: x - 0.09, z: z - 0.005, width: 0.18, depth: 0.025 },
        ...([1.08, 0.26, BRASS, 0.008] as const),
      ),
    ),
    cover(
      block(
        { x: x - 0.04, z: z + 0.015, width: 0.08, depth: 0.03 },
        ...([1.13, 0.1, IRON, 0.008] as const),
      ),
      ...(["plain", 0.5] as const),
    ),
  ])

/** The same where it hangs, for a line round it, or null in an inn without one. */
export const signSwitchIn = ({
  world,
  config,
}: Pick<Stage, "world" | "config">) =>
  world.vacancy
    ? {
        room: roomAt(world, footOf(world.vacancy.switch)),
        shape: switchOf(toSpace(footOf(world.vacancy.switch), 0, config)),
      }
    : null

/**
 * A sheet of light that has this share of a halo, whose middle is so far up or down from its
 * own, in halves of that.
 */
const sheet = (width: number, height: number, share = 1, off = 0) => {
  const shape = new PlaneGeometry(width, height)
  const uv = shape.getAttribute("uv")
  for (let i = 0; i < uv.count; i += 1)
    uv.setXY(
      i,
      0.5 + (uv.getX(i) - 0.5) * share,
      0.5 + (uv.getY(i) - 0.5) * share + off / 2,
    )
  return shape
}

/** The window of the room with the switch, by which the light of the sign comes in. */
const windowBeside = (world: World, map: string) => {
  const window = world.rooms[map].windows.find(
    ({ facing }) => facing === "south",
  )
  return window && openingOf(window)
}

/** What is in a wall is in the room before it. */
const footOf = ({ x, y, width, height }: Rect) => ({
  x: x + width / 2,
  y: y + height,
})

/** The middle of the pane that the light of the sign comes in by. */
const paneOf = (world: World) => {
  const opening =
    world.vacancy &&
    windowBeside(world, roomAt(world, footOf(world.vacancy.switch)))
  return (
    opening && {
      x: (opening.from + opening.to) / 2,
      y: (opening.bottom + opening.top) / 2,
      z: opening.wall,
    }
  )
}

/**
 * The sign by itself, for who shows it somewhere else: its foot is where nothing is, and it
 * looks to the south.
 */
export const signOutFront = (world: World, config = CONFIG) => {
  const foot = { x: 0, z: 0 }
  const width = (world.vacancy?.sign.width ?? 0) / config.unitsPerTile
  return {
    board: boardOf(foot, width),
    ...{ no: tubesOf(foot, "no"), vacancy: lettersOf(foot, "vacancy") },
  }
}

/** Hangs what there is of the sign in a room: itself, or its switch and its light. */
export const hangNeonSign = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
  { neon }: ReturnType<typeof createShine>,
) => {
  if (!world.vacancy) return
  const { sign, switch: button } = world.vacancy
  const groupAt = (foot: ReturnType<typeof footOf>) => ({
    spot: toSpace(foot, 0, config),
    group: roomOf(map).groupFor({ ...foot, facing: "south" }),
  })
  const light = (
    shape: BufferGeometry,
    name: string,
    of: (typeof neon)[keyof typeof neon],
  ) => {
    const mesh = readyMesh(shape, of, name)
    mesh.castShadow = false
    return mesh
  }
  /** What is only light, which nothing is hidden by. */
  const glow = (shape: BufferGeometry, name: string) => {
    const mesh = light(shape, name, neon.glow)
    mesh.raycast = () => {}
    mesh.renderOrder = 1
    return mesh
  }
  if (map === roomAt(world, footOf(sign))) {
    const out = groupAt(footOf(sign))
    const { x, z } = out.spot
    const width = sign.width / config.unitsPerTile
    const middle = BOARD.bottom + BOARD.height / 2
    out.group.add(
      meshOf(boardOf(out.spot, width), "sign out front", materialOf(map)),
      light(tubesOf(out.spot, "no"), "neon no", neon.no),
      light(tubesOf(out.spot, "vacancy"), "neon vacancy", neon.vacancy),
      glow(
        join([
          sheet(width * 1.5, 2).translate(x, middle, z + BOARD.deep + 0.09),
          // On the cobbles before it, where only the edge of it falls
          sheet(width * 1.8, 1.8, 0.5, -0.9)
            .rotateX(-Math.PI / 2)
            .translate(x, 0.04, z + 0.95),
        ]),
        "neon in street",
      ),
    )
  }
  if (map !== roomAt(world, footOf(button))) return
  const inside = groupAt(footOf(button))
  inside.group.add(
    meshOf(switchOf(inside.spot), "sign switch", materialOf(map)),
  )
  const opening = windowBeside(world, map)
  const pane = paneOf(world)
  if (opening && pane)
    inside.group.add(
      glow(
        sheet(
          ...([
            opening.to - opening.from,
            opening.top - opening.bottom,
          ] as const),
          0.75,
        ).translate(pane.x, pane.y, pane.z + 0.02),
        "neon in window",
      ),
    )
}

/** Shows how far the lamps of the inn are on, as the sign goes by their power. */
export const createNeonLight = (
  here: Here,
  {
    shine: { neon },
    lights,
  }: Readonly<{
    shine: ReturnType<typeof createShine>
    lights: Pick<InnLights, "shineIn">
  }>,
) => {
  const paneNow = workedOut(here, paneOf)
  const room = new Color()
  return (
    { noVacancy }: Pick<GameState, "noVacancy">,
    /** How bright lamps look at this hour, and how much power there is for them. */
    { dusk, power }: Readonly<{ dusk: number; power: number }>,
    sky: Color,
  ) => {
    if (!here.world.vacancy) return
    const on = noVacancy ? 0 : power
    const off = noVacancy ? power : 0
    const lit = (color: Color, level: number) =>
      color.set(RED).multiplyScalar(level)
    lit(neon.vacancy.uniforms.uLight.value, LEVELS.vacancy * on)
    lit(neon.no.uniforms.uLight.value, LEVELS.no * off)
    lit(neon.glow.uniforms.uLight.value, LEVELS.glow * on * dusk)
    for (const { uniforms } of [neon.vacancy, neon.no])
      uniforms.uDay.value.copy(GLASS).multiply(sky)
    const pane = paneNow()
    if (pane) lights.shineIn(pane, lit(room, LEVELS.room * on * dusk))
  }
}
