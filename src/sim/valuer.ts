import { timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isGood } from "./goods"
import { bodyOf, isBehindCounter } from "./standing"
import type { GameState, Player, Valuer } from "./state"
import { walkToGoal } from "./strolling"
import { insideFrontDoor } from "./ways"
import {
  distance,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The valuer whom the bank sends on some later days. He comes in, says what he is there for,
 * and gets his list ready. Then he goes round the places of the good things (see goods.ts),
 * in their order, and looks at each for a while. Any that he sees near him by then, on a
 * floor or in somebody's hands, goes on his list, and each on it adds to the mortgage of
 * that day: see valued.ts. He goes into no other rooms by himself, so there they are safe.
 *
 * A player can offer to show him round. Then he comes along for a while, wherever they
 * go, and sees what is there. After that he goes on where he was, and has to look at one
 * more place by himself before he can be shown round again. He leaves once he has been
 * everywhere, or has no more time.
 */

/** The id he goes by, also in laterEvents.ts. The state has no need of one, as there is one of him. */
export const VALUER = "valuer"

type Here = NonNullable<Valuer["here"]>

export const VALUER_LINES = {
  announces: "comesFromBank",
  lists: ["listsThat", "listsMore", "findsNoMoneyFunny"],
  follows: "likesATour",
  goesOn: "goesOnAlone",
  leaves: "bankWillBeGlad",
  findsNothing: "findsNothingHere",
} as const satisfies Record<string, LineId | readonly LineId[]>

/** What a tap beside him does with empty hands. */
export type ShowRoundTap = Readonly<{ kind: "showRound" }>

/** Whether he goes about with his list, and not in or out. */
const isAtWork = (
  { began, leaves }: Here,
  step: number,
  { valuer }: Config,
): boolean => began !== undefined && !leaves && step >= began + valuer.waitSteps

/** The valuer as something to tap in a room, while he can be shown round. */
export const valuerIn = (
  world: World,
  { valuer, step }: Pick<GameState, "valuer" | "step">,
  room: string,
  config: Config,
): readonly (Rect & Readonly<{ tap: ShowRoundTap }>)[] => {
  const here = valuer?.here
  if (!here || here.shown || here.toured || !isAtWork(here, step, config))
    return []
  return roomAt(world, here.place) === room
    ? [{ ...bodyOf(here, config), tap: { kind: "showRound" } }]
    : []
}

/** The valuer once a player has offered that. The first of two who do shows him round. */
export const showRound = (
  valuer: Valuer | undefined,
  by: string,
  step: number,
  { valuer: rules }: Config,
): Valuer | undefined => {
  if (!valuer?.here || valuer.here.shown) return valuer
  const { looks: _, ...here } = valuer.here
  void _
  return {
    ...valuer,
    here: {
      ...here,
      shown: { by, left: rules.shownSteps },
      says: { line: VALUER_LINES.follows, since: step },
    },
  }
}

/** The good things that he sees from where he is, whoever has them. */
const seenBy = (
  world: World,
  { bags, players }: GameState,
  { place }: Here,
  config: Config,
): string[] => {
  const far = config.valuer.seesTiles * config.unitsPerTile
  const isSeen = (at: Place) =>
    roomAt(world, at) === roomAt(world, place) && distance(at, place) <= far
  return Object.entries(bags).flatMap(([id, at]) => {
    if (!isGood(id)) return []
    const where =
      at.kind === "floor"
        ? middleOf({ ...at, ...config.goodSize })
        : players.find((player) => player.id === at.by)?.place
    return where && isSeen(where) ? [id] : []
  })
}

/** The state with all that he sees and hasn't seen before on his list. */
const withListed = (
  world: World,
  state: GameState,
  valuer: Valuer,
  here: Here,
  config: Config,
): GameState => {
  const { valued = {}, step } = state
  const before = valued[valuer.day] ?? []
  const seen = seenBy(world, state, here, config).filter(
    (id) => !before.includes(id),
  )
  if (seen.length === 0) return { ...state, valuer: { ...valuer, here } }
  const { lists } = VALUER_LINES
  const says = { line: lists[before.length % lists.length], since: step }
  return {
    ...state,
    valued: { ...valued, [valuer.day]: [...before, ...seen] },
    valuer: { ...valuer, here: { ...here, says } },
  }
}

/** Who shows him round, unless they are gone, or in bed. */
const guideOf = ({ players }: GameState, { shown }: Here): Player | undefined =>
  players.find(
    ({ id, away, inBed }) => id === shown?.by && !away && inBed === undefined,
  )

/** The state after a step of his at the inn. */
const stepHere = (
  world: World,
  state: GameState,
  valuer: Valuer,
  here: Here,
  inside: Place,
  isLate: boolean,
  config: Config,
): GameState => {
  const { step } = state
  const { stopSteps, nearTiles, speed } = config.valuer
  const near = nearTiles * config.unitsPerTile
  const withHim = (now: Here): GameState => ({
    ...state,
    valuer: { ...valuer, here: now },
  })
  const isBy = (goal: Place, within: number) =>
    !here.through &&
    roomAt(world, here.place) === roomAt(world, goal) &&
    distance(here.place, goal) <= within
  /** After a step of the way to somewhere. */
  const walk = (from: Here, goal: Place): GameState => {
    const pace = { ...config, guestSpeed: speed }
    const { place, through, doors } = walkToGoal(world, state, from, goal, pace)
    const { through: _, ...rest } = from
    void _
    const now = { ...rest, place, ...(through && { through }) }
    return { ...withHim(now), doors }
  }
  const { began, leaves, shown, looks = 0, stop } = here

  if (began === undefined) {
    if (!isBy(inside, 0)) return walk(here, inside)
    const says = { line: VALUER_LINES.announces, since: step }
    return withHim({ ...here, began: step, says })
  }
  if (leaves) {
    const { wayOut } = world
    if (!isBy(wayOut!, 0)) return walk(here, wayOut!)
    return { ...state, valuer: { day: valuer.day, left: true } }
  }
  if (!isAtWork(here, step, config)) return state

  if (isLate || stop >= (world.goods ?? []).length) {
    const { shown: _, looks: __, ...rest } = here
    void [_, __]
    const hasAny = state.valued?.[valuer.day] !== undefined
    const line = hasAny ? VALUER_LINES.leaves : VALUER_LINES.findsNothing
    return withHim({ ...rest, leaves: true, says: { line, since: step } })
  }

  const listing = (next: GameState): GameState => {
    const now = next.valuer?.here
    return now && !now.through
      ? withListed(world, next, valuer, now, config)
      : next
  }
  if (shown) {
    const guide = guideOf(state, here)
    if (!guide || shown.left === 0) {
      const { shown: _, ...rest } = here
      void _
      const says = { line: VALUER_LINES.goesOn, since: step }
      return withHim({ ...rest, toured: true, says })
    }
    const led = { ...here, shown: { ...shown, left: shown.left - 1 } }
    // He waits in front of the counter for who is behind it.
    const goal = isBehindCounter(world, guide.place) ? world.desk : guide.place
    return listing(isBy(goal, near) ? withHim(led) : walk(led, goal))
  }
  const goal = world.goods![stop]
  if (!isBy(goal, near)) return listing(walk(here, goal))
  if (looks < stopSteps) return listing(withHim({ ...here, looks: looks + 1 }))
  const { looks: _, toured: __, ...rest } = here
  void [_, __]
  return withHim({ ...rest, stop: stop + 1 })
}

/** The state with him in the street, on his way in, if there is a way. */
export const sendValuer = (world: World, state: GameState): GameState => {
  const { valuer, troubles } = state
  if (!world.wayOut || !insideFrontDoor(world) || valuer?.here) return state
  const here = { place: world.wayOut, stop: 0 }
  return { ...state, valuer: { day: troubles.day, here } }
}

/** The state after a step of the valuer's, once everybody else has done theirs. */
export const stepValuer = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { valuer, troubles } = state
  const came = troubles.due.find(({ id }) => id === VALUER)?.at
  const inside = insideFrontDoor(world)
  if (!valuer?.here || came === undefined) return state
  if (!world.wayOut || !inside) return state
  const late = timeOf(state, config) - came
  const { stays, goneAfter } = config.valuer
  // Whatever may have held him up
  if (late >= goneAfter)
    return { ...state, valuer: { day: valuer.day, left: true } }
  return stepHere(
    world,
    state,
    valuer,
    valuer.here,
    inside,
    late >= stays,
    config,
  )
}
