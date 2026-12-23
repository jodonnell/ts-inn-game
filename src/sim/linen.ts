import type { Config } from "./config"
import { bedOf } from "./beds"
import { nearestInReach } from "./reach"
import type { FixtureState, GameState, Linen } from "./state"
import type { Fixture, Place, Rect, World } from "./world"

/*
 * The linen of a guest who has checked out. Their bed is used then: it can't just be
 * made, but is stripped first, which leaves the used linen in hand. At the shelves of
 * the supply closet that goes for clean linen, with which any stripped bed can be made.
 * So there is always as much linen about as there are stripped beds, and nobody can
 * run out of it. A bed that was only slept in is made as it is.
 *
 * The room's towels go along: they are `inWash` from when the guest leaves until the bed
 * is made, and then in the hands of who made it, to be hung in the bathroom.
 *
 * Linen is put down and picked up like all else: see litter.ts.
 */

type Fixtures = Pick<GameState, "fixtures">
type Linens = Pick<GameState, "linen">

/** The bed of someone who has left for good, whatever it was like. */
const USED: FixtureState = { done: false, work: 0, linen: "used" }
/** One without any linen. */
const STRIPPED: FixtureState = { done: false, work: 0, linen: "none" }

const towelsIn = ({ rooms }: World, room: string) =>
  rooms[room].litter.filter(({ kind }) => kind === "towels")

/**
 * The state once a room's last guest is gone for good: their bed is used, and their
 * towels are in a heap on it, unless a player has them in hand. If nobody had made
 * their bed after it was stripped, it still is.
 */
export const withLinenUsed = <T extends Fixtures & Pick<GameState, "litter">>(
  world: World,
  state: T,
  room: string,
): T => {
  const { fixtures, litter } = state
  const bed = bedOf(world, room)
  if (!bed || fixtures[bed.id].linen === "none") return state
  const used = towelsIn(world, room)
    .filter(({ id }) => litter[id].kind !== "carried")
    .map(({ id }) => [id, { kind: "inWash" }] as const)
  return {
    ...state,
    fixtures: { ...fixtures, [bed.id]: USED },
    litter: { ...litter, ...Object.fromEntries(used) },
  }
}

/** What a tap with empty hands does at a used bed. */
export type StripTap = Readonly<{ kind: "stripBed"; room: string; bed: string }>
/** What one with used linen in hand does at the shelves of the closet. */
export type SwapTap = Readonly<{ kind: "swapLinen"; id: string }>
/** What one does with it at a stripped bed: nothing. */
export type NeedsTap = Readonly<{ kind: "needsLinen"; bed: string }>

/** The beds of a room whose linen is like this. */
const bedsWith = (
  { rooms }: World,
  { fixtures }: Fixtures,
  room: string,
  linen: FixtureState["linen"],
): Fixture[] =>
  rooms[room].fixtures.filter(({ id }) => fixtures[id].linen === linen)

/** The beds of a room to be made with clean linen. */
export const strippedIn = (world: World, state: Fixtures, room: string) =>
  bedsWith(world, state, room, "none")

/** The beds of a room to strip, each with the tap that does. */
export const toStripIn = (
  world: World,
  state: Fixtures,
  room: string,
): (Rect & Readonly<{ tap: StripTap }>)[] =>
  bedsWith(world, state, room, "used").map((bed) => ({
    ...bed,
    tap: { kind: "stripBed", room, bed: bed.id },
  }))

/** The linen a player has in hand, if any, with its id. */
const linenOf = (
  { linen }: Linens,
  playerId: string,
): readonly [string, Linen] | undefined =>
  Object.entries(linen).find(
    ([, at]) => at.kind === "carried" && at.by === playerId,
  )

/** Whether a player has what it takes to make a stripped bed. */
export const hasSheets = (state: Linens, playerId: string): boolean =>
  linenOf(state, playerId)?.[1].is === "clean"

/** Whether a player beside a stripped bed has what it takes to make it. */
export const isToMake = (
  world: World,
  state: Fixtures & Linens,
  { id, place }: Readonly<{ id: string; place: Place }>,
  room: string,
  config: Config,
): boolean =>
  hasSheets(state, id) &&
  nearestInReach(place, strippedIn(world, state, room), config) !== undefined

/** The places of a room that are for this linen in hand, with what a tap there does. */
export const placesForLinen = (
  world: World,
  state: Fixtures & Linens,
  id: string,
  room: string,
): (Rect & Readonly<{ tap: SwapTap | NeedsTap }>)[] => {
  if (state.linen[id].is !== "used") return []
  return [
    ...world.rooms[room].furniture
      .filter(({ kind }) => kind === "linens")
      .map((shelves) => ({
        ...shelves,
        tap: { kind: "swapLinen", id } as const,
      })),
    ...strippedIn(world, state, room).map((bed) => ({
      ...bed,
      tap: { kind: "needsLinen", bed: bed.id } as const,
    })),
  ]
}

/** The id of the linen that a room's bed is stripped of in a step. */
export const linenIdOf = (room: string, step: number) => `linen-${room}-${step}`

/**
 * The state after a player's tap for linen or with it in this step. It changes nothing
 * if someone settled before them has stripped the bed.
 */
export const tapLinen = <T extends Fixtures & Linens>(
  state: T,
  tap: StripTap | SwapTap,
  playerId: string,
  step: number,
): T => {
  const { fixtures, linen } = state
  const carried = { kind: "carried", by: playerId } as const
  if (tap.kind === "swapLinen")
    return {
      ...state,
      linen: { ...linen, [tap.id]: { ...carried, is: "clean" } },
    }
  if (fixtures[tap.bed].linen !== "used") return state
  const id = linenIdOf(tap.room, step)
  return {
    ...state,
    fixtures: { ...fixtures, [tap.bed]: STRIPPED },
    linen: { ...linen, [id]: { ...carried, is: "used" } },
  }
}

/** Who worked on which job in a step, by their ids. */
export type Worked = Readonly<{ by: string; job: string }>

/**
 * The state after a step that made some beds. Each that was stripped has used up the
 * linen of one of those who made it, who then has the room's fresh towels in hand, if
 * it lacks them: they came with the clean linen, and are hung up like any others.
 */
export const withBedsMade = <T extends Linens & Pick<GameState, "litter">>(
  world: World,
  state: T,
  before: GameState["fixtures"],
  after: GameState["fixtures"],
  worked: readonly Worked[],
): T =>
  Object.keys(world.rooms)
    .flatMap((room) =>
      strippedIn(world, { fixtures: before }, room).map(({ id }) => ({
        ...{ room, id },
      })),
    )
    .filter(({ id }) => after[id].done)
    .reduce((current, { room, id }) => {
      const maker = worked.find(
        ({ by, job }) => job === id && hasSheets(current, by),
      )
      if (!maker) return current
      const [used] = linenOf(current, maker.by)!
      const fresh = towelsIn(world, room)
        .filter((towels) => current.litter[towels.id].kind === "inWash")
        .map(
          (towels) => [towels.id, { kind: "carried", by: maker.by }] as const,
        )
      return {
        ...current,
        linen: Object.fromEntries(
          Object.entries(current.linen).filter(([each]) => each !== used),
        ),
        litter: { ...current.litter, ...Object.fromEntries(fresh) },
      }
    }, state)
