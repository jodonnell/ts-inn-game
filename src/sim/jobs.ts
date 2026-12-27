import { workOnBar, type Station } from "./barStations"
import { isInBed } from "./beds"
import { leaderInBed } from "./morningAfter"
import type { Config } from "./config"
import { isBroken, stepsToMend, type LooseBoard } from "./disrepair"
import { plungingIn } from "./erupting"
import { foamJobsIn, isInFoam, SOAPY_WASHER } from "./foam"
import { FIRE, isFireLow, stoveIn } from "./fire"
import { isFlooded, stepsToUnblock } from "./flood"
import { DISHES, PRESSING, stepsToPress } from "./kitchen"
import { hasOnMenu } from "./menu"
import { isRoofPuddle, isSpill } from "./mud"
import { freshPot } from "./pot"
import { basinWithRing, RING_JOB, ringIn } from "./ring"
import { shared } from "./shared"
import { bellAreaOf, STUCK_BELL, stepsToFree } from "./stuckBell"
import { washesIn, workOnWash } from "./reek"
import { workOnJunk } from "./junk"
import { FLUE, flueJob, isFlueBlocked } from "./smoke"
import { FUSES, isOutOfFuel, isPowerOut, workOnFuses } from "./power"
import type { FixtureState, GameState, Mud } from "./state"
import { areaOfWasher, WASHER, washerJobOf } from "./washer"
import {
  middleOf,
  roomAt,
  type Fixture,
  type Junk,
  type Rect,
  type RoomMap,
  type World,
} from "./world"

/**
 * Something to work on: a fixture of the world, mud, water on a floor, a toilet, the fire,
 * which is also to be put out, or its flue, the fuse box, a drain with a ring in it, a
 * cobweb, a floorboard, foam, the washer that it comes from, what is in the sink, or the bell of the desk that is stuck, or somebody whom the skunk has sprayed.
 */
export type Job = Rect &
  Readonly<{
    id: string
    type:
      | Fixture["type"]
      | (
          | "mud"
          | ("puddle" | "toilet" | "fire" | "douse" | "flue" | "fuses")
          | ("looseFuses" | "ring" | "web")
          | ("board" | "dishes" | "wash" | "bell")
          | "juice"
          | "foam"
          | "junk"
          | "washer"
          | Station
        )
      | ("plug" | "cord")
    /** How many steps one person takes to finish it. */
    workSteps: number
    /** How much it has had. */
    work: number
    /** Its room is under water, and it is worked on from anywhere in there. */
    floods?: true
    /** It is a board that nobody gets right beside: see disrepair.ts. */
    isTucked?: true
    /** What sort of junk it is. */
    kind?: Junk["kind"]
  }>

/** The id of the job that fuses are which work loose in a séance: see seance.ts. */
export const LOOSE_FUSES = "loose-fuses"

/** The id of the job that the blocked toilet of a guest room is. */
export const toiletIdOf = (room: string) => `toilet-${room}`

/** The toilet of a guest room, if it has one. */
export const toiletOf = (
  { rooms, guestRooms }: World,
  room: string,
): Rect | undefined => {
  const bathroom = guestRooms[room]?.bathroom
  return bathroom === undefined
    ? undefined
    : rooms[bathroom].furniture.find(({ kind }) => kind === "toilet")
}

/** Whether a guest of a room has called about its toilet. */
export const isToiletBlocked = (
  guests: GameState["guests"],
  room: string | null,
): boolean =>
  guests.some((each) => each.room === room && each.wants?.what === "toilet")

/** The toilet in a bathroom, if a plumber has left it blocked: see plumber.ts. */
const cloggedIn = (
  world: World,
  { troubles: { clogged = {} } }: GameState,
  bathroom: string,
  { toilet: { workSteps } }: Config,
): Job[] =>
  Object.entries(clogged).flatMap(([room, work]): Job[] => {
    const toilet = toiletOf(world, room)
    if (!toilet || world.guestRooms[room].bathroom !== bathroom) return []
    const { x, y, width, height } = toilet
    return [
      {
        ...{ x, y, width, height, id: toiletIdOf(room), type: "toilet" },
        ...{ workSteps, work },
      },
    ]
  })

