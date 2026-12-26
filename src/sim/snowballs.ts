import { saidAside } from "./aside"
import { isFairGame } from "./bitten"
import { isNight } from "./bedtime"
import { stepsIn } from "./clock"
import { cartLeftBy } from "./cart"
import type { Config } from "./config"
import { isInDoorway, isTouching } from "./doors"
import { withoutLitterOf } from "./litter"
import { isBusy } from "./minding"
import { withPatch } from "./mud"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import {
  FAR_PER_TILE,
  floorOf,
  goAlong,
  isShut,
  reachedFrom,
  wayTo,
  type Floor,
} from "./scurrying"
import { shared, withChanged } from "./shared"
import { withoutSaid } from "./speech"
import { flightOf, isSnowIn, sentHome, withFighter } from "./snowTaps"
import type {
  Fighter,
  GameState,
  Guest,
  Mud,
  Snowball,
  SnowFight,
} from "./state"
import { frontDoorOf } from "./visitor"
import { distance, isInStreet, roomAt, type Place, type World } from "./world"

/*
 * Some neighbors have a snowball fight, and it comes in by the front door on a later day:
 * see laterEvents.ts. They run about the lobby and throw at whoever is there, also at each
 * other. Whom a ball hits drops what they carry, and can pick it up at once. Where balls
 * land is slush, which is mopped up like mud.
 *
 * While the front door is open they have all the snow they want. Players can throw some
 * back, see snowTaps.ts, until each has had enough. Or they shut the door: who is still
 * outside goes home, and the others soon have none left, and go once told to. If nobody
 * does anything they go by themselves after a while.
 */

/** What the id of a patch of slush ends with. */
const SLUSH = "slush"
export const isSlush = ({ id }: Pick<Mud, "id">): boolean =>
  id.endsWith(`-${SLUSH}`)

/** How far one runs from one place in the lobby to the next, in tiles. */
const RUNS_WITHIN = 12

/** Looks that nobody in the inn has, as far as there are any. */
const looksFor = ({ guests }: GameState, { arrivals, snow }: Config) => {
  const all = Array.from({ length: arrivals.looks - 1 }, (_, i) => i + 1)
  const isFree = (look: number) => !guests.some((guest) => guest.look === look)
  const inTurn = [...all.filter(isFree), ...all.filter((each) => !isFree(each))]
  return inTurn.slice(0, snow.fighters)
}

/** The state with a snowball fight before the front door, which flies open. */
export const bringSnow = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const door = frontDoorOf(world)
  if (!door || state.snowFight || state.playFrom === null || isNight(state))
    return state
  const outside = world.rooms[door.to.room].markers[door.to.marker]
  const floor = floorOf(world, config)
  // One behind the other
  const near = reachedFrom(
    ...([floor, state.doors, floor.cellAt(outside), [], 0, Infinity] as const),
  ).filter(({ cell }) => floor.cells[cell].door === undefined)
  // As good as by chance
  let { random } = randomBelow(state.step, 2 ** 31)
  const fighters = looksFor(state, config).map((look, i): Fighter => {
    const first = numberIn(config.snow.throwEvery, random)
    random = first.random
    const { at } = floor.cells[near[Math.min(4 * i, near.length - 1)].cell]
    return {
      ...{ id: `neighbor-${i + 1}`, look, place: at, hits: 0 },
      ...{ next: state.step + first.value, left: config.snow.pockets },
    }
  })
  return {
    ...state,
    doors: { ...state.doors, [door.id]: true },
    snowFight: { since: state.step, random, fighters, balls: [] },
  }
}

/** A state of a fight as it is worked out, one thing after another. */
type Now = Readonly<{ state: GameState; fight: SnowFight }>
type Around = Readonly<{ world: World; floor: Floor; config: Config }>

type Target = Readonly<{
  kind: "player" | "guest" | "fighter"
  id: string
  place: Place
}>

/** Everybody whom a ball can hit but who has thrown it. */
const targetsOf = (
  world: World,
  { state, fight }: Now,
  by: string,
): readonly Target[] => {
  const all: readonly Target[] = [
    ...state.players
      .filter(({ away, inBed }) => !away && inBed === undefined)
      .map(({ id, place }) => ({ kind: "player" as const, id, place })),
    ...state.guests
      .filter((guest) => isFairGame(world, { ...guest, gooseBit: undefined }))
      .map(({ id, place }) => ({ kind: "guest" as const, id, place })),
    ...fight.fighters
      .filter(({ goesHome }) => !goesHome)
      .map(({ id, place }) => ({ kind: "fighter" as const, id, place })),
  ]
  return all.filter(({ id }) => id !== by)
}

