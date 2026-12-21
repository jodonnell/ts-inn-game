import type { Config } from "./config"
import { shared } from "./shared"
import type { FixtureState, GameState, Mud } from "./state"
import { middleOf, roomAt, type Fixture, type Rect, type World } from "./world"

/** Something to work on: a fixture of the world, or mud. */
export type Job = Rect &
  Readonly<{
    id: string
    type: Fixture["type"] | "mud"
    /** How many steps one person takes to finish it. */
    workSteps: number
    /** How many steps of work it has had. */
    work: number
  }>

/** What still needs work in a room: its fixtures first, then its mud. */
export const jobsIn = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): Job[] => [
  ...world.rooms[room].fixtures
    .filter(({ id }) => !state.fixtures[id].done)
    .map((fixture) => ({ ...fixture, work: state.fixtures[fixture.id].work })),
  ...state.mud
    .filter((mud) => roomAt(world, middleOf(mud)) === room)
    .map(({ id, x, y, width, height, work }) => ({
      ...{ id, x, y, width, height, work },
      type: "mud" as const,
      workSteps: config.mudWorkSteps,
    })),
]

type Jobs = Pick<GameState, "fixtures" | "mud">

/**
 * The jobs after one step, given the id of the job each person worked on. Each
 * of them adds a step of work, and a job nobody worked on loses one.
 */
export const stepJobs = (
  world: World,
  { fixtures, mud }: Jobs,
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
    mud: shared(
      mud,
      mud.map(stepMud).filter(({ work }) => work < config.mudWorkSteps),
    ),
  }
}
