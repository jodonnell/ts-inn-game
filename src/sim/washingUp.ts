import { timeOf } from "./clock"
import type { Config } from "./config"
import { doorOf } from "./doors"
import { workAfter, type Work } from "./jobs"
import { DISHES } from "./kitchen"
import type { GameState, Kitchen, Tray } from "./state"
import type { Place, World } from "./world"

/*
 * What becomes of trays once they were brought to somebody. They are with them while they
 * eat. Then they stand on the floor of the hallway beside the door, used, until somebody
 * takes them back to the kitchen: into the sink, where they are washed up one by one, and
 * so onto the rack beside it. Somebody has to take them from there. None is ever lost, whoever leaves meanwhile.
 */

/** A kitchen without what there is none of in it. */
const tidied = ({ eaten, sink, work, ...kitchen }: Kitchen): Kitchen => ({
  ...kitchen,
  ...(eaten && Object.keys(eaten).length > 0 && { eaten }),
  ...(sink && { sink }),
  ...(sink && work && { work }),
})

/** Where a tray stands that is put out of a guest room: beside its door, along the wall. */
export const besideDoor = (
  world: World,
  room: string,
  { breakfast: { traySize }, unitsPerTile }: Config,
): Place => {
  const { hallwayEntrance } = world.guestRooms[room]
  const id = doorOf(world, room)?.id
  const door = Object.entries(world.rooms)
    .filter(([name]) => name !== room)
    .flatMap(([, { doors }]) => doors)
    .find((each) => each.id === id)
  if (!door) return hallwayEntrance
  const gap = Math.round(unitsPerTile / 32)
  // Clear of a low wall, which would hide it from the camera
  const off = Math.round(unitsPerTile / 2)
  const { x, y, width, height, facing } = door
  return {
    x: x + width + gap,
    y: facing === "north" ? y + height - traySize.height - off : y + gap,
  }
}

/** The kitchen with one of the trays in the sink washed up. */
export const withOneWashed = ({ work: _, ...kitchen }: Kitchen): Kitchen => {
  void _
  const { sink = 0, rack = 0 } = kitchen
  return sink > 0
    ? tidied({ ...kitchen, sink: sink - 1, rack: rack + 1 })
    : kitchen
}

/**
 * The kitchen and the trays at the end of a step, given what each person worked on: some
 * of them put out in the hallway, and one washed up.
 */
export const stepWashingUp = (
  world: World,
  state: Pick<GameState, "kitchen" | "trays" | "step" | "playFrom">,
  worked: readonly Work[],
  config: Config,
): Pick<GameState, "kitchen" | "trays"> => {
  const { kitchen, trays } = state
  if (!kitchen?.eaten && !kitchen?.sink) return { kitchen, trays }
  const { eaten = {}, sink = 0, work = 0, rack = 0 } = kitchen
  const now = timeOf(state, config)
  const done = Object.entries(eaten).filter(([, { until }]) => now >= until)
  const worksOn = sink > 0 ? workAfter(worked, DISHES, work) : 0
  if (done.length === 0 && worksOn === work) return { kitchen, trays }
  const isWashed = worksOn >= config.breakfast.washing.workSteps
  const out = done.map(([id, { room }]): [string, Tray] => [
    id,
    { kind: "floor", ...besideDoor(world, room, config), used: true },
  ])
  const ids = new Set(done.map(([id]) => id))
  return {
    trays: done.length > 0 ? { ...trays, ...Object.fromEntries(out) } : trays,
    kitchen: tidied({
      ...kitchen,
      eaten: Object.fromEntries(
        Object.entries(eaten).filter(([id]) => !ids.has(id)),
      ),
      sink: isWashed ? sink - 1 : sink,
      work: isWashed ? 0 : worksOn,
      ...(isWashed && { rack: rack + 1 }),
    }),
  }
}