/** The slush where a ball has landed, now and then, and not without end. */
const leaveSlush = (
  { world, floor, config }: Around,
  { state, fight }: Now,
  { to, by }: Snowball,
): Now => {
  const { slushOneIn, mostSlush } = config.snow
  const chance = randomBelow(fight.random, slushOneIn)
  const now = { state, fight: { ...fight, random: chance.random } }
  const cell = floor.cells[floor.cellAt(to)]
  const isInLobby = cell.room === roomAt(world, world.desk) && !cell.door
  if (chance.value > 0 || !isInLobby) return now
  if (state.mud.filter(isSlush).length >= mostSlush) return now
  const { width, height, x, y } = config.mudPatch
  const patch: Mud = {
    ...{ id: `mud-${state.step}-${by}-${SLUSH}`, width, height, work: 0 },
    ...{ x: cell.at.x + x, y: cell.at.y + y },
  }
  return { ...now, state: { ...state, mud: withPatch(state.mud, patch) } }
}

/** The guests once a ball has hit one of them, who minds it once a stay. */
const withHit = (
  { step, players, guests }: GameState,
  id: string,
  config: Config,
): GameState["guests"] =>
  withChanged(guests, id, (guest): Guest => {
    if (guest.snowed) return guest
    const says = { line: "snowballHitMe", since: step } as const
    return {
      ...{ ...guest, snowed: true },
      ...(!isBusy({ step, players }, guest, config) && { says }),
    }
  })

/** What a ball does that has landed. */
const land = (around: Around, before: Now, ball: Snowball): Now => {
  const { world, config } = around
  const now = leaveSlush(around, before, ball)
  const { state, fight } = now
  if (ball.at !== undefined) {
    const hit = (each: Fighter): Fighter => {
      const hits = Math.min(each.hits + 1, config.snow.enough)
      const isEnough = hits >= config.snow.enough && !each.goesHome
      return isEnough ? sentHome({ ...each, hits }) : { ...each, hits }
    }
    return { state, fight: withFighter(fight, ball.at, hit) }
  }
  const [hit] = targetsOf(world, now, ball.by)
    .map((each) => ({ ...each, far: distance(each.place, ball.to) }))
    .filter(({ far }) => far <= config.snow.hitTiles * config.unitsPerTile)
    .toSorted((one, other) => one.far - other.far)
  if (hit?.kind === "guest")
    return {
      fight,
      state: { ...state, guests: withHit(state, hit.id, config) },
    }
  if (hit?.kind !== "player") return now
  const player = state.players.find(({ id }) => id === hit.id)!
  return {
    fight,
    state: {
      ...{ ...state, ...withoutLitterOf(world, state, player, config) },
      cart: cartLeftBy(world, state, player, config),
      players: state.players.map((each) =>
        each === player ? saidAside(each, "brr", state.step) : each,
      ),
    },
  }
}

/** One who is at it throws a ball, once it is time and they have one. */
const throwOne = ({ world, config }: Around, now: Now, id: string): Now => {
  const { state, fight } = now
  const { step } = state
  const { pockets, throwEvery } = config.snow
  const fighter = fight.fighters.find((each) => each.id === id)!
  const { place, next, goesHome } = fighter
  const lobby = roomAt(world, world.desk)
  if (goesHome || step < next || roomAt(world, place) !== lobby) return now
  // They fill their pockets while they can.
  const left = isSnowIn(world, state) ? pockets : fighter.left - 1
  if (left < 0) return now
  const targets = targetsOf(world, now, id).filter(
    (each) => roomAt(world, each.place) === lobby,
  )
  // Players are the most fun.
  const wanted = targets.flatMap((each) =>
    each.kind === "player" ? [each, each, each] : [each],
  )
  if (wanted.length === 0) return now
  const { value, random } = randomBelow(fight.random, wanted.length)
  const again = numberIn(throwEvery, random)
  const to = wanted[value].place
  const ball: Snowball = {
    ...{ by: id, from: place, to, since: step },
    lands: step + flightOf(place, to, config),
  }
  const thrown = withFighter(fight, id, (each) => ({
    ...{ ...each, left, next: step + again.value },
  }))
  return {
    state,
    fight: { ...thrown, random: again.random, balls: [...fight.balls, ball] },
  }
}

