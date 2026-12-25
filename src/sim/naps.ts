import { isBellRung } from "./bell"
import { dayOf, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { isInDoorway } from "./doors"
import { deal, numberIn, randomBelow, seedRandom } from "./random"
import { hasRun } from "./running"
import { isSaidBy } from "./speech"
import type { GameState, Guest, Nap, Noise } from "./state"
import { AS_GUEST, frontDoorOf } from "./visitor"
import { insideFrontDoor, isInside, roundThings, widerBy } from "./ways"
import {
  distance,
  middleOf,
  partWay,
  roomAt,
  type Place,
  type World,
} from "./world"

/*
 * Twelve people who come in from the street on a later day, lie down on the floor of the
 * lobby for an hour, and pay for silence. A noise wakes some of them, who nod off again
 * after a while. Each who sleeps as the hour is over pays, and if all are awake at once
 * they leave there and then, and pay nothing.
 * They are no guests. The state only has since when they are there and who is awake, and
 * where they are follows from the step.
 */

/** How far apart mats lie, and how far their middle is from anything, in tiles. */
const MATS = {
  across: 1,
  along: 1.5,
  off: { x: 0.4, y: 0.7 },
  offDoors: 0.8,
  offMachine: 0.6,
}

/** What lies ready for them: the mats, and the way to each from the front door. */
type Laid = Readonly<{
  config: Config
  mats: readonly Place[]
  ways: readonly (readonly Place[])[]
}>

const layMats = (world: World, config: Config): Place[] => {
  const { unitsPerTile, naps } = config
  const room = world.rooms[roomAt(world, world.desk)]
  const tiles = (count: number) => Math.round(count * unitsPerTile)
  const off = { x: tiles(MATS.off.x), y: tiles(MATS.off.y) }
  const { walls, furniture, fixtures, doors, floors } = room
  const things = [
    ...[...walls, ...furniture],
    // With room to stand there
    ...fixtures.map((each) => widerBy(tiles(MATS.offMachine), each)),
    // Clear of the ways to the desk
    ...room.scenery.rugs.filter(({ kind }) => kind !== "rug"),
    ...doors.map((door) => widerBy(tiles(MATS.offDoors), door)),
    ...(world.counter ? [world.counter.behind] : []),
  ].map(({ x, y, width, height }) => ({
    ...{ x: x - off.x, y: y - off.y },
    ...{ width: width + 2 * off.x, height: height + 2 * off.y },
  }))
  return floors
    .flatMap(({ x, y, width, height }) => {
      const places: Place[] = []
      const [right, bottom] = [x + width - off.x, y + height - off.y]
      for (let at = right; at >= x + off.x; at -= tiles(MATS.across))
        for (let up = bottom; up >= y + off.y; up -= tiles(MATS.along))
          places.push({ x: at, y: up })
      return places
    })
    .filter((place) => !things.some((thing) => isInside(place, thing)))
    .toSorted(
      (one, other) => distance(other, world.desk) - distance(one, world.desk),
    )
    .slice(0, naps.count)
}

/** The way to a mat from the threshold of the front door. */
const wayTo = (world: World, mat: Place, config: Config): readonly Place[] => {
  const door = frontDoorOf(world)
  const inside = insideFrontDoor(world)
  if (!door || !inside) return [mat]
  const room = roomAt(world, world.desk)
  const way = [{ x: inside.x, y: middleOf(door).y }, inside]
  // As many corners as any way has, and more
  for (let i = 0; i < 20 && way.at(-1) !== mat; i += 1)
    way.push(roundThings(world, room, way.at(-1)!, mat, config))
  return way
}

const known = new WeakMap<World, Laid>()
const laidIn = (world: World, config: Config): Laid => {
  const before = known.get(world)
  if (before?.config === config) return before
  const mats = layMats(world, config)
  const ways = mats.map((mat) => wayTo(world, mat, config))
  const laid = { config, mats, ways }
  known.set(world, laid)
  return laid
}

/** The middle of each mat, on the free floor around the desk. */
export const matsIn = (world: World, config: Config): readonly Place[] =>
  laidIn(world, config).mats

const lengthOf = (way: readonly Place[]) =>
  way
    .slice(1)
    .reduce((far, place, i) => far + Math.round(distance(way[i], place)), 0)

/** Where somebody is who has gone so far along a way. */
const along = (way: readonly Place[], far: number): Place => {
  let left = far
  for (const [i, to] of way.slice(1).entries()) {
    const length = Math.round(distance(way[i], to))
    if (left < length) return partWay(way[i], to, left / length)
    left -= length
  }
  return way[way.length - 1]
}

/** One of them, while they are there. */
export type Napper = Readonly<{
  who: number
  place: Place
  /** They are on their mat, asleep or not. */
  isLying: boolean
  isAwake: boolean
}>

type When = Pick<GameState, "step" | "nap">

/** Those of them who are in the inn now. */
export const nappersAt = (
  world: World,
  { step, nap }: When,
  config: Config,
): Napper[] => {
  if (!nap) return []
  const { apart, speed } = config.naps
  const { since, leaves, awake } = nap
  return laidIn(world, config).ways.flatMap((way, who): Napper[] => {
    const length = lengthOf(way)
    const gone = (from: number) => (step - from - who * apart) * speed
    const came = gone(since)
    const left = leaves === undefined ? 0 : Math.max(0, gone(leaves))
    if (came < 0 || left > length) return []
    const isLying = came >= length && left === 0
    const isAwake =
      leaves !== undefined || awake.some((each) => each.who === who)
    const place = along(way, left > 0 ? length - left : came)
    return [{ who, place, isLying, isAwake }]
  })
}

/** Until so many steps after they begin to come in or leave, the front door is open. */
const DOOR_STAYS = 30

const isDoorOpen = (
  world: World,
  { step, nap }: When,
  config: Config,
): boolean => {
  if (!nap) return false
  const { count, apart } = config.naps
  const isPassing =
    nap.leaves === undefined
      ? step < nap.since + count * apart + DOOR_STAYS
      : nappersAt(world, { step, nap }, config).length > 0
  return step >= nap.since && isPassing
}

/** The doors as they leave them. They shut the front door after the last of them. */
const doorsAfter = (
  world: World,
  state: GameState,
  nap: Nap | null,
  config: Config,
): GameState["doors"] => {
  const door = frontDoorOf(world)
  const { doors, step } = state
  if (!door) return doors
  const isOpen = isDoorOpen(world, { step, nap }, config)
  const was = isDoorOpen(world, { step: step - 1, nap: state.nap }, config)
  const opens = isOpen && !doors[door.id]
  const shuts =
    was && !isOpen && doors[door.id] && !isInDoorway(door, state, config)
  return opens || shuts ? { ...doors, [door.id]: isOpen } : doors
}

/** They begin to come in, and the phone is to ring while they sleep. */
export const startNap = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, phone } = state
  const now = Math.floor(timeOf(state, config))
  const at = now + config.naps.settles + config.naps.phoneAt
  const isToday = phone.day === dayOf(now, config)
  const calls = [...phone.calls, { at }].toSorted((a, b) => a.at - b.at)
  return {
    ...state,
    nap: { since: step, random: seedRandom(step), awake: [] },
    ...(isToday && { phone: { ...phone, calls } }),
  }
}