/** The toilet in a bathroom, if it erupts or a guest has called about it. */
const toiletsIn = (
  world: World,
  state: GameState,
  bathroom: string,
  config: Config,
): Job[] => {
  const erupting = Object.keys(world.guestRooms).flatMap((room): Job[] => {
    if (world.guestRooms[room].bathroom !== bathroom) return []
    const toilet = toiletOf(world, room)
    const plunging = plungingIn(state, room, config)
    if (!toilet || !plunging) return []
    const { x, y, width, height } = toilet
    return [
      {
        ...{ x, y, width, height, id: toiletIdOf(room), type: "toilet" },
        ...plunging,
      },
    ]
  })
  if (erupting.length > 0) return erupting
  return state.guests.flatMap((guest): Job[] => {
    const { room, wants } = guest
    if (wants?.what !== "toilet" || room === null) return []
    const toilet = toiletOf(world, room)
    if (!toilet || world.guestRooms[room].bathroom !== bathroom) return []
    const { x, y, width, height } = toilet
    const workSteps = stepsToUnblock(state, guest, config)
    return [
      {
        ...{ x, y, width, height, id: toiletIdOf(room), type: "toilet" },
        ...{ workSteps, work: wants.work ?? 0 },
        ...(isFlooded(state, guest, config) && { floods: true }),
      },
    ]
  })
}

/** The toilet in a bathroom, if who came by bus has left it blocked: see bus.ts. */
const leftBlockedIn = (
  world: World,
  { bus, guests }: GameState,
  bathroom: string,
  { toilet: { workSteps } }: Config,
): Job[] =>
  Object.entries(bus?.blocked ?? {}).flatMap(([room, work]): Job[] => {
    const toilet = toiletOf(world, room)
    if (!toilet || world.guestRooms[room].bathroom !== bathroom) return []
    // Whoever plunges it for its guest does so for all.
    if (isToiletBlocked(guests, room)) return []
    const { x, y, width, height } = toilet
    const id = toiletIdOf(room)
    return [{ x, y, width, height, id, type: "toilet", workSteps, work }]
  })

/** The fire of a room, if it has burned down, or its chimney is blocked. */
const firesIn = (
  { rooms }: World,
  state: GameState,
  room: string,
  config: Config,
): Job[] => {
  const stove = stoveIn(rooms[room])
  if (!stove) return []
  const { x, y, width, height } = stove
  if (isFlueBlocked(state)) {
    const work = workOn(state, FLUE)
    return [
      { ...{ x, y, width, height, id: FLUE, work }, ...flueJob(state, config) },
    ]
  }
  if (!isFireLow(state, config)) return []
  const { workSteps } = config.fire
  return [
    {
      ...{ x, y, width, height, id: FIRE, type: "fire", workSteps },
      work: state.fire.work,
    },
  ]
}

/** The fuse box, if it is in this room and the power is out, or the fuses are loose. */
const fusesIn = (
  world: World,
  state: GameState,
  room: string,
  { power: { workSteps }, troubles: { seance } }: Config,
): Job[] => {
  const { fuseBox } = world
  const loose = state.seance?.loose
  if (!fuseBox || (!isPowerOut(state) && !loose)) return []
  if (isOutOfFuel(state)) return []
  if (roomAt(world, middleOf(fuseBox)) !== room) return []
  if (loose && !isPowerOut(state))
    return [
      {
        ...{ ...fuseBox, id: LOOSE_FUSES, type: "looseFuses" },
        ...{ workSteps: seance.fuses.workSteps, work: loose.work },
      },
    ]
  const work = workOnFuses(state)
  return [{ ...fuseBox, id: FUSES, type: "fuses", workSteps, work }]
}