/** One who runs about, to somewhere else in the lobby each time. */
const runAbout = (
  { world, floor, config }: Around,
  now: Now,
  fighter: Fighter,
): Now => {
  const { state, fight } = now
  const { place, id, way: before = [], ...others } = fighter
  const { speed } = config.snow
  if (before.length > 0) {
    const { place: at, way } = goAlong(place, before, speed)
    // The front door was shut in front of them.
    const stays = isShut(floor, state.doors, at)
    const next: Fighter = {
      ...{ ...others, id, place: stays ? place : at },
      ...(!stays && way.length > 0 && { way }),
    }
    return { state, fight: withFighter(fight, id, () => next) }
  }
  const lobby = roomAt(world, world.desk)
  const within = RUNS_WITHIN * FAR_PER_TILE
  const start = floor.cellAt(place)
  const ends = reachedFrom(
    ...([floor, state.doors, start, [], 0, within, 0] as const),
  ).filter(({ cell, from }) => {
    const { room, door } = floor.cells[cell]
    return from !== undefined && room === lobby && door === undefined
  })
  if (ends.length === 0) return now
  const { value, random } = randomBelow(fight.random, ends.length)
  const way = wayTo(floor, ends[value])
  return {
    state,
    fight: withFighter({ ...fight, random }, id, (each) => ({ ...each, way })),
  }
}

/** One who goes home, and shuts the front door behind them if they had to open it. */
const goHome = (
  { world, floor, config }: Around,
  { state, fight }: Now,
  fighter: Fighter,
): Now => {
  const { id, place, opened } = fighter
  const front = frontDoorOf(world)!
  const without = {
    state,
    fight: {
      ...fight,
      fighters: fight.fighters.filter((each) => each.id !== id),
    },
  }
  const end = floor.cellAt(world.wayOut!)
  const wayOut = () => {
    const open = { ...state.doors, [front.id]: true }
    const all = reachedFrom(
      ...([floor, open, floor.cellAt(place), [], 0, Infinity, 0] as const),
    )
    const out = all.find(({ cell }) => cell === end)
    return out ? wayTo(floor, out) : []
  }
  const along = goAlong(place, fighter.way ?? wayOut(), config.snow.leaveSpeed)
  const isInFront = isTouching(front, along.place, config)
  const opens = isShut(floor, state.doors, along.place)
  const isBehind =
    opened && isInStreet(world, along.place) && !isInFront && !opens
  const others = without.fight.fighters
  const isFree =
    !isInDoorway(front, state, config) &&
    !others.some((each) => isTouching(front, each.place, config))
  const shuts = isBehind && isFree
  const doors =
    opens || shuts ? { ...state.doors, [front.id]: opens } : state.doors
  if (along.way.length === 0) return { ...without, state: { ...state, doors } }
  const { opened: _, ...rest } = fighter
  void _
  const next: Fighter = {
    ...{ ...rest, ...along },
    ...((opens || (opened && !shuts)) && { opened: true }),
  }
  return {
    state: { ...state, doors },
    fight: withFighter(fight, id, () => next),
  }
}

/** Whether one has to give up: it is over, or the front door is shut on them. */
const isDone = (
  { world, floor, config }: Around,
  { step, doors }: GameState,
  since: number,
  { place }: Fighter,
) =>
  step >= since + stepsIn(config.snow.lasts, config) ||
  isShut(floor, doors, place) ||
  (isInStreet(world, place) && !isSnowIn(world, { doors }))

/** The state at the end of a step, for the snowball fight in it. */
export const stepSnow = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const { snowFight, step } = before
  const guests = shared(
    before.guests,
    before.guests.map((guest) =>
      guest.snowed
        ? withoutSaid(guest, ["snowballHitMe"], step, config)
        : guest,
    ),
  )
  const state = guests === before.guests ? before : { ...before, guests }
  if (!snowFight) return state
  const around = { world, floor: floorOf(world, config), config }
  const isDown = ({ lands }: Snowball) => lands <= step
  const flying = {
    ...{ ...snowFight, balls: snowFight.balls.filter((each) => !isDown(each)) },
  }
  const landed = snowFight.balls
    .filter(isDown)
    .reduce<Now>((now, ball) => land(around, now, ball), {
      ...{ state, fight: flying },
    })
  const after = snowFight.fighters.reduce<Now>((now, { id }) => {
    const found = now.fight.fighters.find((each) => each.id === id)!
    const isGoing =
      found.goesHome || isDone(around, now.state, snowFight.since, found)
    if (isGoing)
      return goHome(around, now, found.goesHome ? found : sentHome(found))
    return throwOne(around, runAbout(around, now, found), id)
  }, landed)
  const { snowFight: _, ...over } = after.state
  void _
  const isOver =
    after.fight.fighters.length === 0 && after.fight.balls.length === 0
  return isOver ? over : { ...over, snowFight: after.fight }
}
