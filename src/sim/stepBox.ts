import { BOX, isOnDesk, lyingOnDesk } from "./boxOnDesk"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { roomsInView } from "./doors"
import { deskOf } from "./eggs"
import { lyingAt, without } from "./loose"
import { freeLook } from "./looks"
import { CHILD, childAt, isChildFedUp } from "./mothersBox"
import { hungUpBy, stepOutsideCall } from "./outsideCall"
import { counterOf } from "./standing"
import { withChanges } from "./shared"
import type { GameState, Guest, Loose, MothersBox } from "./state"
import { isInStreet, middleOf, roomAt, type World } from "./world"

/*
 * What becomes of the box that somebody has left on the desk, and of who comes back for it,
 * from step to step: see mothersBox.ts.
 */

/** The guest who has just checked out, and is on their way. */
const whoLeft = (
  before: readonly Guest[],
  guests: readonly Guest[],
): Guest | undefined =>
  guests.find(
    ({ id, plan }) =>
      plan === "leave" &&
      before.some((each) => each.id === id && each.plan === "checkOut"),
  )

/** Whether a player could see somebody put something on the desk. */
const isDeskSeen = (world: World, { players, doors }: GameState) => {
  const lobby = roomAt(world, world.desk)
  return players.some(
    ({ away, inBed, place }) =>
      !away &&
      inBed === undefined &&
      roomsInView(world, doors, roomAt(world, place)).includes(lobby),
  )
}

/** The state with it on the desk, once somebody has left it there: unseen, if they can. */
const left = (
  world: World,
  before: GameState,
  state: GameState,
  waits: number,
  config: Config,
): GameState => {
  const now = timeOf(state, config)
  const guest = whoLeft(before.guests, state.guests)
  const latest =
    waits + (isDeskSeen(world, state) ? config.mother.leftWithin : 0)
  if (!guest && now < latest) return state
  const look = guest?.look ?? freeLook(state, config)
  const ringsAt = Math.floor(now) + config.mother.ringsAfter
  return {
    ...{ ...state, mother: { look, ringsAt } },
    keepsakes: { ...state.keepsakes, [BOX]: lyingOnDesk(world, config) },
  }
}

/**
 * Where it is once whoever stands at the desk has shoved it a bit further. Off the edge it
 * falls down in front. It is back on the desk if a room was boarded up with it.
 */
const shoved = (
  world: World,
  { keepsakes, guests }: GameState,
  config: Config,
): Loose => {
  if (!Object.hasOwn(keepsakes, BOX)) return lyingOnDesk(world, config)
  const at = keepsakes[BOX]
  const desk = deskOf(world)
  const isInTheWay =
    isOnDesk(world, at, config) &&
    guests.some((guest) => counterOf(world, guest) !== null)
  if (!isInTheWay || at.kind !== "floor" || !desk) return at
  const further = { ...at, y: at.y + config.mother.shove }
  if (isOnDesk(world, further, config)) return further
  const { size } = config.mother
  const { x } = middleOf({ ...at, ...size })
  const y = desk.y + desk.height + config.playerHalfSize + 1
  return lyingAt({ x: Math.floor(x), y }, size)
}

/** Whether she is where she wouldn't like it: on a floor, or out in the street. */
const isKeptBadly = (
  world: World,
  { players }: GameState,
  at: Loose,
  config: Config,
) => {
  if (at.kind === "floor") return !isOnDesk(world, at, config)
  const by = at.kind === "carried" ? at.by : undefined
  const holder = players.find(({ id }) => id === by)
  return holder !== undefined && isInStreet(world, holder.place)
}

/** The state after their call: nobody has to hear them out for them to come. */
const called = (
  before: GameState,
  state: GameState,
  mother: MothersBox,
  config: Config,
): GameState => {
  const { ringsAt, missed, ...rest } = mother
  const { phone, call } = stepOutsideCall(
    ...([
      { id: CHILD, ...config.mother },
      { ringsAt, missed },
    ] as const),
    ...([before, state, config] as const),
  )
  const isTold = call === "heard" || call === "givesUp"
  return {
    ...{ ...state, phone },
    mother: isTold ? { ...rest, told: state.step } : { ...mother, ...call },
  }
}

/** The state at the end of a step, which began with `before`. */
export const stepBox = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  const { mother: known, step } = state
  if (!known) return state
  if (known.waits !== undefined)
    return left(world, before, state, known.waits, config)
  const child = childAt(world, state, config)
  if (known.left !== undefined) {
    if (child?.does !== "isGone") return state
    const { mother: _, ...others } = state
    void _
    return others
  }
  const at = shoved(world, state, config)
  const kept =
    state.keepsakes[BOX] === at
      ? state
      : { ...state, keepsakes: { ...state.keepsakes, [BOX]: at } }
  if (known.told === undefined) return called(before, kept, known, config)
  const { cold = 0 } = known
  const isColder =
    cold < config.mother.mindsAfter && isKeptBadly(world, state, at, config)
  const mother = isColder ? { ...known, cold: cold + 1 } : known
  const players = hungUpBy(CHILD, state, config)
  if (isChildFedUp(world, state, config))
    return {
      ...{ ...kept, players },
      keepsakes: without(kept.keepsakes, BOX),
      mother: {
        ...{ ...mother, left: step },
        says: { line: "fetchesMother", since: step },
      },
    }
  const says = { line: "cameForBox", since: step } as const
  const isNew = child?.does === "waits" && !mother.says
  return withChanges<GameState>(kept, {
    ...{ players, mother: isNew ? { ...mother, says } : mother },
  })
}