/** The sink, while there is anything in it. */
const dishesIn = (
  { rooms, kitchen: name }: World,
  { kitchen }: GameState,
  room: string,
  { breakfast }: Config,
): Job[] => {
  const sink = rooms[room].furniture.find(({ kind }) => kind === "sink")
  if (room !== name || !sink || !kitchen?.sink) return []
  const { x, y, width, height } = sink
  const { workSteps } = breakfast.washing
  const work = kitchen.work ?? 0
  const area = { x, y, width, height }
  return [{ ...area, id: DISHES, type: "dishes", workSteps, work }]
}

/** The press, while there is no glass under it. */
const pressesIn = (
  { rooms, kitchen: name }: World,
  { kitchen }: Pick<GameState, "kitchen">,
  room: string,
  config: Config,
): Job[] => {
  if (room !== name || !kitchen || kitchen.juice !== undefined) return []
  if (!hasOnMenu(kitchen, config.recipes.juice.onMenu)) return []
  const { madeOn } = config.recipes.juice
  const press = rooms[room].furniture.find(({ kind }) => kind === madeOn)
  if (!press) return []
  const { x, y, width, height } = press
  const { pressed: work = 0 } = kitchen
  const workSteps = stepsToPress(config)
  return [{ x, y, width, height, id: PRESSING, type: "juice", workSteps, work }]
}

/** The bell of the desk, if it is in this room and stuck. */
const bellsIn = (
  world: World,
  { bell }: GameState,
  room: string,
  config: Config,
): Job[] => {
  const area = bell ? bellAreaOf(world, config) : undefined
  if (!bell || !area || roomAt(world, world.desk) !== room) return []
  const workSteps = stepsToFree(config)
  const { work = 0 } = bell
  return [{ ...area, id: STUCK_BELL, type: "bell", workSteps, work }]
}

/** The basin that a ring is down the drain of, if it is in this room. It isn't one while that is up. */
const drainsIn = (
  world: World,
  state: GameState,
  room: string,
  { ring: { workSteps } }: Config,
): Job[] => {
  const at = basinWithRing(world, state)
  const ring = ringIn(state)
  if (!ring || ring.up !== undefined) return []
  if (at?.bathroom !== room) return []
  const { x, y, width, height } = at.basin
  const { work } = ring
  return [{ x, y, width, height, id: RING_JOB, type: "ring", workSteps, work }]
}

/** The plug of the washer that walks, or its cord, while there is that to do. */
const washersIn = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): Job[] => {
  const { walker } = state
  const type = washerJobOf(state)
  if (!walker || !type || roomAt(world, walker.place) !== room) return []
  const { place, work = 0 } = walker
  const { plugSteps, cordSteps } = config.washer
  const workSteps = type === "plug" ? plugSteps : cordSteps
  return [{ ...areaOfWasher(place, config), id: WASHER, type, workSteps, work }]
}

/** The cobwebs that hang in a room. */
const websIn = (
  { rooms }: World,
  { webs }: GameState,
  room: string,
  { cobweb: { workSteps } }: Config,
): Job[] =>
  (rooms[room].webs ?? []).flatMap(({ id, x, y, width, height }): Job[] => {
    const web = webs[id] ?? { work: 0 }
    if ("backAt" in web) return []
    const { work } = web
    return [{ id, x, y, width, height, type: "web", workSteps, work }]
  })

/**
 * Those of a room that were broken at first, worked out once. A room never changes: an inn
 * that grows is a new one.
 */
const broken = new WeakMap<RoomMap, readonly LooseBoard[]>()
const brokenOf = (room: RoomMap): readonly LooseBoard[] => {
  const known = broken.get(room) ?? (room.boards ?? []).filter(isBroken)
  broken.set(room, known)
  return known
}

/** The broken floorboards of a room. */
const boardsIn = (
  { rooms }: World,
  state: GameState,
  room: string,
  config: Config,
): Job[] =>
  brokenOf(rooms[room]).flatMap((each): Job[] => {
    const { id, x, y, width, height, isTucked } = each
    const board = state.boards[id] ?? { work: 0 }
    if (board === "mended") return []
    const { work } = board
    const workSteps = stepsToMend(state, config)
    return [
      {
        ...{ id, x, y, width, height, type: "board", workSteps, work },
        ...(isTucked && { isTucked }),
      },
    ]
  })

