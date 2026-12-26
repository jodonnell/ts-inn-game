import { dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isBroken } from "./disrepair"
import { isInSuite } from "./intruding"
import { binHoldsOf, litterIn } from "./litter"
import { isLoose } from "./mice"
import { roomsToGiveIn } from "./openRooms"
import { isNear } from "./reach"
import { isSaidBy } from "./speech"
import type { Finding, GameState, Inspection, Inspector } from "./state"
import { walkToGoal } from "./strolling"
import { turnAtDesk } from "./ways"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * The health inspector, who comes in on some later days (see troubles.ts) and looks at the
 * inn: first the lobby, then the supply closet, and then the nearest guest rooms that
 * nobody is in, with all that is on the way. What they see they write down, each thing
 * once, and what has been cleaned or picked up by the time they get there they don't see.
 * Players can hold them up for a while: see stalling.ts. Back in the lobby they say what it costs, and leave.
 *
 * They are no guest. They follow from the state alone, and draw nothing by chance.
 */

/** The id of the inspector, for what goes by who somebody is. */
export const INSPECTOR = "inspector"

/** One who has seen nothing yet. */
export const NEW_INSPECTOR = {
  ...{ seen: [], noted: [] },
} as const satisfies Omit<Inspector, "place">

/** The state with an inspector out in the street, unless there is one, or no way in. */
export const sendInspector = (world: World, state: GameState): GameState => {
  const { wayOut } = world
  if (state.inspector || !wayOut || !turnAtDesk(world)) return state
  const says = { line: "inspectorComes", since: state.step } as const
  return {
    ...state,
    inspector: { ...NEW_INSPECTOR, place: wayOut, says },
  }
}

/** Something wrong, by what it is and an id of its own among those. */
type Wrong = Readonly<{ kind: Finding; id: string; at: Rect }>

const notedId = ({ kind, id }: Wrong) => `${kind}:${id}`

/**
 * All that is wrong in a room. Of cobwebs, and of broken boards, there are so many that
 * each room has all of its own as one. Laundry may lie before the machines.
 */
const wrongIn = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): readonly Wrong[] => {
  const { webs, boards, bins, mice, linen, towels } = state
  const { bin, can, ...here } = world.rooms[room]
  const isLaundry = (id: string) =>
    Object.hasOwn(linen, id) || Object.hasOwn(towels, id)
  return [
    ...Object.entries(mice).flatMap(([id, mouse]): Wrong[] =>
      isLoose(mouse) && roomAt(world, mouse.place) === room
        ? [{ kind: "mouse", id, at: { ...mouse.place, width: 0, height: 0 } }]
        : [],
    ),
    ...(bin && bins[room] >= binHoldsOf(state, config)
      ? [{ kind: "bin" as const, id: room, at: bin }]
      : []),
    ...state.mud
      .filter(
        ({ x, y, width, height }) =>
          roomAt(world, { x: x + width / 2, y: y + height / 2 }) === room,
      )
      .map((at): Wrong => ({ kind: "mud", id: at.id, at })),
    ...litterIn(world, state, room, config)
      .filter(({ id }) => !(can && isLaundry(id)))
      .map((at): Wrong => ({ kind: "litter", id: at.id, at })),
    ...(here.webs ?? [])
      .filter(({ id }) => !(Object.hasOwn(webs, id) && "backAt" in webs[id]))
      .map((at): Wrong => ({ kind: "web", id: room, at })),
    ...(here.boards ?? [])
      .filter((board) => isBroken(board) && boards[board.id] !== "mended")
      .map((at): Wrong => ({ kind: "board", id: room, at })),
  ]
}

/** What they see from where they are and haven't written down yet, if anything. */
const nextWrong = (
  world: World,
  state: GameState,
  { place, noted, looks }: Inspector,
  config: Config,
): Wrong | undefined => {
  const room = roomAt(world, place)
  if (room === roomAt(world, world.wayOut!)) return undefined
  const { sees, looksFar } = config.inspector
  const far = (looks === undefined ? sees : looksFar) * config.unitsPerTile
  return wrongIn(world, state, room, config).find(
    (wrong) => !noted.includes(notedId(wrong)) && isNear(place, wrong.at, far),
  )
}

/** Whether a guest is in a guest room or its bathroom. */
const isTaken = (world: World, { guests }: GameState, room: string) =>
  guests.some(({ place }) => isInSuite(world, room, place))

/** The room they look at next, or undefined once they have seen enough. */
export const nextRoomOf = (
  world: World,
  state: GameState,
  config: Config,
): string | undefined => {
  const seen = state.inspector?.seen ?? []
  const { rooms, desk, guestRooms } = world
  const closet = Object.keys(rooms).filter((room) => rooms[room].can)
  const next = [roomAt(world, desk), ...closet].find(
    (room) => !seen.includes(room),
  )
  if (next !== undefined) return next
  const count = seen.filter((room) => Object.hasOwn(guestRooms, room)).length
  if (count >= config.inspector.guestRooms) return undefined
  const far = (room: string) =>
    Math.abs(guestRooms[room].hallwayEntrance.x - desk.x)
  return roomsToGiveIn(world, state)
    .filter((room) => !seen.includes(room) && !isTaken(world, state, room))
    .toSorted((one, other) => far(one) - far(other))[0]
}