type Before = Readonly<{
  /** The state as the step began. */
  before: GameState
  /** The doors once players had used them, and guests hadn't. */
  pressed: GameState["doors"]
}>

/** The noises that are heard in the lobby in a step. */
const noisesIn = (
  world: World,
  state: GameState,
  { before, pressed }: Before,
  drawnBefore: number,
  config: Config,
): Readonly<{ noises: readonly Exclude<Noise, "tread">[]; random: number }> => {
  const { runPercent, ringsEvery } = config.naps
  const lobby = roomAt(world, world.desk)
  const { step, players, guests, phone } = state
  const isRunIn = players.some((player) => {
    const was = before.players.find(({ id }) => id === player.id)
    return was && hasRun(was, player) && roomAt(world, player.place) === lobby
  })
  const chance = isRunIn ? randomBelow(drawnBefore, 100) : null
  const isShouted = guests.some(({ id, says, place }) => {
    const was = before.guests.find((guest) => guest.id === id)?.says
    if (!says || says.since === was?.since) return false
    const { isShouted: loud, sung } = DIALOGUE[says.line]
    const isLoud = Boolean(loud || (sung && !sung.isSoft))
    return loud === "everywhere" || (isLoud && roomAt(world, place) === lobby)
  })
  const heard: Readonly<Record<Exclude<Noise, "tread">, boolean>> = {
    run: chance !== null && chance.value < runPercent,
    door: world.rooms[lobby].doors.some(
      ({ id }) => pressed[id] !== before.doors[id],
    ),
    phone:
      phone.rings !== undefined &&
      (step - phone.rings.since) % ringsEvery === 0,
    bell: isBellRung(before, state, config),
    shout: isShouted,
  }
  const all = ["run", "door", "phone", "bell", "shout"] as const
  return {
    noises: all.filter((noise) => heard[noise]),
    random: chance?.random ?? drawnBefore,
  }
}