/** What there still is of the junk in a room. */
const junkIn = (
  { rooms }: World,
  { junk }: GameState,
  room: string,
  { cellar }: Config,
): Job[] =>
  (rooms[room].junk ?? [])
    .filter(({ id }) => junk[id] !== "gone")
    .map((piece) => ({
      ...{ ...piece, type: "junk", work: workOnJunk({ junk }, piece.id) },
      workSteps: cellar.junk[piece.kind].workSteps,
    }))

/**
 * What is done now and then, and never in the way of anything else that a press or a hold
 * could do there: see `interactionsOf`.
 */
export const isChore = ({ type }: Pick<Job, "type">): boolean =>
  type === "web" || type === "board"

const isSleptIn = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
) =>
  state.guests.some((guest) => guest.room === room && isInBed(guest)) ||
  leaderInBed(world, state, config)?.room === room

/**
 * What still needs work in a room: its fixtures first, its toilet,
 * its fire, its fuse box, its sink, its press for juice, its bell, who is to wash, its drain, a washer that walked in, its foam, its mud, its junk,
 * its cobwebs, and its broken boards.
 */
export const jobsIn = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): Job[] => [
  ...world.rooms[room].fixtures
    .filter(({ id }) => !state.fixtures[id].done)
    // A used one is stripped first: see linen.ts.
    .filter(({ id }) => state.fixtures[id].linen !== "used")
    // Nobody makes a bed that somebody lies in.
    .filter(
      ({ type }) => type !== "bed" || !isSleptIn(world, state, room, config),
    )
    .map((fixture) => ({ ...fixture, work: state.fixtures[fixture.id].work })),
  ...toiletsIn(world, state, room, config),
  ...cloggedIn(world, state, room, config),
  ...leftBlockedIn(world, state, room, config),
  ...firesIn(world, state, room, config),
  ...fusesIn(world, state, room, config),
  ...dishesIn(world, state, room, config),
  ...pressesIn(world, state, room, config),
  ...bellsIn(world, state, room, config),
  ...washesIn(world, state, room, config),
  ...drainsIn(world, state, room, config),
  ...foamJobsIn(world, state, room, config),
  ...washersIn(world, state, room, config),
  ...state.mud
    .filter((mud) => roomAt(world, middleOf(mud)) === room)
    // Nobody sees any under foam.
    .filter((mud) => !isInFoam(world, state, middleOf(mud)))
    .map(({ id, x, y, width, height, work }) => ({
      ...{ id, x, y, width, height, work },
      type:
        isRoofPuddle({ id }) || isSpill({ id })
          ? ("puddle" as const)
          : ("mud" as const),
      workSteps: config.mudWorkSteps,
    })),
  ...junkIn(world, state, room, config),
  ...websIn(world, state, room, config),
  ...boardsIn(world, state, room, config),
]

