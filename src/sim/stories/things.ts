import type { Config } from "../config"
import { deskOf } from "../eggs"
import { storyThingOf, thingIdOf, type StoryThing } from "../keepsakes"
import { canPickUp } from "../litter"
import { heldOf, isHeldBy, without } from "../loose"
import { withChanged } from "../shared"
import { isInTalkingReach } from "../standing"
import type { GameState, Guest, Player } from "../state"
import { roomAt, type Place, type Rect, type World } from "../world"
import {
  giveCase,
  isBehindWardrobe,
  keepCase,
  lookAtCase,
  SUITCASE,
} from "./suitcase"
import { withDeed } from "./deeds"
import type { BeatId, DeedId } from "./memory"
import type { LineId } from "../dialogue"

/*
 * What is left in the inn in a story, for players to give to somebody, keep at the desk or
 * throw out. Until then it is carried and put down as what Priscilla Oake gives away is, with
 * which it is kept in the state: see keepsakes.ts. What is still about in the end is at the
 * desk.
 */

/** What a tap does with one of them in hand. */
export type ThingTap =
  | Readonly<{ kind: "giveThing"; id: string; guest: string }>
  | Readonly<{ kind: "keepThing"; id: string }>
  | Readonly<{ kind: "leaveForLyle"; id: string }>
  | Readonly<{ kind: "binThing"; id: string; room: string }>
  | Readonly<{ kind: "findThing"; id: string; room: string }>

/** What comes of one of them, by the beat in which it lies about. */
type About = Readonly<{
  beat: BeatId
  kept: DeedId
  /** It can't be thrown out without. */
  binned?: DeedId
  /** It goes to the tools of Lyle, and not to the desk. */
  isForLyle?: true
  /** Who takes it, by who they are, what they say to it and what they pay. */
  takers: Partial<
    Record<
      NonNullable<Guest["named"]>,
      Readonly<{
        did: DeedId
        says: LineId
        pays?: (config: Config) => number
      }>
    >
  >
}>

const ABOUT: Readonly<Record<StoryThing, About>> = {
  earring: {
    ...{ beat: "affair-1", kept: "earringKept", binned: "earringBinned" },
    takers: {
      smith: {
        ...{ did: "earringGiven", says: "smithGetsEarring" },
        pays: ({ stories }) => stories.affair.pay.earring,
      },
    },
  },
  umbrella: {
    beat: "ostranders-1",
    ...{ kept: "umbrellaKept", binned: "umbrellaBinned" },
    takers: { neilBack: { did: "umbrellaGiven", says: "neilGetsUmbrella" } },
  },
  casserole: {
    ...{ beat: "sally-3", isForLyle: true, takers: {} },
    ...{ kept: "casserolePut", binned: "casseroleBinned" },
  },
  // What becomes of that is in suitcase.ts.
  suitcase: {
    ...{ beat: "ida-1", kept: "kept" },
    takers: Object.fromEntries(
      (["idaFirst", "idaAgain", "idaKnowing", "idaRegular"] as const).map(
        (who) => [who, { did: "kept", says: "idaGetsCase" }],
      ),
    ),
  },
}

/** The state with one of them in the wardrobe of a room, until somebody looks there. */
export const withHidden = (
  state: GameState,
  thing: StoryThing,
  room: string,
): GameState => ({
  ...state,
  stories: { ...(state.stories ?? { beats: [] }), hidden: { thing, room } },
})

/** The state with nothing in any wardrobe. */
export const withoutHidden = <T extends Pick<GameState, "stories">>(
  state: T,
): T => {
  if (!state.stories?.hidden) return state
  const { hidden: _, ...stories } = state.stories
  void _
  return { ...state, stories }
}

/** The wardrobe of a room, if one of them is in it. */
export const wardrobeWithThing = (
  world: World,
  state: Pick<GameState, "stories" | "keepsakes">,
  room: string,
): (Rect & Readonly<{ tap: ThingTap }>)[] => {
  const hidden = state.stories?.hidden
  const id =
    hidden?.room === room
      ? thingIdOf(hidden.thing)
      : isBehindWardrobe(state, room)
        ? SUITCASE
        : undefined
  if (id === undefined) return []
  const tap = { kind: "findThing", id, room } as const
  return world.rooms[room].furniture
    .filter(({ kind }) => kind === "wardrobe")
    .map((wardrobe) => ({ ...wardrobe, tap }))
}

/** One of them that a player has in hand. */
const heldBy = (
  { keepsakes }: Pick<GameState, "keepsakes">,
  { id }: Player,
): Readonly<{ id: string; thing: StoryThing }> | undefined => {
  const [held] = heldOf(keepsakes, id) ?? []
  const thing = held === undefined ? undefined : storyThingOf(held)
  return thing && { id: thingIdOf(thing), thing }
}

/** That tap beside somebody who takes it. */
export const giveThingTapOf = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): ThingTap | null => {
  const held = heldBy(state, player)
  if (!held) return null
  const { takers } = ABOUT[held.thing]
  const who = state.guests.find(
    (guest) =>
      guest.named !== undefined &&
      takers[guest.named] !== undefined &&
      isInTalkingReach(world, player.place, guest, config),
  )
  return who ? { kind: "giveThing", id: held.id, guest: who.id } : null
}

