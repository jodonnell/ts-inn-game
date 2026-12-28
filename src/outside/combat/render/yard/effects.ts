import { Group, MeshBasicMaterial, type Material } from "three"
import { GUN_STEPS } from "@/src/outside/combat/sim/raid/betters"
import type { Happening } from "@/src/outside/combat/sim/yard/happenings"
import type { FoeKind } from "@/src/outside/combat/sim/yard/state"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { lump } from "@/src/shared/render/bodies"
import {
  block,
  bothSides,
  BRASS,
  join,
  glazed,
  polished,
  post,
  rod,
  surface,
} from "@/src/shared/render/shapes"
import { createBits, type BitKind, type Bits, type Throw } from "./bits"
import { GUN } from "./flying"

/*
 * What flies about: nobody bleeds here. A guest who has had enough bursts into towels,
 * feathers, slippers and unpaid bills, and those who hunt into what they were made of.
 */

const UNITS = 3200

const any = (from: number, to: number) => from + Math.random() * (to - from)
const angleOf = (way: number) => (way / TURN) * 2 * Math.PI

/** As one of clay is, where it is wet */
const CLAY = 0x8a4630

const SHAPES = {
  feather: () =>
    bothSides(
      surface(
        2,
        4,
        (u, v) => {
          const wide = 0.055 * Math.sin(Math.PI * (0.12 + 0.86 * v))
          return [
            (u - 0.5) * 2 * wide,
            0.05 * Math.sin(v * 2.4),
            (v - 0.5) * 0.3,
          ]
        },
        (u) => (u < 0.5 ? 0xfffaf0 : 0xe8e0d0),
      ),
    ),
  towel: () =>
    bothSides(
      surface(
        5,
        4,
        (u, v) => [
          (u - 0.5) * 0.46,
          0.05 * Math.sin(u * 7) + 0.03 * Math.cos(v * 6),
          (v - 0.5) * 0.36,
        ],
        (_, v) => (v > 0.7 ? 0xff9a9a : 0xffffff),
      ),
    ),
  slipper: () =>
    join([
      lump([0, 0.03, 0], [0.065, 0.03, 0.14], 0xffffff),
      lump([0, 0.065, 0.055], [0.06, 0.045, 0.075], 0xe9d9e2),
      lump([0, 0.1, 0.1], [0.025, 0.025, 0.025], 0xfff3c4),
    ]),
  bill: () =>
    bothSides(
      surface(
        6,
        9,
        (u, v) => [(u - 0.5) * 0.2, 0.03 * Math.sin(v * 5), (0.5 - v) * 0.3],
        (u, v) => {
          const row = Math.floor(v * 9)
          if (row === 7) return 0xd8342c
          return row % 2 === 1 && u > 0.15 && u < 0.85 ? 0x8a8474 : 0xfdf6dc
        },
      ),
    ),
  shell: () =>
    polished(post({ x: 0, z: 0 }, 0.022, 0.022, -0.045, 0.09, BRASS)),
  spark: () =>
    block({ x: -0.5, z: -0.5, width: 1, depth: 1 }, -0.5, 1, 0xffffff, 0),
  puff: () => lump([0, 0, 0], [1, 1, 1], 0xffffff, { sides: 8, rings: 6 }),
  drop: () => lump([0, 0, 0], [1, 1, 1], 0xffffff, { sides: 6, rings: 5 }),
  lump: () =>
    join([
      lump([0, 0.05, 0], [0.11, 0.08, 0.1], CLAY, { sides: 8, rings: 5 }),
      lump([0.07, 0.03, 0.04], [0.07, 0.05, 0.06], 0x6f3524, {
        ...{ sides: 7, rings: 5 },
      }),
      lump([-0.03, 0.1, 0.03], [0.05, 0.02, 0.04], 0x2a120c, {
        ...{ sides: 7, rings: 4 },
      }),
    ]),
  /** An arm of it, with a hand that has let go */
  limb: () =>
    join([
      rod(
        [
          [-0.26, 0.05, 0],
          [-0.08, 0.07, 0.04],
          [0.1, 0.05, 0],
          [0.24, 0.04, 0.03],
        ],
        ...([0.052, CLAY] as const),
      ),
      ...[-0.7, 0, 0.7].map((turn) =>
        rod(
          [
            [0.22, 0.04, 0.02],
            [0.3 + 0.06 * Math.cos(turn), 0.06, 0.12 * Math.sin(turn)],
            [0.32 + 0.12 * Math.cos(turn), 0.02, 0.2 * Math.sin(turn)],
          ],
          ...([0.02, 0x6f3524, 5] as const),
        ),
      ),
    ]),
  shard: () =>
    bothSides(
      glazed(
        surface(
          3,
          2,
          (u, v) => [
            (u - 0.5) * 0.24 * (1 - 0.6 * v),
            0.05 * Math.sin(Math.PI * u) + 0.02,
            (v - 0.4) * 0.2 + 0.05 * u,
          ],
          0xf3f1ea,
        ),
      ),
    ),
  /** All that is left whole of one of the Glazed */
  smile: () =>
    join([
      glazed(lump([0, 0.02, 0], [0.24, 0.05, 0.13], 0xf3f1ea, { sides: 14 })),
      rod(
        [
          [-0.18, 0.055, -0.03],
          [-0.09, 0.075, 0.035],
          [0, 0.08, 0.055],
          [0.09, 0.075, 0.035],
          [0.18, 0.055, -0.03],
        ],
        ...([0.015, 0xb8202c] as const),
      ),
    ]),
  flash: () =>
    join([
      lump([0, 0, 0], [0.14, 0.14, 0.14], 0xffffff),
      ...[0, 1, 2].map((i) =>
        lump([0, 0, 0], [0.32, 0.035, 0.035], 0xffffff, {
          turn: (i * Math.PI) / 3,
        }),
      ),
    ]),
}
type BitName = keyof typeof SHAPES