/** How much work a job has had, by its id: none if it is done. */
export const workOn = (
  {
    fixtures,
    guests,
    fire,
    power,
    smoke,
    mud,
    webs,
    boards,
    junk,
    kitchen,
    bell,
    troubles: { clogged = {} },
    players,
    bus,
    geyser,
    ring,
    foam,
    walker,
    seance,
    bar,
  }: Pick<
    GameState,
    | (
        | "fixtures"
        | "guests"
        | "fire"
        | "power"
        | "mud"
        | "webs"
        | "boards"
        | "junk"
      )
    | ("kitchen" | "bell" | "troubles" | "players" | "bus")
    | ("geyser" | "ring" | "foam" | "walker" | "smoke" | "seance")
    | "bar"
  >,
  id: string,
): number => {
  if (id === FIRE) return fire.work
  const poured = workOnBar({ bar }, id)
  if (poured !== undefined) return poured
  if (id === FLUE) return smoke?.work ?? 0
  if (id === FUSES) return workOnFuses({ power })
  if (id === DISHES) return kitchen?.work ?? 0
  if (id === PRESSING) return kitchen?.pressed ?? 0
  if (id === STUCK_BELL) return bell?.work ?? 0
  const washed = workOnWash({ players }, id)
  if (washed !== undefined) return washed
  if (id === RING_JOB) return ringIn({ ring })?.work ?? 0
  if (id === SOAPY_WASHER) return foam?.work ?? 0
  if (foam && Object.hasOwn(foam.spots, id)) return foam.spots[id]
  if (id === WASHER) return walker?.work ?? 0
  if (id === LOOSE_FUSES) return seance?.loose?.work ?? 0
  if (Object.hasOwn(fixtures, id)) return fixtures[id].work
  const web = Object.hasOwn(webs, id) ? webs[id] : undefined
  if (web) return "work" in web ? web.work : 0
  const board = Object.hasOwn(boards, id) ? boards[id] : undefined
  if (board) return board === "mended" ? 0 : board.work
  if (Object.hasOwn(junk, id)) return workOnJunk({ junk }, id)
  const patch = mud.find((each) => each.id === id)
  if (patch) return patch.work
  const stopped = Object.entries(clogged).find(
    ([room]) => toiletIdOf(room) === id,
  )
  if (stopped) return stopped[1]
  const eruption = Object.entries(geyser?.toilets ?? {}).find(
    ([room]) => toiletIdOf(room) === id,
  )?.[1]
  if (eruption && eruption !== "clear") return eruption.work
  const next = geyser?.next
  if (next && toiletIdOf(next.room) === id) return next.work
  const blocked = guests.find(
    ({ room, wants }) =>
      wants?.what === "toilet" && room !== null && toiletIdOf(room) === id,
  )
  if (blocked) return blocked.wants?.work ?? 0
  const left = Object.entries(bus?.blocked ?? {}).find(
    ([room]) => toiletIdOf(room) === id,
  )
  return left?.[1] ?? 0
}

type Jobs = Pick<GameState, "fixtures" | "mud">
type Worked = Jobs & Pick<GameState, "innOwns">

/** What somebody did in a step: on which job, by its id, and how much: see tools.ts. */
export type Work = Readonly<{ job: string; work: number }>

/** How much work a job has had after a step in which all of this was done. */
export const workAfter = (
  worked: readonly Work[],
  id: string,
  before: number,
): number => {
  const done = worked.reduce(
    (sum, { job, work }) => (job === id ? sum + work : sum),
    0,
  )
  return done > 0 ? before + done : Math.max(0, before - 1)
}

/** All fixtures of each world, listed once, as they never change. */
const allFixtures = new WeakMap<World, readonly Fixture[]>()

const fixturesOf = (world: World): readonly Fixture[] => {
  const known =
    allFixtures.get(world) ??
    Object.values(world.rooms).flatMap(({ fixtures }) => fixtures)
  allFixtures.set(world, known)
  return known
}

/**
 * The jobs after one step, given what each person worked on. What each of them did is
 * added, and a job nobody worked on loses a step of work.
 */
export const stepJobs = (
  world: World,
  { fixtures, mud, innOwns }: Worked,
  worked: readonly Work[],
  config: Config,
): Jobs => {
  const stepFixture = ({ id, type, workSteps }: Fixture): FixtureState => {
    const fixture = fixtures[id]
    if (fixture.done) return fixture
    const work = workAfter(worked, id, fixture.work)
    if (work >= workSteps)
      return type === "coffee"
        ? freshPot({ innOwns }, config)
        : { done: true, work: 0 }
    return work === fixture.work ? fixture : { ...fixture, work }
  }
  const stepMud = (patch: Mud): Mud => {
    const work = workAfter(worked, patch.id, patch.work)
    return work === patch.work ? patch : { ...patch, work }
  }
  const all = fixturesOf(world)
  const isSame =
    Object.keys(fixtures).length === all.length &&
    all.every((fixture) => stepFixture(fixture) === fixtures[fixture.id])
  return {
    fixtures: isSame
      ? fixtures
      : Object.fromEntries(
          all.map((fixture) => [fixture.id, stepFixture(fixture)]),
        ),
    mud: shared(
      mud,
      mud.map(stepMud).filter(({ work }) => work < config.mudWorkSteps),
    ),
  }
}
