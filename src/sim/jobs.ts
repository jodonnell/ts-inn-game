import { isInBed } from "./beds"
import type { Config } from "./config"
import { shared } from "./shared"
import { isDripping } from "./leaks"
import type { FixtureState, GameState, LeakState, Mud } from "./state"
import { middleOf, roomAt, type Fixture, type Rect, type World } from "./world"

/** Something to work on: a fixture of the world, a leak, or mud. */
export type Job = Rect &
  Readonly<{
    id: string
    type: Fixture["type"] | "leak" | "mud"
    /** How many steps one person takes to finish it. */
    workSteps: number
    /** How many steps of work it has had. */
    work: number
  }>

/** The id of the job that the leak of a guest room is. */
export const leakIdOf = (room: string) => `leak-${room}`

const leaksIn = (
  { guestRooms }: World,
  { leaks }: GameState,
  room: string,
  { leak: { workSteps } }: Config,
): Job[] => {
  const state = leaks[room]
  const leak = guestRooms[room]?.leak
  if (!leak || !isDripping(state)) return []
  const { work } = state
  return [{ ...leak.puddle, id: leakIdOf(room), type: "leak", workSteps, work }]
}

const isSleptIn = ({ guests }: GameState, room: string) =>
  guests.some((guest) => guest.room === room && isInBed(guest))

/** What still needs work in a room: its fixtures first, its leak, and its mud. */
export const jobsIn = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): Job[] => [
  ...world.rooms[room].fixtures
    .filter(({ id }) => !state.fixtures[id].done)
    // Nobody makes a bed that somebody lies in.
    .filter(({ type }) => type !== "bed" || !isSleptIn(state, room))
    .map((fixture) => ({ ...fixture, work: state.fixtures[fixture.id].work })),
  ...leaksIn(world, state, room, config),
  ...state.mud
    .filter((mud) => roomAt(world, middleOf(mud)) === room)
    .map(({ id, x, y, width, height, work }) => ({
      ...{ id, x, y, width, height, work },
      type: "mud" as const,
      workSteps: config.mudWorkSteps,
    })),
]

type Jobs = Pick<GameState, "fixtures" | "leaks" | "mud">

/**
 * The jobs after one step, given the id of the job each person worked on. Each
 * of them adds a step of work, and a job nobody worked on loses one.
 */
export const stepJobs = (
  world: World,
  { fixtures, leaks, mud }: Jobs,
  worked: readonly string[],
  config: Config,
): Jobs => {
  const workAfter = (id: string, work: number) => {
    const people = worked.filter((each) => each === id).length
    return people > 0 ? work + people : Math.max(0, work - 1)
  }
  const stepFixture = ({ id, workSteps }: Fixture): FixtureState => {
    const fixture = fixtures[id]
    if (fixture.done) return fixture
    const work = workAfter(id, fixture.work)
    if (work >= workSteps) return { done: true, work: 0 }
    return work === fixture.work ? fixture : { ...fixture, work }
  }
  const stepLeak = (room: string, leak: LeakState): LeakState => {
    if (!isDripping(leak)) return leak
    const work = workAfter(leakIdOf(room), leak.work)
    if (work >= config.leak.workSteps) return "fixed"
    return work === leak.work ? leak : { work }
  }
  const stepMud = (patch: Mud): Mud => {
    const work = workAfter(patch.id, patch.work)
    return work === patch.work ? patch : { ...patch, work }
  }
  return {
    fixtures: shared(
      fixtures,
      Object.fromEntries(
        Object.values(world.rooms).flatMap((room) =>
          room.fixtures.map((fixture) => [fixture.id, stepFixture(fixture)]),
        ),
      ),
    ),
    leaks: shared(
      leaks,
      Object.fromEntries(
        Object.entries(leaks).map(([room, leak]) => [
          room,
          stepLeak(room, leak),
        ]),
      ),
    ),
    mud: shared(
      mud,
      mud.map(stepMud).filter(({ work }) => work < config.mudWorkSteps),
    ),
  }
}