const KINDS: Readonly<Record<BitName, BitKind>> = {
  feather: { most: 420, falls: 2.4, drag: 0.08, lasts: 4.5, sails: true },
  towel: { most: 90, falls: 7, drag: 0.35, lasts: 6, casts: true, bounces: 0 },
  slipper: {
    most: 60,
    falls: 11,
    drag: 0.6,
    lasts: 7,
    casts: true,
    bounces: 0.45,
  },
  bill: { most: 160, falls: 2.8, drag: 0.15, lasts: 5.5, sails: true },
  shell: { most: 90, falls: 13, drag: 0.7, lasts: 6, bounces: 0.5 },
  spark: { most: 200, falls: 9, drag: 0.12, lasts: 0.28 },
  puff: { most: 160, falls: -0.35, drag: 0.03, lasts: 0.55, grows: 2.2 },
  // What is left of those who hunt lies there for longer than that of a guest.
  lump: { most: 130, falls: 15, drag: 0.4, lasts: 9, casts: true, bounces: 0 },
  limb: { most: 40, falls: 14, drag: 0.5, lasts: 9, casts: true, bounces: 0 },
  shard: { most: 200, falls: 12, drag: 0.6, lasts: 8, bounces: 0.4 },
  smile: { most: 10, falls: 11, drag: 0.6, lasts: 9, casts: true, bounces: 0 },
  drop: { most: 260, falls: 9, drag: 0.4, lasts: 0.55, bounces: 0 },
  flash: { most: 8, falls: 0, drag: 1, lasts: 0.055 },
}

/** How much of each a guest bursts into. */
const BURSTS: Readonly<Record<FoeKind, Partial<Record<BitName, number>>>> = {
  runner: { feather: 14, towel: 4, slipper: 2, bill: 5, puff: 7 },
  spitter: { feather: 9, towel: 3, slipper: 2, bill: 8, puff: 7 },
  hider: { feather: 10, towel: 9, slipper: 4, bill: 6, puff: 9 },
  caller: { feather: 12, towel: 2, slipper: 2, bill: 12, puff: 7 },
  clay: { lump: 13, limb: 4, puff: 2 },
  glazed: { shard: 24, smile: 1, puff: 3 },
  last: { feather: 110, towel: 26, slipper: 14, bill: 60, puff: 26 },
}
/** Porcelain with some paint on it */
const SHARDS = [0xffffff, 0xffffff, 0xffffff, 0x9db4ee, 0xe9a7b4]
const SLIPPERS = [0xd97b93, 0x7fa8c9, 0xe0b04e, 0x9ac27c]

/** How much each of them shakes the picture, from 0 to 1. */
const SHAKES = { shot: 0.07, burst: 0.3, hurt: 0.6, last: 1 }

/** How large the flash of a pistol with a silencer is, next to that of another. */
const SILENCED = 0.4
const isSilenced = ({ arm, steps }: Extract<Happening, { kind: "shot" }>) =>
  arm === undefined && steps === GUN_STEPS