/** The shelf where Lyle has his tools, if it is in a room. */
export const toolsIn = (world: World, room: string): Rect | undefined =>
  world.rooms[room].furniture.find(({ kind }) => kind === "linens")

/** Where it is to go in a room. */
const keptAt = (
  world: World,
  { id, thing }: Readonly<{ id: string; thing: StoryThing }>,
  room: string,
): (Rect & Readonly<{ tap: ThingTap }>)[] => {
  if (ABOUT[thing].isForLyle) {
    const tools = toolsIn(world, room)
    return tools ? [{ ...tools, tap: { kind: "leaveForLyle", id } }] : []
  }
  const desk = roomAt(world, world.desk) === room && deskOf(world)
  return desk ? [{ ...desk, tap: { kind: "keepThing", id } }] : []
}

/** Where else it can go in a room: to where it is kept, or in the bin. */
export const placesForThing = (
  world: World,
  state: GameState,
  player: Player,
  room: string,
): (Rect & Readonly<{ tap: ThingTap }>)[] => {
  const held = heldBy(state, player)
  if (!held) return []
  const { id } = held
  const { bin } = world.rooms[room]
  return [
    ...keptAt(world, held, room),
    ...(bin && ABOUT[held.thing].binned
      ? [{ ...bin, tap: { kind: "binThing", id, room } as const }]
      : []),
  ]
}

type Handed = Pick<
  GameState,
  "keepsakes" | "guests" | "players" | "stories" | "rewards"
>

/** The state after such a tap, if the player still has it. What is said to it is from `since`. */
export const handOver = <T extends Handed>(
  state: T,
  tap: ThingTap,
  playerId: string,
  since: number,
  config: Config,
): T => {
  const { keepsakes, guests, rewards = [] } = state
  const isCase = tap.id === SUITCASE
  if (tap.kind === "findThing") {
    // Whoever looks there after them finds nothing.
    const isLeft = isCase
      ? isBehindWardrobe(state, tap.room)
      : state.stories?.hidden !== undefined
    if (!isLeft) return state
    const held = { kind: "carried", by: playerId } as const
    const found = { ...keepsakes, [tap.id]: held }
    return { ...(isCase ? state : withoutHidden(state)), keepsakes: found }
  }
  const thing = storyThingOf(tap.id)
  const isTheirs =
    Object.hasOwn(keepsakes, tap.id) && isHeldBy(keepsakes[tap.id], playerId)
  if (!thing || !isTheirs) return state
  if (isCase && tap.kind === "keepThing")
    return lookAtCase(keepCase(state), { id: playerId }, since)
  if (isCase && tap.kind === "giveThing")
    return giveCase(state, tap.guest, since)
  const { beat, kept, binned, takers } = ABOUT[thing]
  const gone = { ...state, keepsakes: without(keepsakes, tap.id) }
  if (tap.kind === "keepThing" || tap.kind === "leaveForLyle")
    return withDeed(gone, beat, kept)
  if (tap.kind === "binThing")
    return binned ? withDeed(gone, beat, binned) : state
  if (tap.kind !== "giveThing") return state
  const taker = guests.find(({ id }) => id === tap.guest)?.named
  const taken = taker && takers[taker]
  if (!taken) return state
  const amount = taken.pays?.(config)
  const given = {
    ...gone,
    guests: withChanged(guests, tap.guest, (guest) => ({
      ...guest,
      says: { line: taken.says, since },
    })),
    ...(amount && { rewards: [...rewards, { amount, paidAt: since }] }),
  }
  return withDeed(given, beat, taken.did)
}

/** The state with one of them handed to a player, or at their feet if they have no hand free. */
export const withHanded = (
  state: GameState,
  thing: StoryThing,
  playerId: string,
  config: Config,
): GameState => {
  const player = state.players.find(({ id }) => id === playerId)!
  const there = withThing(state, thing, player.place, config)
  const id = thingIdOf(thing)
  if (!canPickUp(there, id, player, config)) return there
  const held = { kind: "carried", by: playerId } as const
  return { ...there, keepsakes: { ...there.keepsakes, [id]: held } }
}

/** The state without one of them, wherever it is. */
export const withoutThing = (
  state: GameState,
  thing: StoryThing,
): GameState => {
  const id = thingIdOf(thing)
  return Object.hasOwn(state.keepsakes, id)
    ? { ...state, keepsakes: without(state.keepsakes, id) }
    : state
}

/** The state with one of them on the floor where somebody stands, unless it is there already. */
export const withThing = (
  state: GameState,
  thing: StoryThing,
  { x, y }: Place,
  { keepsakes: { size } }: Config,
): GameState => ({
  ...state,
  keepsakes: {
    ...state.keepsakes,
    [thingIdOf(thing)]: {
      kind: "floor",
      x: x - Math.floor(size.width / 2),
      y: y - Math.floor(size.height / 2),
    },
  },
})

/** The state with these at the desk, if they are still about. */
export const keepAll = (
  state: GameState,
  things: readonly StoryThing[],
): GameState =>
  things.reduce((now, thing) => {
    const id = thingIdOf(thing)
    if (!Object.hasOwn(now.keepsakes, id)) return now
    const { beat, kept } = ABOUT[thing]
    const keepsakes = without(now.keepsakes, id)
    return withDeed({ ...now, keepsakes }, beat, kept)
  }, state)