/** Who is awake after a step in which all were to be asleep. */
const wakeSome = (
  world: World,
  state: GameState,
  nap: Nap,
  when: Before,
  config: Config,
): Nap => {
  const { treadsWithin, wakes, dozesAfter } = config.naps
  const { step } = state
  const mats = matsIn(world, config)
  const isStill = ({ since }: Nap["awake"][number]) =>
    step - since < stepsIn(dozesAfter, config)
  let awake = nap.awake.every(isStill) ? nap.awake : nap.awake.filter(isStill)
  const sleepers = () =>
    mats.flatMap((_, who) =>
      awake.some((each) => each.who === who) ? [] : [who],
    )
  const wake = (whom: readonly number[], by: Noise) => {
    if (whom.length > 0)
      awake = [...awake, ...whom.map((who) => ({ who, since: step, by }))]
  }
  const near = treadsWithin * config.unitsPerTile
  const isTroddenOn = (who: number) =>
    state.players.some(
      ({ place, away }) => !away && distance(place, mats[who]) < near,
    )
  wake(sleepers().filter(isTroddenOn), "tread")
  const heard = noisesIn(world, state, when, nap.random, config)
  let { random } = heard
  for (const noise of heard.noises) {
    const count = numberIn(wakes[noise], random)
    const asleep = sleepers()
    const most = Math.min(count.value, asleep.length)
    const drawn = deal(asleep, most, count.random)
    random = drawn.random
    wake(drawn.dealt, noise)
  }
  return awake === nap.awake && random === nap.random
    ? nap
    : { ...nap, awake, random }
}

/** Those who nap at the end of a step, and what they pay. */
export const stepNap = (
  world: World,
  state: GameState,
  config: Config,
  when: Before,
): Partial<GameState> => {
  if (!state.nap) return {}
  const { step } = state
  const { settles, lasts, pays } = config.naps
  const after = (nap: Nap | null, tips = state.tips) => ({
    ...{ nap, doors: doorsAfter(world, state, nap, config) },
    ...(tips !== undefined && { tips }),
  })
  if (state.nap.leaves !== undefined) {
    const isOver =
      step > state.nap.leaves && nappersAt(world, state, config).length === 0
    return after(isOver ? null : state.nap)
  }
  const gone = step - state.nap.since - stepsIn(settles, config)
  if (gone < 0) return after(state.nap)
  const nap = wakeSome(world, state, state.nap, when, config)
  const asleep = matsIn(world, config).length - nap.awake.length
  if (asleep > 0 && gone < stepsIn(lasts, config)) return after(nap)
  const paid = asleep * pays
  return after(
    { ...nap, leaves: step },
    paid > 0 ? (state.tips ?? 0) + paid : state.tips,
  )
}

/** What who was woken says of the noise. */
const COMPLAINS: Readonly<Record<Noise, LineId>> = {
  run: "napRun",
  door: "napDoor",
  phone: "napPhone",
  bell: "napBell",
  shout: "napShout",
  tread: "napTread",
}
/** All that is said by any of them. */
export const SAID_AT_NAP: readonly LineId[] = [
  ...[...Object.values(COMPLAINS), "napArrives" as const],
  ...(["napThanks", "napNoPay"] as const),
]
/** So many steps after they have begun to come in, the first of them says what they want. */
const TELLS_AFTER = 40

/** What is said by one of them, and where. */
export type SaidAtNap = Readonly<{
  who: number
  place: Place
  line: LineId
  since: number
}>

/** What they say now: of those who a noise has woken, one. */
export const sayingAtNap = (
  world: World,
  state: When,
  config: Config,
): SaidAtNap[] => {
  const { nap, step } = state
  if (!nap) return []
  const { since, awake, leaves } = nap
  const isPaid = awake.length < matsIn(world, config).length
  const woken = awake.filter(
    (each, i) => i === 0 || awake[i - 1].since !== each.since,
  )
  const told =
    leaves === undefined
      ? [
          { who: 0, line: "napArrives" as const, since: since + TELLS_AFTER },
          ...woken.map(({ by, ...each }) => ({
            ...{ ...each, line: COMPLAINS[by] },
          })),
        ]
      : [
          {
            // The last to go, so that there is time to read it
            who: matsIn(world, config).length - 1,
            line: isPaid ? ("napThanks" as const) : ("napNoPay" as const),
            since: leaves,
          },
        ]
  const there = nappersAt(world, state, config)
  return told.flatMap((said) => {
    const place = there.find(({ who }) => who === said.who)?.place
    const isNow = step >= said.since && !isSaidBy(said, step, config)
    return place && isNow ? [{ ...said, place }] : []
  })
}

/** The id by which one of them is drawn, and which of them that is. */
const NAPPER = "napper-"
export const isNapper = (id: string) => id.startsWith(NAPPER)

/** A state as it is drawn: with them among the guests, as they are drawn like one. */
export const withNappers = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const there = nappersAt(world, state, config)
  if (there.length === 0) return state
  const { looks } = config.arrivals
  const guests = there.map(({ who, place, isLying, isAwake }): Guest => ({
    ...{ ...AS_GUEST, id: `${NAPPER}${who}`, look: who % looks, place },
    room: null,
    ...(isLying && { doing: isAwake ? "reading" : "sleeping" }),
  }))
  return { ...state, guests: [...state.guests, ...guests] }
}
