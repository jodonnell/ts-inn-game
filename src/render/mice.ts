import type { Material, Mesh } from "three"
import type { Config } from "@/src/sim/config"
import { isLoose } from "@/src/sim/mice"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { lump } from "./bodies"
import type { Frame } from "./frame"
import { cover, join, rod } from "./shapes"
import { distance, placeBetween, turnTowards } from "./smoothing"
import { toSpace } from "./space"

/*
 * The mice that are about, each where it is and facing the way it runs.
 */

const [FUR, PINK, BLACK] = [0xaeb9d6, 0xf598a6, 0x17120f]

/** Much larger than life, so that it is seen at once: it looks to the south. */
export const mouseShape = () =>
  join(
    [
      lump([0, 0.16, -0.06], [0.14, 0.14, 0.22], FUR),
      lump([0, 0.2, 0.17], [0.11, 0.1, 0.13], FUR),
      ...[-1, 1].flatMap((side) => [
        lump([side * 0.1, 0.31, 0.12], [0.085, 0.085, 0.025], PINK),
        lump([side * 0.06, 0.24, 0.27], [0.02, 0.025, 0.02], BLACK),
      ]),
      lump([0, 0.19, 0.31], [0.025, 0.025, 0.025], PINK),
      rod(
        [
          [0, 0.1, -0.25],
          [0.12, 0.05, -0.45],
          [-0.05, 0.05, -0.7],
        ],
        0.02,
        PINK,
      ),
    ].map((part) => cover(part, "plain", 0)),
  )

export const createMice = (
  world: World,
  config: Config,
  /** Each its own mesh, by the name of what it is. */
  meshOf: (name: string) => Mesh,
  materialOf: (room: string) => Material,
) => {
  const mice = Object.entries(world.guestRooms).flatMap(([room, { mouse }]) =>
    mouse
      ? [{ room, mesh: meshOf(`${room}: mouse`), heading: 0, last: 0 }]
      : [],
  )
  /** The place of one in a state, if it is about. */
  const placeIn = ({ mice }: Frame["current"], room: string) => {
    const mouse = mice[room]
    return isLoose(mouse) ? mouse.place : undefined
  }

  return {
    meshes: mice.map(({ mesh }) => mesh),
    show(
      { previous, current, alpha }: Frame,
      shown: readonly string[],
      seconds: number,
    ) {
      for (const each of mice) {
        const { room, mesh } = each
        const place = placeIn(current, room)
        const here = place && roomAt(world, place)
        mesh.visible = here !== undefined && shown.includes(here)
        const passed = Math.max(0, seconds - each.last)
        each.last = seconds
        if (!place || here === undefined) continue
        const from: Place = placeIn(previous, room) ?? place
        if (distance(from, place) > 0) {
          const way = Math.atan2(place.x - from.x, place.y - from.y)
          each.heading = turnTowards(each.heading, way, passed)
        }
        mesh.material = materialOf(here)
        const { x, z } = toSpace(placeBetween(from, place, alpha), 0, config)
        mesh.position.set(x, 0, z)
        mesh.rotation.y = each.heading
      }
    },
  }
}
