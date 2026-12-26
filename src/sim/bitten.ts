import { isInBed } from "./beds"
import { cartLeftBy } from "./cart"
import { dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { withoutLitterOf } from "./litter"
import { isUpForMouse } from "./mice"
import { floorOf, goAlong, reachedFrom, wayTo, type Floor } from "./scurrying"
import { isAboutShower } from "./stays"
import { seatWith } from "./seats"
import { shared, withChanged } from "./shared"
import type { GameState, Guest, Player } from "./state"
import { walk } from "./walking"
import {
  findRoom,
  isInStreet,
  roomAt,
  type Place,
  type World,
  distance,
} from "./world"
import { isSaidBy } from "./speech"
import { isAtFrontDesk } from "./standing"

/*
 * What a bite of the goose does. Nobody is hurt. A player yelps, drops what they carry
 * and what they do, hops on a step or two with their hands on their bum, and can go on
 * after about a second. It never costs them money or stars.
 *
 * A guest yelps too, and runs: up to their room if they were only down in the lobby, on
 * to where they were going, or away from the desk, to come back there once they
 * have got their breath back. It costs a star, once a stay, and the goose leaves them
 * alone after it.
 */

/**
 * Whether the goose may go for a guest: one who is up and about in the inn, and whom it
 * hasn't bitten yet, unless it has come back for them.
 */
export const isFairGame = (
  world: World,
  guest: Guest,
  isGrudge = false,
): boolean => {
  const { gooseBit, plan, doing, room, place } = guest
  if (
    (gooseBit && !isGrudge) ||
    plan === "stay" ||
    plan === "out" ||
    plan === "inspect"
  )
    return false
  if (isInBed(guest) || isUpForMouse(doing) || isInStreet(world, place))
    return false
  return room === null || findRoom(world, place) !== room
}

type Move = -1 | 0 | 1
const TURNS = [0, 1, -1, 2, -2, 3, -3, 4]
/** The eight ways to go, clockwise. */
const WAYS: readonly (readonly [Move, Move])[] = [
  ...([
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
  ] as const),
  ...([
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ] as const),
]

/** What tells what is in the way of who walks. */
type InWay = Pick<GameState, "doors" | "junk">

/** Which way somebody is pushed: from the goose, or past what is in the way there. */
const pushOf = (
  world: World,
  around: InWay,
  player: Player,
  from: Place,
  config: Config,
): readonly [Move, Move] => {
  const [x, y] = [player.place.x - from.x, player.place.y - from.y]
  const far = Math.max(1, distance(from, player.place))
  const straight = WAYS.map(([moveX, moveY], index) => ({
    index,
    along: (x * moveX + y * moveY) / far / Math.sqrt(moveX ** 2 + moveY ** 2),
  })).toSorted((one, other) => other.along - one.along)[0].index
  const ends = TURNS.map((turn) => {
    const way = WAYS[(straight + turn + WAYS.length) % WAYS.length]
    let end = player
    for (let i = 0; i < config.goose.pushSteps; i += 1)
      end = pushed(world, around, end, way, config)
    return { way, far: distance(end.place, player.place) }
  })
  const enough = (config.goose.pushSteps * config.playerSpeed) / 2
  return (ends.find((end) => end.far >= enough) ?? ends[0]).way
}

const pushed = (
  world: World,
  { doors, junk }: InWay,
  player: Player,
  [moveX, moveY]: readonly [Move, Move],
  config: Config,
) =>
  walk(
    ...([world, doors, player] as const),
    { ...NO_INPUT, moveX, moveY },
    ...([config, junk] as const),
  )

/** The state once it has bitten a player. */
export const bitePlayer = (
  world: World,
  state: GameState,
  id: string,
  from: Place,
  config: Config,
): GameState => {
  const { step } = state
  const victim = state.players.find((player) => player.id === id)!
  const [moveX, moveY] = pushOf(world, state, victim, from, config)
  const { workIn: _, ...idle } = victim
  void _
  const bitten: Player = {
    ...idle,
    bitten: { left: config.goose.yelpSteps, moveX, moveY },
    said: { choice: "ouch", since: step },
  }
  return {
    ...{ ...state, ...withoutLitterOf(world, state, victim, config) },
    cart: cartLeftBy(world, state, victim, config),
    players: state.players.map((player) =>
      player === victim ? bitten : player,
    ),
  }
}

/** A player who has been bitten, after a step in which they can do nothing about it. */
export const stepYelp = (
  world: World,
  state: Pick<GameState, "step"> & InWay,
  player: Player,
  bitten: NonNullable<Player["bitten"]>,
  config: Config,
): Player => {
  const { yelpSteps, pushSteps } = config.goose
  const { left, moveX, moveY } = bitten
  if (left <= 1) {
    const { bitten: _, ...over } = player
    void _
    if (bitten.by === "egg") return over
    return { ...over, said: { choice: "itFollowsMe", since: state.step + 1 } }
  }
  const isPushed = yelpSteps - left < pushSteps
  const on = isPushed
    ? pushed(world, state, player, [moveX, moveY], config)
    : player
  return { ...on, bitten: { ...bitten, left: left - 1 } }
}

/** Where somebody at the desk runs: as far from there as they get in the lobby. */
const refugeFrom = (
  world: World,
  floor: Floor,
  doors: GameState["doors"],
  place: Place,
  goose: Place,
): readonly Place[] => {
  const { cells } = floor
  const room = roomAt(world, place)
  const [best] = reachedFrom(floor, doors, floor.cellAt(place), [], 0, Infinity)
    .filter(({ cell }) => cells[cell].room === room && !cells[cell].door)
    .map((end) => {
      const { at } = cells[end.cell]
      const far = distance(at, goose) + distance(at, place)
      return { end, far }
    })
    .toSorted((one, other) => other.far - one.far)
  return best ? wayTo(floor, best.end) : []
}

/** Somebody who was only down in the lobby, and goes back up. */
const goUp = (world: World, guest: Guest): Guest => {
  const isDown =
    guest.plan === "goSit" ||
    guest.plan === "goSteal" ||
    guest.plan === "sit" ||
    guest.plan === "stand" ||
    guest.plan === "toProtest" ||
    guest.plan === "protest" ||
    guest.plan === "getCoffee" ||
    guest.plan === "atMachine" ||
    guest.plan === "toPhone" ||
    guest.plan === "onPhone" ||
    guest.plan === "potter" ||
    isAboutShower(guest)
  // Who is in a doorway gets through it first.
  if (!isDown || guest.through) return guest
  const { seat, busyUntil: _, cup: __, onCall: ___, ...up } = guest
  void [_, __, ___]
  const place =
    guest.plan === "sit"
      ? (seatWith(world, seat)?.beside ?? guest.place)
      : guest.place
  // Who only came in for shelter goes out again.
  if (guest.shelters) {
    const { doing: ___, ...outside } = up
    void ___
    return { ...outside, place, plan: "leave" }
  }
  // Who has no room to go up to sits down again.
  if (guest.room === null) {
    const { doing: ___, ...sits } = up
    void ___
    return { ...sits, seat, place, plan: "goSit" }
  }
  return { ...up, place, plan: "goUp", doing: "toBed" }
}

/** The state once it has bitten a guest. */
export const biteGuest = (
  world: World,
  state: GameState,
  id: string,
  from: Place,
  config: Config,
): GameState => {
  const { step, doors, playFrom } = state
  const floor = floorOf(world, config)
  const dayAt = (step: number) =>
    dayOf(timeOf({ step, playFrom }, config), config)
  // It can come back on another day: see gooseReturns.ts.
  const isFirst =
    !state.guests.some(({ gooseBit }) => gooseBit) &&
    !state.payments.some(
      ({ reasons, paidAt }) =>
        reasons.includes("gooseBit") && dayAt(paidAt) === dayAt(step),
    )
  const bite = (guest: Guest): Guest => ({
    ...goUp(world, guest),
    // Who was bitten before doesn't mind it any more or less.
    gooseBit: guest.gooseBit ?? (isFirst ? "first" : "later"),
    bitten: {
      steps: 0,
      ...(isAtFrontDesk(guest) && {
        back: guest.place,
        way: refugeFrom(world, floor, doors, guest.place, from),
      }),
    },
    says: { line: "gooseBitMe", since: step },
  })
  return {
    ...state,
    guests: withChanged(state.guests, id, bite),
  }
}

/** A guest after a step of it: they hop, and then run, and some of them back. */
const runOn = (
  world: World,
  { doors }: GameState,
  guest: Guest,
  bitten: NonNullable<Guest["bitten"]>,
  config: Config,
): Guest => {
  const { hopSteps, hidesSteps, runsSteps } = config.goose
  const steps = bitten.steps + 1
  const { bitten: _, ...over } = guest
  void _
  const { back, way = [] } = bitten
  if (!back)
    return steps >= runsSteps || guest.plan === "stay"
      ? over
      : { ...guest, bitten: { steps } }
  if (steps <= hopSteps) return { ...guest, bitten: { ...bitten, steps } }
  const { place, way: left } = goAlong(guest.place, way, config.panic.speed)
  const on = { steps, back, ...(bitten.returns && { returns: true as const }) }
  if (left.length > 0) return { ...guest, place, bitten: { ...on, way: left } }
  if (bitten.returns) return { ...over, place: back }
  if (steps < hidesSteps) return { ...guest, place, bitten: on }
  const floor = floorOf(world, config)
  const end = floor.cellAt(back)
  const home = reachedFrom(
    ...([floor, doors, floor.cellAt(place), [], 0, Infinity] as const),
  ).find(({ cell }) => cell === end)
  const toDesk = [...(home ? wayTo(floor, home) : []), back]
  return { ...guest, place, bitten: { ...on, returns: true, way: toDesk } }
}

/** The state at the end of a step, for the guests it has bitten. */
export const stepBitten = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const guests = shared(
    state.guests,
    state.guests.map((guest) => {
      if (!guest.gooseBit) return guest
      const ran = guest.bitten
        ? runOn(world, state, guest, guest.bitten, config)
        : guest
      const { says, ...silent } = ran
      const isOver =
        says?.line === "gooseBitMe" && isSaidBy(says, state.step, config)
      return isOver ? silent : ran
    }),
  )
  return guests === state.guests ? state : { ...state, guests }
}