/** Where they stand in a room to look around it. */
const spotIn = (world: World, room: string): Place => {
  if (Object.hasOwn(world.guestRooms, room))
    return world.guestRooms[room].guestDestination
  if (room === roomAt(world, world.desk))
    return world.coffee?.beside ?? turnAtDesk(world)!
  return world.rooms[room].markers.entrance
}

/** How many of each thing they have written down. */
export const foundBy = ({
  noted,
}: Pick<Inspector, "noted">): Inspection["found"] =>
  noted.reduce<Partial<Record<Finding, number>>>((found, id) => {
    const kind = id.slice(0, id.indexOf(":")) as Finding
    return { ...found, [kind]: (found[kind] ?? 0) + 1 }
  }, {})

/** What that costs, or 0 if it is next to nothing. */
export const fineFor = (
  found: Inspection["found"],
  { inspector: { fines, letsGo, mostFine } }: Config,
): number => {
  const sum = Object.entries(found).reduce(
    (sum, [kind, count]) => sum + fines[kind as Finding] * count,
    0,
  )
  return sum <= letsGo ? 0 : Math.min(sum, mostFine)
}

/** What they say as they write a thing down. */
export const NOTES = {
  ...{ mouse: "notesMouse", bin: "notesBin", mud: "notesMud" },
  ...{ litter: "notesLitter", web: "notesWeb", board: "notesBoard" },
} as const satisfies Record<Finding, LineId>

/** What they say at the end, for which they stay to have said it. */
export const VERDICTS = {
  ...{ passed: "inspectorPasses", failed: "inspectorFines" },
} as const satisfies Record<string, LineId>

/** Whether the last inspection was passed, for which a certificate hangs in the lobby. */
export const hasCertificate = ({
  inspections,
}: Pick<GameState, "inspections">): boolean => inspections.at(-1)?.fine === 0

const hasSaidVerdict = ({ says }: Inspector) =>
  Object.values(VERDICTS).some((line) => line === says?.line)

const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** The state once they have told what they think of the inn. */
const withVerdict = (
  state: GameState,
  inspector: Inspector,
  config: Config,
): GameState => {
  const { step } = state
  const found = foundBy(inspector)
  const fine = fineFor(found, config)
  const day = dayOf(timeOf(state, config), config)
  const line = fine > 0 ? VERDICTS.failed : VERDICTS.passed
  return {
    ...state,
    inspections: [...state.inspections, { day, at: step, found, fine }],
    inspector: { ...inspector, says: { line, since: step } },
  }
}

/** Whether they have seen all that they look at, and are back at the desk. */
export const isInspected = (
  world: World,
  state: GameState,
  config: Config,
): boolean => {
  const { inspector } = state
  const desk = turnAtDesk(world)
  return (
    !!inspector &&
    !!desk &&
    !inspector.through &&
    !inspector.stalled &&
    inspector.writes === undefined &&
    isAt(inspector.place, desk) &&
    nextRoomOf(world, state, config) === undefined
  )
}

/** The state after a step of the inspector's, once everybody else has done theirs. */
export const stepInspector = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { inspector } = state
  const { wayOut } = world
  const desk = turnAtDesk(world)
  if (!inspector || !wayOut || !desk) return state
  const withThem = (inspector: Inspector) => ({ ...state, inspector })
  const { place, through } = inspector
  const walk = (goal: Place): GameState => {
    const pace = { ...config, guestSpeed: config.inspector.speed }
    const walked = walkToGoal(world, state, inspector, goal, pace)
    const { through: _, looks: __, ...rest } = inspector
    void [_, __]
    const now = {
      ...{ ...rest, place: walked.place },
      ...(walked.through && { through: walked.through }),
    }
    return { ...state, doors: walked.doors, inspector: now }
  }

  if (hasSaidVerdict(inspector)) {
    if (!isSaidBy(inspector.says!, state.step, config)) return state
    if (through || !isAt(place, wayOut)) return walk(wayOut)
    // Said outright, as what a rule leaves out stays as it was: see `follow` in tick.ts.
    return { ...state, inspector: null }
  }
  if (inspector.stalled) {
    const { stalled, ...rest } = inspector
    const left = stalled.left - 1
    return withThem(
      left > 0 ? { ...rest, stalled: { ...stalled, left } } : rest,
    )
  }
  if (inspector.writes !== undefined) {
    const { writes, ...rest } = inspector
    return withThem(writes > 1 ? { ...rest, writes: writes - 1 } : rest)
  }
  // Not in a doorway, where they would be in the way
  const wrong = through ? undefined : nextWrong(world, state, inspector, config)
  if (wrong)
    return withThem({
      ...{ ...inspector, noted: [...inspector.noted, notedId(wrong)] },
      writes: config.inspector.writesSteps,
      says: { line: NOTES[wrong.kind], since: state.step },
    })
  const room = nextRoomOf(world, state, config)
  if (room === undefined)
    return through || !isAt(place, desk)
      ? walk(desk)
      : inspector.isFromBank
        ? state
        : withVerdict(state, inspector, config)
  const spot = spotIn(world, room)
  if (through || !isAt(place, spot)) return walk(spot)
  const { looks = 0, ...rest } = inspector
  return withThem(
    looks + 1 < config.inspector.looksSteps
      ? { ...rest, looks: looks + 1 }
      : { ...rest, seen: [...inspector.seen, room] },
  )
}
