import { Group } from "three"
import { weekdayOf, type Weekday } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { Wing } from "@/src/sim/world"
import { nailedBoard } from "./barePatches"
import { join, block, cover } from "@/src/shared/render/shapes"
import { nameSign } from "./signs"
import type { Stage } from "./stage"
import { DOOR, placeOfDoor } from "./walls"

/*
 * Where a wing is being built: its doorway in the wall of a room that there is, with a dust
 * sheet over it, boards across, and a note of the day on which it opens. It is seen from
 * when the wing is bought until that is open. All of it is made at the start.
 *
 * One that is won back by hand has none of the note: see wingWorks.ts.
 */

/** What the note says, for each day of the week. */
export type OpensOn = Readonly<Record<Weekday, string>>

const TIMBER = 0xa97b45
const PLANKS = [0xc9a270, 0xb58d5c] as const
/** Its folds, from light to dark */
const SHEET = [0xeee7d6, 0xddd4c0, 0xe6dfcd] as const
const FOLDS = 9
/** Low enough to see over it who is in the room */
const TALL = 1.3
const WIDE = DOOR.width + 2 * DOOR.frame
/** How far its timber goes to both sides of the middle of the wall */
const DEEP = 0.2

/** Its timber around the middle of the doorway, facing the south, and so many boards across. */
export const timberOf = (boards = 2) => {
  const post = (x: number, width: number, bottom: number, height: number) =>
    cover(
      block(
        { x, z: -DEEP, width, depth: 2 * DEEP },
        ...([bottom, height, TIMBER, 0.02] as const),
      ),
      ...(["wood", 0.1] as const),
    )
  return [
    ...[-WIDE / 2, WIDE / 2 - 0.1].map((x) => post(x, 0.1, 0, TALL)),
    post(-WIDE / 2 - 0.05, WIDE + 0.1, TALL, 0.1),
    ...[0.09, -0.12]
      .slice(0, boards)
      .flatMap((tilt, i) =>
        nailedBoard(WIDE, DEEP + 0.06 + 0.024 * i, PLANKS[i], 0.16).map(
          (shape) => shape.rotateZ(tilt).translate(0, [0.24, 0.42][i], 0),
        ),
      ),
  ]
}

/** All but the note */
const siteShape = () => {
  const inside = WIDE - 0.2
  const fold = inside / FOLDS
  return join([
    ...timberOf(),
    // It hangs over the timber, and not quite down to the floor.
    ...Array.from({ length: FOLDS }, (_, i) => {
      const deep = DEEP + 0.02 + 0.03 * (i % 2)
      return cover(
        block(
          { x: -inside / 2 + i * fold, z: -deep, width: fold, depth: 2 * deep },
          0.04 + 0.03 * (i % 3),
          TALL - 0.02 - 0.03 * (i % 3),
          ...([SHEET[i % SHEET.length], 0.03] as const),
        ),
        ...(["plain", 0.95] as const),
      )
    }),
  ])
}

const noteShape = (words: string) =>
  join(
    nameSign(words, {
      ...{ x: 0, top: 1.27, z: DEEP + 0.09, width: 1.1, rim: 0xa8322a },
    }),
  )

/** Where a doorway is to be, for what is made around the middle of one that faces the south. */
export const groupAt = (site: NonNullable<Wing["site"]>, config: Config) => {
  const { facing, wall, middle } = placeOfDoor(site, false, config)
  const isAlongX = facing === "south" || facing === "north"
  const group = new Group()
  group.position.set(isAlongX ? middle : wall, 0, isAlongX ? wall : middle)
  // The note is on the side that one sees, which of a low wall is the back.
  group.rotation.y = isAlongX ? 0 : Math.PI / 2
  return group
}

export const createBuildingSites = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
  opensOn: OpensOn,
) => {
  const days = Object.entries(opensOn) as [Weekday, string][]
  const sites = Object.entries(world.wings ?? {}).flatMap(
    ([wing, { hallway, site }]) => {
      if (site?.room !== map || Object.hasOwn(world.rooms, hallway)) return []
      const group = groupAt(site, config)
      group.visible = false
      const add = (
        ...[shape, name]: [ReturnType<typeof siteShape>, string]
      ) => {
        const mesh = meshOf(shape, name, materialOf(map))
        group.add(mesh)
        return mesh
      }
      add(siteShape(), `building site ${wing}`)
      const notes = days.map(([day, words]) => ({
        ...{ day, mesh: add(noteShape(words), `opens ${day}`) },
      }))
      roomOf(map).group.add(group)
      return [{ wing, group, notes }]
    },
  )
  return ({ wings = {} }: Pick<GameState, "wings">) => {
    for (const { wing, group, notes } of sites) {
      const built = Object.hasOwn(wings, wing) ? wings[wing] : undefined
      group.visible = built !== undefined
      for (const { day, mesh } of notes)
        mesh.visible = built !== undefined && weekdayOf(built.opensOn) === day
    }
  }
}