export const createEffects = (material: Material, ownId: string) => {
  const group = new Group()
  const hot = new MeshBasicMaterial()
  hot.color.setRGB(5, 3.4, 1.3)
  const slime = new MeshBasicMaterial()
  slime.color.setRGB(0.6, 1.5, 0.1)
  const dust = new MeshBasicMaterial({
    ...{ transparent: true, opacity: 0.32, depthWrite: false, color: 0xb9b3c4 },
  })
  const shapes = Object.fromEntries(
    Object.entries(SHAPES).map(([name, make]) => [name, make()]),
  ) as Record<BitName, ReturnType<(typeof SHAPES)["puff"]>>
  const materialOf = (name: BitName) => {
    if (name === "spark" || name === "flash") return hot
    if (name === "drop") return slime
    return name === "puff" ? dust : material
  }
  const bits = Object.fromEntries(
    (Object.keys(SHAPES) as BitName[]).map((name) => {
      const made = createBits(shapes[name], materialOf(name), KINDS[name])
      made.mesh.name = name
      group.add(made.mesh)
      return [name, made]
    }),
  ) as Record<BitName, Bits>
  let shake = 0

  const spray = (
    name: BitName,
    many: number,
    { x, y, z }: Readonly<{ x: number; y: number; z: number }>,
    /** Which way most of it goes, how fast, and how fast it goes everywhere else. */
    [angle, along, around]: readonly [number, number, number],
    up: readonly [number, number],
    more: () => Partial<Throw> = () => ({}),
  ) => {
    for (let i = 0; i < many; i += 1) {
      const turn = any(0, 2 * Math.PI)
      const out = any(0.25, 1) * around
      const on = any(0.3, 1) * along
      bits[name].throw({
        ...{
          x: x + any(-0.12, 0.12),
          y: y + any(-0.15, 0.2),
          z: z + any(-0.12, 0.12),
        },
        vx: Math.cos(turn) * out + Math.cos(angle) * on,
        vy: any(...up),
        vz: Math.sin(turn) * out + Math.sin(angle) * on,
        spin: any(-9, 9),
        ...more(),
      })
    }
  }

  return {
    group,
    drip(x: number, y: number, z: number) {
      bits.drop.throw({
        x,
        y,
        z,
        vx: any(-0.3, 0.3),
        vy: 0,
        vz: any(-0.3, 0.3),
        size: any(0.03, 0.06),
      })
    },
    /** Dust from under somebody's feet. */
    dust(x: number, z: number, many = 1) {
      spray("puff", many, { x, y: 0.1, z }, [0, 0, 0.7], [0.1, 0.5], () => ({
        size: any(0.07, 0.15),
      }))
    },
    happen(what: Happening) {
      if (!("x" in what)) return
      const [x, z] = [what.x / UNITS, what.y / UNITS]
      switch (what.kind) {
        case "shot": {
          const angle = angleOf(what.way)
          bits.flash.throw({
            x,
            y: GUN,
            z,
            vx: 0,
            vy: 0,
            vz: 0,
            size: any(0.85, 1.25) * (isSilenced(what) ? SILENCED : 1),
          })
          spray(
            "spark",
            3,
            { x, y: GUN, z },
            [angle, 7, 1.5],
            [0, 1.5],
            () => ({ size: any(0.02, 0.04) }),
          )
          // Out to the right of the pistol
          const side = angle + Math.PI / 2 + any(-0.4, 0.4)
          bits.shell.throw({
            ...{
              x: x - Math.cos(angle) * 0.3,
              y: GUN + 0.05,
              z: z - Math.sin(angle) * 0.3,
            },
            ...{ vx: Math.cos(side) * any(1.2, 2.2), vy: any(2, 3.4) },
            ...{ vz: Math.sin(side) * any(1.2, 2.2), spin: any(-20, 20) },
          })
          if (what.by === ownId) shake = Math.max(shake, SHAKES.shot * 2)
          return
        }
        case "bang": {
          const angle = angleOf(what.way)
          const from = { x, y: GUN, z }
          bits.flash.throw({ ...from, vx: 0, vy: 0, vz: 0, size: 1.5 })
          spray("spark", 5, from, [angle, 7, 1.5], [0, 1.5], () => ({
            size: any(0.02, 0.045),
          }))
          spray("puff", 3, from, [angle, 1, 0.5], [0, 0.6], () => ({
            size: any(0.06, 0.13),
          }))
          return
        }
        case "swing":
          spray("puff", 3, { x, y: 0.3, z }, [0, 0, 2.2], [0.1, 0.6], () => ({
            size: any(0.05, 0.1),
          }))
          return
        case "bound":
          spray("spark", 9, { x, y: 0.4, z }, [0, 0, 1.4], [1.4, 3], () => ({
            size: any(0.02, 0.045),
          }))
          return
        case "knock":
          spray(
            "spark",
            6,
            { x, y: GUN, z },
            [angleOf(what.way) + Math.PI, 3, 2.5],
            [0, 3],
            () => ({ size: any(0.02, 0.05) }),
          )
          spray("puff", 2, { x, y: GUN, z }, [0, 0, 0.6], [0, 0.5], () => ({
            size: any(0.06, 0.11),
          }))
          return
        case "hit":
          spray(
            "feather",
            3,
            { x, y: 0.7, z },
            [angleOf(what.way), 2.5, 1],
            [0.8, 2.4],
          )
          spray(
            "spark",
            4,
            { x, y: 0.7, z },
            [angleOf(what.way) + Math.PI, 2, 3],
            [0, 3],
            () => ({ size: any(0.02, 0.045) }),
          )
          return
        case "burst": {
          const angle = angleOf(what.way)
          const isLast = what.what === "last"
          const size = isLast ? 1.35 : 1
          for (const [name, many] of Object.entries(BURSTS[what.what]))
            spray(
              ...([name as BitName, many, { x, y: 0.7 * size, z }] as const),
              [
                angle,
                name === "puff" ? 0.8 : 3.2,
                (name === "puff" ? 1.4 : 2.4) * size,
              ],
              name === "puff"
                ? [0, 1]
                : // Clay is heavy, and mostly falls where it is.
                  what.what === "clay"
                  ? [0.4, 2.6]
                  : [1.6, 4.8 * size],
              () => {
                if (name === "shard")
                  return {
                    size: any(0.5, 1.4),
                    color: SHARDS[Math.floor(any(0, SHARDS.length))],
                  }
                if (name === "smile") return { spin: 0 }
                if (name === "slipper")
                  return { color: SLIPPERS[Math.floor(any(0, 4))] }
                return {
                  size:
                    name === "puff" ? any(0.14, 0.3) * size : any(0.85, 1.25),
                }
              },
            )
          shake = Math.max(shake, isLast ? SHAKES.last : SHAKES.burst)
          return
        }
        case "spit":
          spray("drop", 7, { x, y: 0.85, z }, [0, 0, 1.6], [0.4, 2], () => ({
            size: any(0.03, 0.07),
          }))
          return
        case "splash":
          spray("drop", 12, { x, y: 0.15, z }, [0, 0, 2.6], [1.2, 3.4], () => ({
            size: any(0.03, 0.08),
          }))
          return
        case "roll":
          spray("puff", 6, { x, y: 0.12, z }, [0, 0, 1.6], [0.1, 0.6], () => ({
            size: any(0.1, 0.19),
          }))
          return
        case "comes":
        case "runs":
          spray("puff", 4, { x, y: 0.12, z }, [0, 0, 1.2], [0.1, 0.6], () => ({
            size: any(0.08, 0.17),
          }))
          return
        case "hurt":
          spray("feather", 5, { x, y: 0.8, z }, [0, 0, 2], [1, 2.6], () => ({
            color: 0xff8a7a,
          }))
          if (what.id === ownId) shake = Math.max(shake, SHAKES.hurt)
          return
        default:
      }
    },
    /** Has all of it go on, and says how far the picture is shaken, in tiles. */
    show(passed: number, isCalm: boolean) {
      for (const each of Object.values(bits)) each.show(passed)
      shake = Math.max(0, shake - passed * 2.6)
      if (isCalm || shake === 0) return { x: 0, y: 0 }
      const by = 0.32 * shake ** 1.6
      return { x: any(-by, by), y: any(-by, by) }
    },
    showEverything() {
      for (const { mesh } of Object.values(bits)) {
        mesh.count = 1
        mesh.visible = true
      }
    },
    dispose() {
      for (const each of Object.values(bits)) each.dispose()
      for (const each of Object.values(shapes)) each.dispose()
      for (const each of [hot, slime, dust]) each.dispose()
    },
  }
}
