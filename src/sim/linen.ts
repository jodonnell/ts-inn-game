import type { Config } from "./config"
import { bedOf } from "./beds"
import { allHeldOf, heldOf, without, firstFree } from "./loose"
import { nearestInReach } from "./reach"
import { withChanged } from "./shared"
import { withTowelsUsed } from "./towels"
import type { FixtureState, GameState, Linen } from "./state"
import { bringTo, withWishGranted } from "./wishes"
import type { Fixture, Place, Rect, World } from "./world"

/*
 * The sheets of a guest who has checked out. Their bed is used then: it can't just be
 * made, but is stripped first, which leaves the used sheets in hand. Those go in the
 * wash: see laundry.ts. Any stripped bed can be made with any clean sheets. So there are
 * always at least as many about as there are stripped beds, and nobody can run out of
 * them for good. A bed that was only slept in is made as it is.
 *
 * Guests ask for clean sheets on the phone, too. Whoever brings them some gets the used
 * ones for them, so that there are still as many about. Who sleeps or is out has those
 * ready by their bed, which stays as it is.
 *
 * The towels of the room are replaced too, in its bathroom: see towels.ts.
 *
 * Linen is put down and picked up like all else: see litter.ts.
 */

type Fixtures = Pick<GameState, "fixtures">
type Linens = Pick<GameState, "linen">

/** The bed of someone who has left for good, whatever it was like. */
const USED: FixtureState = { done: false, work: 0, linen: "used" }
/** One without any linen. */
const STRIPPED: FixtureState = { done: false, work: 0, linen: "none" }

/**
 * The state once a room's last guest is gone for good: their bed is used, unless nobody
 * had made it after it was stripped, and so are their towels.
 */
export const withLinenUsed = <
  T extends Fixtures & Pick<GameState, "litter" | "laundry">,
>(
  world: World,
  state: T,
  room: string,
): T => {
  const { fixtures } = state
  const bed = bedOf(world, room)
  if (!bed) return state
  const isBare = fixtures[bed.id].linen === "none"
  return {
    ...withTowelsUsed(world, state, room),
    fixtures: isBare ? fixtures : { ...fixtures, [bed.id]: USED },
  }
}

/** The fixtures once an animal has been on the bed of a room that nobody has: it is used. */
export const withBedSoiled = (
  world: World,
  fixtures: GameState["fixtures"],
  room: string,
): GameState["fixtures"] => {
  const bed = bedOf(world, room)
  return bed && fixtures[bed.id].linen === undefined
    ? { ...fixtures, [bed.id]: USED }
    : fixtures
}

/** What a tap without any sheets in hand does at a used bed. */
export type StripTap = Readonly<{ kind: "stripBed"; room: string; bed: string }>
/** What one with used or wet linen in hand does at a stripped bed: nothing. */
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
export const linenOf = (
  { linen }: Linens,
  playerId: string,
): readonly [string, Linen] | undefined => heldOf(linen, playerId)

/** All the sheets like this that a player has in hand: of several beds in a basket. */
export const sheetsOf = (
  { linen }: Linens,
  playerId: string,
  is: Linen["is"],
): readonly string[] =>
  allHeldOf(linen, playerId).flatMap(([id, held]) =>
    held.is === is ? [id] : [],
  )

/** Whether a player has what it takes to make a stripped bed. */
export const hasSheets = (state: Linens, playerId: string): boolean =>
  sheetsOf(state, playerId, "clean").length > 0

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

type Owned = Pick<GameState, "innOwns">

/** How many sheets, and towels, the inn has besides those in the rooms. */
const sparesOf = ({ innOwns }: Owned, { linen, innShop }: Config): number =>
  innOwns.includes("spareLinen") ? innShop.spareLinen.spares : linen.spares

/** The id of each bit of linen that can be about: one for all the sheets of the inn. */
export const linenIdsOf = (
  { guestRooms }: World,
  inn: Owned,
  config: Config,
): readonly string[] =>
  Array.from(
    { length: Object.keys(guestRooms).length + sparesOf(inn, config) },
    (_, i) => `linen-${i + 1}`,
  )

/** The first of them that is free. */
export const nextLinenId = (
  world: World,
  state: Linens & Owned,
  config: Config,
): string | undefined =>
  firstFree(linenIdsOf(world, state, config), state.linen)

/**
 * The state after a player has stripped a bed: its sheets are in hand. It changes nothing
 * if someone settled before them has.
 */
export const stripBed = <T extends Fixtures & Linens & Owned>(
  world: World,
  state: T,
  { bed }: StripTap,
  playerId: string,
  config: Config,
): T => {
  const { fixtures, linen } = state
  const id = nextLinenId(world, state, config)
  if (fixtures[bed].linen !== "used" || id === undefined) return state
  return {
    ...state,
    fixtures: { ...fixtures, [bed]: STRIPPED },
    linen: { ...linen, [id]: { kind: "carried", by: playerId, is: "used" } },
  }
}

/** What a tap with clean sheets in hand does by the guest who wants them, */
export type GiveSheetsTap = Readonly<{ kind: "giveSheets"; guest: string }>
/** or at the bed in their room, by its id, while they sleep or are out. */
export type LeaveSheetsTap = Readonly<{
  kind: "leaveSheets"
  guest: string
  bed: string
}>
export type SwapSheetsTap = GiveSheetsTap | LeaveSheetsTap

/** What a tap with clean sheets in hand would do for a guest: see `bringTo`. */
export const swapSheetsTapOf = (
  world: World,
  state: Pick<GameState, "guests">,
  place: Place,
  config: Config,
): SwapSheetsTap | null => {
  const to = bringTo(world, state, place, "sheets", config)
  if (!to) return null
  const { guest, bed } = to
  return bed === undefined
    ? { kind: "giveSheets", guest }
    : { kind: "leaveSheets", guest, bed }
}

/**
 * The state after such a tap, in the step after `step`: the used sheets are in hand. It
 * changes nothing if someone settled before them has brought some.
 */
export const swapSheets = <T extends Linens & Pick<GameState, "guests">>(
  world: World,
  state: T,
  { guest: wanting }: SwapSheetsTap,
  playerId: string,
  step: number,
  config: Config,
): T => {
  const { linen, guests } = state
  const [id] = sheetsOf(state, playerId, "clean")
  const isWanted = guests.some(
    (guest) => guest.id === wanting && guest.wants?.what === "sheets",
  )
  if (id === undefined || !isWanted) return state
  return {
    ...state,
    linen: { ...linen, [id]: { kind: "carried", by: playerId, is: "used" } },
    guests: withChanged(guests, wanting, (guest) =>
      withWishGranted(world, guest, step, config),
    ),
  }
}

/** Who worked on which job in a step, by their ids. */
export type Worked = Readonly<{ by: string; job: string }>

/**
 * The state after a step that made some beds. Each that was stripped has used up the
 * sheets of one of those who made it.
 */
export const withBedsMade = <T extends Linens>(
  world: World,
  state: T,
  before: GameState["fixtures"],
  after: GameState["fixtures"],
  worked: readonly Worked[],
): T =>
  Object.keys(world.rooms)
    .flatMap((room) => strippedIn(world, { fixtures: before }, room))
    .filter(({ id }) => after[id].done)
    .reduce((current, { id }) => {
      const maker = worked.find(
        ({ by, job }) => job === id && hasSheets(current, by),
      )
      const [used] = maker ? sheetsOf(current, maker.by, "clean") : []
      if (used === undefined) return current
      return {
        ...current,
        linen: without(current.linen, used),
      }
    }, state)
