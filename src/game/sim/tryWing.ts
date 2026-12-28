import { dayOf, timeOf } from "@/src/sim/clock"
import type { ProjectId } from "@/src/sim/projects"
import { withFilth } from "@/src/sim/reopening"
import { grow } from "@/src/sim/wings"
import { middleOf, placeOf, type Place, type World } from "@/src/sim/world"
import { afternoonInTown } from "./begin"
import { TOWN_CONFIG } from "./config"
import { lobbySeats } from "./places"
import type { WholeState } from "./state"

/*
 * Games to try out the wing in that is won back by hand: see projects.ts in src/sim. None of
 * them is ever saved.
 */

type Begin = (
  world: World,
  options: Parameters<typeof afternoonInTown>[1],
) => WholeState

const WING = "east-wing" satisfies ProjectId

/** The state with so much brought home for what is to be built. */
const withStock = (
  state: WholeState,
  brought: Readonly<{ wood: number; metal: number }>,
): WholeState => {
  const town = state.town!
  return { ...state, town: { ...town, stock: { ...town.stock, ...brought } } }
}

const withAllAt = (state: WholeState, { x, y }: Place): WholeState => ({
  ...state,
  players: state.players.map((each, i) => ({
    ...each,
    place: { x, y: y + (i * 2 - 1) * 800 },
  })),
})

/** Everybody is by the way in, which is half cleared. What is there is enough for the light and a room. */
const atWayIn: Begin = (world, options) => {
  const afternoon = afternoonInTown(world, options)
  const { site } = world.wings![WING]
  const { workSteps } = TOWN_CONFIG.projects[WING].stages[0]
  const project = { stage: 0, work: workSteps / 2, paid: true as const }
  return withAllAt(
    {
      ...withStock(afternoon, { wood: 3, metal: 3 }),
      projects: { ...afternoon.projects, [WING]: project },
    },
    {
      x: site!.x - TOWN_CONFIG.playerHalfSize - 1,
      y: middleOf(site!).y,
    },
  )
}

/** How many of its rooms are open already: the last of them is as it was found. */
const OPEN = 2

/** Its hallway is lit, and some of its rooms are open. The armorer lives here, and has none yet. */
const withWingLit: Begin = (world, options) => {
  const afternoon = afternoonInTown(world, { ...options, hasKitchen: true })
  const { guestRooms, hallway } = world.wings![WING]
  const today = dayOf(timeOf(afternoon, TOWN_CONFIG), TOWN_CONFIG)
  const { world: inn, state } = grow(
    world,
    {
      ...afternoon,
      projects: { ...afternoon.projects, [WING]: { stage: 1, work: 0 } },
      wings: { [WING]: { opensOn: today } },
    },
    TOWN_CONFIG,
  )
  const { [WING]: _, ...others } = state.projects!
  void _
  const open = guestRooms.slice(0, OPEN)
  const toBuild = guestRooms.slice(OPEN)
  const filthy = withFilth(
    ...([inn, state, open.at(-1)!, TOWN_CONFIG.repair, TOWN_CONFIG] as const),
  )
  const [seat] = lobbySeats(world)
  const town = afternoon.town!
  const grown: WholeState = {
    ...filthy,
    projects: {
      ...others,
      ...Object.fromEntries(
        toBuild.map((room) => [room, { stage: 0, work: 0 }]),
      ),
    },
    closedRooms: state.closedRooms.filter((room) => !open.includes(room)),
    reopensOn: {
      ...state.reopensOn,
      ...Object.fromEntries(open.map((room) => [room, today])),
    },
    town: {
      ...town,
      residents: {
        armorer: { since: 0, place: seat.beside, thanked: options.players },
      },
    },
  }
  const marker = "way-out"
  return withAllAt(
    withStock(grown, { wood: 6, metal: 2 }),
    placeOf(inn.rooms, { room: hallway, marker }),
  )
}

/** By what they are asked for in the address: see newGame.ts. */
export const WING_TRIALS = {
  "town-wing": atWayIn,
  "town-wing-open": withWingLit,
} as const satisfies Readonly<Record<string, Begin>>
