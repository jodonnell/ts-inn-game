import type { BufferGeometry } from "three"
import {
  ball,
  block,
  cover,
  IRON,
  polished,
  rod,
} from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import { randomFrom } from "@/src/shared/sim/random"
import { PROJECT_IDS, type ProjectId } from "@/src/sim/projects"
import type { GameState } from "@/src/sim/state"
import { groupAt, timberOf } from "./buildingSite"
import { changing } from "./changing"
import { partOf, PARTS } from "./projectParts"
import type { Stage } from "./stage"
import { lampSpots } from "./windowsAndLamps"

/*
 * What is seen of a wing that is won back by hand: what lies before its way in, less of it with
 * each part of the work, and then the wires for the lamps of its hallway, more of them. Both
 * are gone once that is done. See projects.ts in src/sim.
 */

const PLANKS = [0xa98a63, 0x8f7049, 0xb99c74] as const
const PLASTER = [0xcfc6b4, 0xb9ae99, 0xddd5c6] as const
const CARD = 0xb08a5a
const TICKING = [0xd8cdb4, 0x7d8ea3] as const
const CABLE = 0x2c2a2e
const TIN = 0x8d989c

const wooden = (shape: BufferGeometry) => cover(shape, "wood", 0.1)
const plain = (shape: BufferGeometry) => cover(shape, "plain", 0.95)

/** One thing after another that is in the way, from what is on top to what is below. */
const heap = (): (() => BufferGeometry[])[] => {
  const random = randomFrom(17)
  const rubble = (from: number, to: number, high: number) =>
    Array.from({ length: 26 }, (_, i) => {
      const x = from + (to - from) * random()
      const middle = (from + to) / 2
      const slopes = 1 - (1.5 * Math.abs(x - middle)) / (to - from)
      return plain(
        ball(
          { x, z: 0.12 - 0.42 * random() },
          0.04 + high * slopes * random(),
          0.05 + 0.07 * random(),
          PLASTER[i % PLASTER.length],
          0.75,
        ),
      )
    })
  /** A plank or a beam that lies at a slant across the way */
  const fallen = (
    x: number,
    up: number,
    [turn, slant]: readonly [number, number],
    i: number,
    thick = 0.03,
  ) =>
    wooden(
      block(
        { x: -0.75, z: -0.08, width: 1.5, depth: 0.16 },
        ...([-thick / 2, thick, PLANKS[i % PLANKS.length], 0.004] as const),
      ),
    )
      .rotateZ(slant)
      .rotateY(turn)
      .translate(x, up, 0)
  return [
    // A mattress on its side, with a beam that has come down on it
    () => [
      ...Array.from({ length: 5 }, (_, i) =>
        plain(
          block(
            { x: -0.8 + 0.24 * i, z: 0.02, width: 0.24, depth: 0.2 },
            ...([0.25, 0.72, TICKING[i % 2], 0.04] as const),
          ).rotateZ(0.06),
        ),
      ),
      fallen(0.1, 0.98, [0.12, 0.42], 0, 0.13),
    ],
    () => [
      wooden(
        block(
          { x: 0.3, z: -0.2, width: 0.52, depth: 0.42 },
          ...([0.2, 0.44, CARD, 0.01] as const),
        ),
      ),
      fallen(-0.1, 0.66, [-0.08, -0.3], 2),
      fallen(0.05, 0.74, [0.1, 0.2], 1),
    ],
    () => [...rubble(-0.9, 0.9, 0.85), fallen(-0.1, 0.62, [0.08, 0.16], 0)],
  ]
}

const MANY_BOARDS = 2

export const createWingWorks = (stage: Stage, map: string) => {
  const { world, config, roomOf } = stage
  const all = PROJECT_IDS.flatMap((id) => {
    const wing = world.wings?.[id]
    return wing ? [{ id, wing }] : []
  })
  const ways = all.flatMap(({ id, wing: { site, hallway } }) => {
    if (site?.room !== map || Object.hasOwn(world.rooms, hallway)) return []
    const group = groupAt(site, config)
    roomOf(map).group.add(group)
    return [{ id, show: changing(stage, map, `in the way of ${id}`, group) }]
  })
  const wires = all.flatMap(({ id, wing: { hallway } }) =>
    hallway === map && Object.hasOwn(world.rooms, hallway)
      ? [
          {
            id,
            show: changing(stage, map, `wires in ${id}`, roomOf(map).group),
          },
        ]
      : [],
  )
  const lamps = wires.length > 0 ? lampSpots(world.rooms[map]) : []
  /** The box that is open, the coil on the floor, and a cable to as many lamps as there are by now */
  const wiresOf = (part: number): BufferGeometry[] => {
    const [{ x, y }] = lamps
    const { z } = toSpace(world.rooms[map].lamps[0], 0, config)
    const wall = z + 0.01
    const last = Math.ceil((lamps.length * part) / PARTS)
    const coil = [0, 1, 2].map((i) =>
      rod(
        Array.from({ length: 13 }, (_, turn): [number, number, number] => {
          const angle = (turn / 12) * 2 * Math.PI
          return [
            x + 0.42 + (0.17 - 0.01 * i) * Math.cos(angle),
            0.03 + 0.04 * i,
            z + 0.22 + (0.17 - 0.01 * i) * Math.sin(angle),
          ]
        }),
        ...([0.022, CABLE] as const),
      ),
    )
    const low = y - 0.42
    return [
      polished(
        block(
          { x: x - 0.13, z: wall, width: 0.26, depth: 0.06 },
          ...([low - 0.3, 0.3, TIN, 0.01] as const),
        ),
      ),
      block(
        { x: x - 0.1, z: wall + 0.055, width: 0.2, depth: 0.012 },
        ...([low - 0.27, 0.24, IRON, 0] as const),
      ),
      ...coil,
      // Up from there, and along the wall from lamp to lamp
      ...lamps.slice(0, last).flatMap((lamp, i) => {
        const from =
          i === 0 ? { x, up: low } : { x: lamps[i - 1].x, up: y - 0.2 }
        return [
          rod(
            [
              [from.x, from.up, wall + 0.02],
              ...(i === 0
                ? []
                : ([[(from.x + lamp.x) / 2, y - 0.27, wall + 0.02]] as [
                    number,
                    number,
                    number,
                  ][])),
              [lamp.x, y - 0.2, wall + 0.02],
            ],
            ...([0.014, CABLE] as const),
          ),
        ]
      }),
    ]
  }
  const howOf = (state: Pick<GameState, "projects">, id: ProjectId) => {
    const project = state.projects?.[id]
    return project && { ...project, part: partOf(id, project, config) }
  }
  return (state: Pick<GameState, "projects">) => {
    for (const { id, show } of ways) {
      const how = howOf(state, id)
      show(how?.stage === 0 ? `${how.part}` : "", () => [
        ...timberOf(Math.max(0, MANY_BOARDS - how!.part)),
        ...heap()
          .slice(how!.part)
          .flatMap((make) => make()),
      ])
    }
    for (const { id, show } of wires) {
      const how = howOf(state, id)
      show(how?.stage === 1 ? `${how.part}` : "", () => wiresOf(how!.part))
    }
  }
}
