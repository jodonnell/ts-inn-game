import { Group } from "three"
import type { GameState } from "@/src/sim/state"
import { isStuckDoorSeen } from "@/src/sim/stuckDoor"
import { drawDoor } from "./doorDrawings"
import { spotOn } from "./looseThings"
import type { StandingDoor } from "./room"
import type { Spot } from "./seeThrough"
import { join } from "@/src/shared/render/shapes"
import type { Stage } from "./stage"
import { placeOfDoor } from "./walls"

/*
 * The other door of the cellar, shut in its low wall from when it has come into view: see
 * src/sim/stuckDoor.ts. Like all doors in low walls it is seen through while it hides
 * somebody, or junk that is left behind it: `standing` has its parts for that.
 */
export const createStuckDoorView = (
  stage: Stage,
  map: string,
): Readonly<{
  standing: readonly StandingDoor[]
  show: (state: Pick<GameState, "junk">) => void
  /** The junk that it shouldn't hide, if this room is in view. */
  junkToSee: (state: Pick<GameState, "junk">, maps: readonly string[]) => Spot[]
}> => {
  const { config, roomOf, materialOf, meshOf } = stage
  const { stuckDoor: door, junk: all = [] } = stage.world.rooms[map]
  if (map !== stage.world.cellar || !door)
    return { standing: [], show: () => {}, junkToSee: () => [] }
  const { frame: around, leaf } = drawDoor(placeOfDoor(door, false, config))
  if (!around || !leaf) throw new Error("The stuck door is in no low wall")
  const material = materialOf(map)
  const frame = meshOf(join(around), "stuck door frame", material)
  const pivot = new Group()
  pivot.position.set(leaf.hinge.x, 0, leaf.hinge.z)
  pivot.add(meshOf(join(leaf.shapes), "stuck door", material))
  const group = new Group()
  group.visible = false
  group.add(frame, pivot)
  roomOf(map).onFloor.add(group)
  return {
    standing: [{ id: "stuck", pivot, turn: leaf.turn, frame }],
    show(state) {
      group.visible = isStuckDoorSeen(stage.world, state)
    },
    junkToSee: ({ junk }, maps) =>
      maps.includes(map)
        ? all
            .filter(({ id }) => junk[id] !== "gone")
            .map((piece) => spotOn(piece, piece, config))
        : [],
  }
}
