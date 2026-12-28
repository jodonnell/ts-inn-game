import { Color, Group, MeshBasicMaterial } from "three"
import type { WholeState } from "@/src/game/sim/state"
import { placeBetween } from "@/src/render/smoothing"
import type { MoreGlow, MoreView, Stage } from "@/src/render/stage"
import { blackoutOf } from "@/src/sim/blackout"
import { isPowerOut } from "@/src/sim/power"
import { isUnlit } from "@/src/sim/projects"
import { roomAt } from "@/src/sim/world"
import { readyMesh } from "@/src/shared/render/readyMesh"
import {
  block,
  BRASS,
  IRON,
  join,
  polished,
  rod,
} from "@/src/shared/render/shapes"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"

/*
 * The lantern that each player takes along wherever the power is out, or where there are no lamps
 * yet, and what light it gives: see `carry` in render/lights.ts.
 */

/** Beside whoever has it, on the side that the camera is on: a hand's height over the floor. */
const HELD = { x: 0.3, y: 0.34, z: 0.16 }
const FLAME = { color: 0xffb45e, strength: 9, reach: 7 }
/** What of it falls through an open door into the next room. */
const BEYOND = 0.55
/** How far its light goes up and down as it flickers. */
const FLICKERS = 0.07

/** Who has one in hand now. Until they are awake it stands there, unlit. */
const whoHasOne = (state: WholeState, { world, config }: Stage) => {
  const { town, players } = state
  if (!town || town.opening?.at === "wakes") return []
  if (!isPowerOut(state))
    return players.filter(({ place }) =>
      isUnlit(world, state, roomAt(world, place)),
    )
  return blackoutOf(state, config) === null ? players : []
}

/** It stands on its foot, whose middle is where nothing is. */
const frame = () => {
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => [x, z] as const))
  const plate = (half: number, up: number, high: number) =>
    polished(
      block(
        { x: -half, z: -half, width: 2 * half, depth: 2 * half },
        ...([up, high, BRASS, 0.01] as const),
      ),
    )
  return join([
    ...[
      plate(0.085, 0, 0.035),
      plate(0.08, 0.2, 0.03),
      plate(0.045, 0.23, 0.03),
    ],
    ...corners.map(([x, z]) =>
      rod(
        [
          [0.066 * x, 0.03, 0.066 * z],
          [0.066 * x, 0.2, 0.066 * z],
        ],
        ...([0.008, IRON] as const),
      ),
    ),
    rod(
      [
        [-0.05, 0.25, 0],
        [-0.04, 0.33, 0],
        [0.04, 0.33, 0],
        [0.05, 0.25, 0],
      ],
      ...([0.009, IRON] as const),
    ),
  ])
}
const glass = () =>
  block(
    { x: -0.055, z: -0.055, width: 0.11, depth: 0.11 },
    ...([0.035, 0.165, 0xffffff, 0.012] as const),
  )

const flickerAt = (seconds: number, whose: number) =>
  1 +
  FLICKERS *
    0.5 *
    (Math.sin(seconds * 7.3 + whose) + Math.sin(seconds * 11.9 + 2 * whose))

export const createLanternView = (stage: Stage): MoreView => {
  const group = new Group()
  const lit = new MeshBasicMaterial({
    color: new Color(FLAME.color).multiplyScalar(2.4),
  })
  const create = () => {
    const lantern = new Group().add(
      stage.meshOf(frame(), "frame of a lantern"),
      readyMesh(glass(), lit, "glass of a lantern"),
    )
    lantern.name = "lantern"
    group.add(lantern)
    return lantern
  }
  const lanterns = [create(), create()]
  let glows: readonly MoreGlow[] = []
  return {
    mesh: group,
    show(state: WholeState, shown, moment) {
      const { previous, alpha, ownAlpha = alpha } = moment.frame
      const all = whoHasOne(state, stage)
      while (lanterns.length < all.length) create()
      const lights = all.flatMap(({ id, place }, i) => {
        const before = previous.players.find((each) => each.id === id)?.place
        const along = id === moment.playerId ? ownAlpha : alpha
        const now = placeBetween(before, place, along)
        const map = roomAt(stage.world, place)
        const { x, z } = toSpace(now, 0, stage.config)
        lanterns[i].position.set(x + HELD.x, HELD.y, z + HELD.z)
        lanterns[i].visible = shown.includes(map)
        const at: SpacePoint = { x: x + HELD.x, y: 0.75, z: z + HELD.z }
        const flickers = moment.isCalm ? 1 : flickerAt(moment.seconds, 5 * i)
        return shown.map((room) => ({
          ...{ ...FLAME, at, map: room, isOwn: room === map },
          strength: FLAME.strength * flickers * (room === map ? 1 : BEYOND),
        }))
      })
      lanterns.forEach((each, i) => {
        if (i >= all.length) each.visible = false
      })
      // There are only so many lights: those around the players first.
      glows = lights
        .toSorted((one, other) => Number(other.isOwn) - Number(one.isOwn))
        .map(({ isOwn: _, ...glow }) => {
          void _
          return glow
        })
    },
    glows: () => glows,
  }
}
