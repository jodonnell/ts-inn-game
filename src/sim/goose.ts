import { isNight } from "./bedtime"
import { biteGuest, bitePlayer, isFairGame, stepBitten } from "./bitten"
import { MINUTES_PER_DAY, playStepAt, stepsIn, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { endingStartOf } from "./ending"
import { isBoardedUp } from "./doors"
import { nearestSays } from "./mouseOut"
import {
  FAR_PER_TILE,
  floorOf,
  goAlong,
  isShut,
  reachedFrom,
  wayTo,
  type Floor,
  type Reached,
} from "./scurrying"
import type {
  GameState,
  Goose,
  GooseReturns,
  GooseState,
  Person,
} from "./state"
import { frontDoorOf } from "./visitor"
import { insideFrontDoor } from "./ways"
import {
  isInStreet,
  middleOf,
  roomAt,
  type Place,
  type World,
  distance,
} from "./world"

/*
 * The goose is the mouse the other way round: players chase the mouse, and the goose
 * chases them. It storms in by the front door, and goes for whoever is about, guests and
 * players. It waddles after them, a little faster than they walk. Near them it stops and
 * hisses, as a warning, and then charges in a straight line to where they were just
 * then. Whoever it gets has been bitten: see bitten.ts. It backs off and honks,
 * pleased with itself, before it goes for the next.
 *
 * It uses open doors only. A shut one holds it until it has banged it open. As it
 * follows people, they can lead it out of the front door. Out there it is gone for good
 * once that is shut, or once it is some way down the street. If nobody manages, it has
 * had enough by the evening, and struts out by itself.
 */

/** Whether there is a goose somewhere, also one that runs off down the street. */
export const isLooseGoose = (goose: GooseState): goose is Goose =>
  typeof goose !== "string"

/** Whether there is a goose to run from. It is over once it runs off outside. */
export const isGooseAbout = ({ goose }: Pick<GameState, "goose">): boolean =>
  isLooseGoose(goose) && goose.does !== "leaves"

/** Whether it is so late that it would only leave again. */
const isLate = (state: GameState, config: Config) =>
  timeOf(state, config) % MINUTES_PER_DAY >= config.goose.leavesAt

/** Since when the door is open for it, or it is in, on a day on which it is back. */
export const timesOf = ({
  gooseReturns,
}: Pick<GameState, "gooseReturns">): Exclude<GooseReturns, string> =>
  gooseReturns === null || gooseReturns === "waits" ? {} : gooseReturns

/** Whether it has been in the inn for as long as it stays on a later day. */
const isBored = (state: GameState, config: Config) => {
  const { inSince } = timesOf(state)
  const { stays } = config.troubles.goose
  return inSince !== undefined && state.step - inSince >= stepsIn(stays, config)
}

/**
 * The state with the goose at the front door, which it throws open. Nothing changes
 * before play has begun, in the evening or at night.
 */
const stormIn = (world: World, state: GameState, config: Config): GameState => {
  const door = frontDoorOf(world)
  if (!door || state.playFrom === null) return state
  if (isLate(state, config) || isNight(state)) return state
  const outside = world.rooms[door.to.room].markers[door.to.marker]
  return {
    ...state,
    doors: { ...state.doors, [door.id]: true },
    goose: { place: { ...outside }, does: "storms", since: state.step },
  }
}

/** It comes for the first time, which it does once at most. */
export const sendGoose = (
  world: World,
  state: GameState,
  config: Config = CONFIG,
): GameState =>
  state.goose === "notYet" ? stormIn(world, state, config) : state

/** It comes back on a later day, unless it is about: see gooseReturns.ts. */
export const bringBackGoose = (
  world: World,
  state: GameState,
  config: Config,
): GameState =>
  isLooseGoose(state.goose) ? state : stormIn(world, state, config)

type Target = Readonly<{ who: Person; place: Place }>

const isSame = (one: Person | undefined, other: Person | undefined) =>
  one !== undefined && one.kind === other?.kind && one.id === other.id

/** Whom it has come back for, until it has bitten somebody. */
const grudgeIn = ({ goose, grudge }: GameState) =>
  isLooseGoose(goose) && !goose.last && grudge ? grudge : undefined

/** All that it could go for now. */
const targetsIn = (world: World, state: GameState): readonly Target[] => [
  ...state.players
    .filter(
      ({ away, inBed, reads, bitten }) =>
        !away && inBed === undefined && reads === undefined && !bitten,
    )
    .map(({ id, place }) => ({ who: { kind: "player" as const, id }, place })),
  ...state.guests
    .filter((guest) =>
      isFairGame(
        world,
        guest,
        isSame({ kind: "guest", id: guest.id }, grudgeIn(state)),
      ),
    )
    .map(({ id, place }) => ({ who: { kind: "guest" as const, id }, place })),
]

/** Those of them that it chooses from: only whom it has come back for, if they are there. */
const preyIn = (world: World, state: GameState): readonly Target[] => {
  const targets = targetsIn(world, state)
  const known = targets.filter(({ who }) => isSame(who, grudgeIn(state)))
  return known.length > 0 ? known : targets
}

/** The goose as it begins to do something else. It keeps whom it is after, and bit last. */
const begin = (
  { place, after, last }: Goose,
  does: Goose["does"],
  since: number,
  more: Partial<Goose> = {},
): Goose => ({
  ...{ place, does, since },
  ...(after && { after }),
  ...(last && { last }),
  ...more,
})

type Around = Readonly<{
  world: World
  state: GameState
  floor: Floor
  config: Config
}>

/** All that it can get to, straight across the open floor too. */
export const waysFrom = (
  floor: Floor,
  doors: GameState["doors"],
  place: Place,
) => reachedFrom(floor, doors, floor.cellAt(place), [], 0, Infinity, 0)

/** All doors open that it can open: all but those that are boarded up. */
export const allOpen = (
  world: World,
  state: GameState,
  config: Config,
): GameState["doors"] =>
  Object.fromEntries(
    Object.keys(state.doors).map((id) => [
      id,
      !isBoardedUp(world, state, id, config),
    ]),
  )

const between = (from: Place, to: Place, share: number): Place => ({
  x: from.x + Math.round((to.x - from.x) * share),
  y: from.y + Math.round((to.y - from.y) * share),
})

const isOpenAt = (floor: Floor, doors: GameState["doors"], place: Place) =>
  floor.has(place) && !isShut(floor, doors, place)

/** How far it gets straight towards a place, before something is in the way. */
const straightOn = (
  { floor, state: { doors }, config }: Around,
  from: Place,
  to: Place,
): Place => {
  const parts = Math.ceil((8 * distance(from, to)) / config.unitsPerTile)
  let place = from
  for (let i = 1; i <= parts; i += 1) {
    const next = between(from, to, i / parts)
    if (!isOpenAt(floor, doors, next)) return place
    place = next
  }
  return place
}

/**
 * Whom it goes for next, of those it can get to: the nearest, where players seem nearer
 * than they are, and so does whom it is after already. Whom it has just bitten seems
 * further. At first it wants a guest in the lobby, for players to see what it does.
 */
const choose = (
  { world, floor, config }: Around,
  { last, after }: Goose,
  targets: readonly Target[],
  ways: readonly Reached[],
) => {
  const { likesPlayers, sticksTo, spares, startsWith } = config.goose
  const lobby = roomAt(world, world.desk)
  const wayOf = new Map(ways.map((way) => [way.cell, way]))
  const reached = targets.flatMap((target) => {
    const way = wayOf.get(floor.cellAt(target.place))
    if (!way) return []
    const { who, place } = target
    const isFirst =
      !last && who.kind === "guest" && roomAt(world, place) === lobby
    const seems =
      way.far / FAR_PER_TILE -
      (who.kind === "player" ? likesPlayers : 0) -
      (isSame(who, after) ? sticksTo : 0) +
      (isSame(who, last) ? spares : 0) -
      (isFirst ? startsWith : 0)
    return [{ target, way, seems }]
  })
  return reached.toSorted((one, other) => one.seems - other.seems)[0]
}

/** The way up to the first shut door on it, and which that is. */
export const upToDoor = (
  floor: Floor,
  doors: GameState["doors"],
  end: Reached,
): Readonly<{ way: Reached; door?: string }> => {
  let [way, door]: [Reached, string | undefined] = [end, undefined]
  for (let at: Reached | undefined = end; at; at = at.from) {
    const { door: through } = floor.cells[at.cell]
    if (through !== undefined && !doors[through] && at.from)
      [way, door] = [at.from, through]
  }
  return { way, ...(door !== undefined && { door }) }
}

type Did = Readonly<{ goose: Goose; opens?: string; bites?: Person }>

const stalk = (around: Around, goose: Goose): Did => {
  const { world, state, floor, config } = around
  const { step, doors } = state
  const { goose: set, unitsPerTile } = config
  const spent = step - goose.since
  const targets = preyIn(world, state)
  const seen = targets.find(({ who }) => isSame(who, goose.after))
  if (seen && spent >= set.looksSteps) {
    const { who, place } = seen
    const but = who.kind === "guest" ? set.guestTiles * unitsPerTile : 0
    const isNear =
      distance(goose.place, place) <= set.hissTiles * unitsPerTile &&
      distance(straightOn(around, goose.place, place), place) <= but
    if (isNear) return { goose: begin(goose, "hisses", step, { to: place }) }
  }
  if (spent % set.looksSteps !== 0 && goose.way) return walkOn(around, goose)
  const open = waysFrom(floor, doors, goose.place)
  const next =
    choose(around, goose, targets, open) ??
    choose(
      around,
      goose,
      targets,
      waysFrom(floor, allOpen(world, state, config), goose.place),
    )
  const { after: _, way: __, ...idle } = goose
  void [_, __]
  if (!next) return { goose: idle }
  const { way, door } = upToDoor(floor, doors, next.way)
  const after = next.target.who
  if (door !== undefined && way.from === undefined)
    return { goose: begin({ ...idle, after }, "bangs", step, { door }) }
  return walkOn(around, { ...idle, after, way: wayTo(floor, way) })
}

/** It goes on along its way, and stops where a door has been shut on it. */
const walkOn = (
  { floor, state: { doors }, config }: Around,
  goose: Goose,
  speed = config.goose.speed,
): Did => {
  const { way: before = [], ...stays } = goose
  const { place, way } = goAlong(goose.place, before, speed)
  if (isShut(floor, doors, place)) return { goose: stays }
  return { goose: { ...stays, place, ...(way.length > 0 && { way }) } }
}

const hiss = (around: Around, goose: Goose): Did => {
  const { world, state, config } = around
  const { step } = state
  const { hissSteps, locksSteps, chargeTiles } = config.goose
  const spent = step - goose.since
  const target = targetsIn(world, state).find(({ who }) =>
    isSame(who, goose.after),
  )
  const isLocked = spent > hissSteps - locksSteps
  const to = (!isLocked && target?.place) || goose.to || goose.place
  if (spent < hissSteps) return { goose: { ...goose, to } }
  // As far as it goes that way, past whoever is there
  const far = Math.max(1, distance(goose.place, to))
  const share = (chargeTiles * config.unitsPerTile) / far
  const end = straightOn(around, goose.place, between(goose.place, to, share))
  return { goose: begin(goose, "charges", step, { to: end }) }
}

/** How near somebody is to the way from one place to another. */
const offWay = (from: Place, to: Place, place: Place) => {
  const [x, y] = [to.x - from.x, to.y - from.y]
  const long = x * x + y * y
  const along =
    long === 0 ? 0 : ((place.x - from.x) * x + (place.y - from.y) * y) / long
  const share = Math.min(1, Math.max(0, along))
  return distance(place, { x: from.x + x * share, y: from.y + y * share })
}

/**
 * It runs straight on, until something is in the way, and bites whoever is in it. To
 * guests it finds its way: only players dodge.
 */
const charge = (around: Around, goose: Goose): Did => {
  const { world, state, config } = around
  const { step } = state
  const { chargeSpeed, biteTiles, guestTiles, chargeTiles } = config.goose
  const targets = targetsIn(world, state)
  const prey = targets.find(({ who }) => isSame(who, goose.after))
  const isGuest = prey?.who.kind === "guest"
  const to = isGuest ? prey.place : (goose.to ?? goose.place)
  const far = distance(goose.place, to)
  const ends =
    far <= chargeSpeed ? to : between(goose.place, to, chargeSpeed / far)
  const place = straightOn(around, goose.place, ends)
  const isBlocked = distance(place, ends) > 0
  const reach = (target: Target) =>
    (isGuest && isSame(target.who, goose.after) ? guestTiles : biteTiles) *
    config.unitsPerTile
  const [bitten] = targets
    .map((target) => ({
      ...{ who: target.who, reach: reach(target) },
      far: offWay(goose.place, place, target.place),
    }))
    .filter((each) => each.far <= each.reach)
    .toSorted((one, other) => one.far - other.far)
  const moved = { ...goose, place, to }
  if (bitten) return { goose: moved, bites: bitten.who }
  const most = Math.ceil((chargeTiles * config.unitsPerTile) / chargeSpeed)
  const isOver = isBlocked || far <= chargeSpeed || step - goose.since >= most
  return { goose: isOver ? begin(moved, "skids", step) : moved }
}

/** The way it backs off from somebody it has bitten: as far from them as it gets. */
const backOff = (
  { floor, state: { doors }, config }: Around,
  from: Place,
  victim: Place,
): readonly Place[] => {
  const far = config.goose.backsOff * FAR_PER_TILE
  const start = floor.cellAt(from)
  const ends = reachedFrom(floor, doors, start, [victim], 0, far, 0).filter(
    ({ cell }) => floor.cells[cell].door === undefined,
  )
  const [best] = ends.toSorted(
    (one, other) =>
      distance(floor.cells[other.cell].at, victim) -
      distance(floor.cells[one.cell].at, victim),
  )
  return best ? wayTo(floor, best) : []
}

const wayOutOf = (
  { world, floor }: Around,
  place: Place,
  doors: GameState["doors"],
): readonly Place[] => {
  const end = floor.cellAt(world.wayOut!)
  const way = waysFrom(floor, doors, place).find(({ cell }) => cell === end)
  return way ? wayTo(floor, way) : []
}

/** The goose as it goes on out of the inn, or null once it is at the end of the street. */
const leave = (around: Around, goose: Goose, speed: number): Did | null => {
  const { world, floor, state, config } = around
  const doors = allOpen(world, state, config)
  const way = goose.way ?? wayOutOf(around, goose.place, doors)
  const next = goAlong(goose.place, way, speed)
  if (next.way.length === 0) return null
  const { door } = floor.cells[floor.cellAt(next.place)]
  const opens = door !== undefined && !state.doors[door] ? door : undefined
  return { goose: { ...goose, ...next }, ...(opens && { opens }) }
}

/** What it does in a step, or null once it is gone for good. */
const act = (around: Around, goose: Goose): Did | null => {
  const { world, state, floor, config } = around
  const { step, doors } = state
  const { goose: set } = config
  const spent = step - goose.since
  const on = (does: Goose["does"], more?: Partial<Goose>): Did => ({
    goose: begin(goose, does, step, more),
  })
  switch (goose.does) {
    case "storms": {
      if (goose.way) {
        const { goose: next } = walkOn(around, goose, set.stormSpeed)
        return next.way
          ? { goose: next }
          : { goose: begin(next, "honks", step) }
      }
      const door = frontDoorOf(world)!
      const outside = world.rooms[door.to.room].markers[door.to.marker]
      const inside = insideFrontDoor(world)!
      // As far again as it is through the door
      const end = floor.cellAt(between(outside, inside, 1.6))
      const way = waysFrom(floor, doors, goose.place).find(
        ({ cell }) => cell === end,
      )
      return way ? { goose: { ...goose, way: wayTo(floor, way) } } : on("honks")
    }
    case "honks":
      return spent >= (goose.last ? set.boastSteps : set.honkSteps)
        ? on("stalks")
        : { goose }
    case "stalks":
      return stalk(around, goose)
    case "hisses":
      return hiss(around, goose)
    case "charges":
      return charge(around, goose)
    case "skids":
      return spent >= set.skidSteps ? on("stalks") : { goose }
    case "gloats": {
      const { goose: next } = walkOn(around, goose, set.backSpeed)
      return next.way ? { goose: next } : { goose: begin(next, "honks", step) }
    }
    case "bangs": {
      const { door } = goose
      if (door === undefined || doors[door]) return on("stalks")
      if (spent >= set.bangSteps) return { ...on("stalks"), opens: door }
      if (spent % set.looksSteps !== 0) return { goose }
      const open = waysFrom(floor, doors, goose.place)
      const targets = preyIn(world, state)
      // Somebody else is in reach, or nobody is behind it any more.
      return targets.length === 0 || choose(around, goose, targets, open)
        ? on("stalks")
        : { goose }
    }
    case "struts":
      return leave(around, goose, set.strutSpeed)
    case "leaves":
      return leave(around, goose, set.leaveSpeed)
  }
}

/** Shoved out of a doorway that is shut on it, on the side that it is nearer to. */
const shove = ({ floor }: Around, goose: Goose): Goose => {
  const doorsFrom = (room: string) => floor.doorsToStreet.get(room) ?? Infinity
  const [nearest] = floor.cells
    .filter(({ door }) => door === undefined)
    .map(({ at, room }) => ({ at, room, far: distance(at, goose.place) }))
    .toSorted(
      (one, other) =>
        // Rather out of the inn than in
        one.far - other.far || doorsFrom(one.room) - doorsFrom(other.room),
    )
  const { way: _, ...shoved } = goose
  void _
  return { ...shoved, place: nearest.at }
}

/** Whether it is outside for good: the front door is shut, or it is some way from it. */
const isShutOut = ({ world, state, config }: Around, { place }: Goose) => {
  if (!isInStreet(world, place)) return false
  const { id, doorway } = frontDoorOf(world)!
  const away = distance(place, middleOf(doorway!))
  return !state.doors[id] || away > config.goose.goneTiles * config.unitsPerTile
}

/** The state at the end of a step, with what the goose and whom it has bitten do in it. */
export const stepGoose = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const state = stepBitten(world, before, config)
  const { goose, step, doors } = state
  if (!isLooseGoose(goose)) return state
  const isOver =
    playStepAt(state) >= endingStartOf("headlights", state, config) &&
    playStepAt(state) < config.stepsPerDay
  if (isOver || isNight(state)) return { ...state, goose: "gone" }
  const around = { world, state, floor: floorOf(world, config), config }
  if (goose.does !== "leaves" && isShutOut(around, goose))
    return {
      ...state,
      goose: begin(goose, "leaves", step),
      players: nearestSays(state.players, goose.place, "andStayOut", step),
    }
  const isLeaving = goose.does === "leaves" || goose.does === "struts"
  if (!isLeaving && (isLate(state, config) || isBored(state, config)))
    return { ...state, goose: begin(goose, "struts", step) }
  const isCaught = isShut(around.floor, doors, goose.place)
  const did = isCaught
    ? {
        goose: begin(
          shove(around, goose),
          isLeaving ? goose.does : "stalks",
          step,
        ),
      }
    : act(around, goose)
  if (!did) return { ...state, goose: "gone" }
  const { goose: now, opens, bites } = did as Did
  const isOut = isInStreet(world, now.place) && !isInStreet(world, goose.place)
  const next: GameState = {
    ...state,
    goose: now,
    ...(opens !== undefined && { doors: { ...doors, [opens]: true } }),
    ...(isOut &&
      !isLeaving && {
        players: nearestSays(state.players, now.place, "shutTheDoor", step),
      }),
  }
  if (!bites) return next
  const victim = targetsIn(world, state).find(({ who }) => isSame(who, bites))!
  const gloats = begin({ ...now, last: bites }, "gloats", step, {
    way: backOff(around, now.place, victim.place),
  })
  const { after: _, ...pleased } = gloats
  void _
  const bitten = { ...next, goose: pleased, grudge: bites }
  return bites.kind === "player"
    ? bitePlayer(world, bitten, bites.id, now.place, config)
    : biteGuest(world, bitten, bites.id, now.place, config)
}
