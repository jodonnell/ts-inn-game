import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { heardFrom } from "@/src/outside/combat/sim/raid/hearing"
import {
  inHand,
  isFoundId,
  kitOf,
  NO_ROUNDS,
  outfitted,
  roundsOf,
  TAKES,
  type Rounds,
} from "@/src/outside/combat/sim/raid/kit"
import { isHunter, isUnaware } from "@/src/outside/combat/sim/raid/moods"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { isSeen, lookOf } from "@/src/outside/combat/sim/raid/sight"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import type { Point } from "@/src/shared/sim/places"
import { clockOf } from "@/src/outside/town/sim/clock"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import type { WareId } from "@/src/outside/town/sim/gives"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId, Spot, TownMap } from "@/src/outside/town/sim/place"
import { isEmptied, spotBeside } from "@/src/outside/town/sim/searching"
import {
  beginStreet,
  stepStreet,
  type Street,
} from "@/src/outside/town/sim/stepStreet"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Arena, MapId } from "@/src/outside/combat/sim/yard/arena"
import { arenaOf } from "@/src/outside/town/sim/arenaOf"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import {
  along,
  farBetween,
  meets,
  turned,
  wayOf,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import type { Fighter, Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { doing, TILE } from "../../combat/sim/yard/play"

/*
 * Bots that go out into the town, get what they are there for, search what is near it, and
 * go home. They know no more than what a player sees and hears, a fifth of a second late, and
 * don't aim quite right either.
 */

const LATE = 4
const OFF = 60

/** What a bot goes by: whom it sees, whom it hears, and where it is headed. */
type Known = Readonly<{
  arena: Arena
  yard: Yard
  own: Fighter
  id: string
  step: number
  seen: readonly Foe[]
  heard: readonly Point[]
  goal: Point
}>
/** Which way it goes, or none once it is there. */
const wayOn = ({ arena, own, goal }: Known) =>
  farBetween(own, goal) < TILE / 2
    ? null
    : wayRound(arena, own, goal, RAID_YARD.fighter.radius)

export type Bot = (known: Known) => FightingInput

const ways = Array.from({ length: 16 }, (_, i) => (i * TURN) / 16)
const nearestOf = <T extends Point>(from: Point, all: readonly T[]) =>
  all.reduce<T | null>(
    (best, each) =>
      !best || farBetween(from, each) < farBetween(from, best) ? each : best,
    null,
  )

const isClear = ({ arena, own }: Known, to: Point) =>
  meets(own, to, arena.stops ?? arena.things) === null

/** Away from who is near and from what flies, but not into a wall. */
const awayFrom = ({ arena, own, seen, yard }: Known): number => {
  let [best, least] = [0, Infinity]
  for (const way of ways) {
    const at = {
      x: own.x + Math.cos((way / TURN) * 2 * Math.PI) * 2.2 * TILE,
      y: own.y + Math.sin((way / TURN) * 2 * Math.PI) * 2.2 * TILE,
    }
    let bad = meets(own, at, arena.things, RAID_YARD.fighter.radius) ? 30 : 0
    for (const foe of seen) {
      const far = farBetween(at, foe) / TILE
      bad += 8 / (0.3 + far * far)
      if (
        (foe.does === "warns" || foe.does === "runs") &&
        Math.abs(turned(foe.way, wayTo(foe, at))) < TURN / 14
      )
        bad += isHunter(foe.kind) ? 20 : 9
    }
    for (const spit of Object.values(yard.spits))
      if (Math.abs(turned(spit.way, wayTo(spit, at))) < TURN / 18) bad += 5
    for (const puddle of Object.values(yard.puddles))
      if (farBetween(at, puddle) < 1.1 * TILE) bad += 12
    if (bad < least) [best, least] = [way, bad]
  }
  return best
}

const isInDanger = ({ own, seen, yard }: Known) =>
  seen.some(
    (foe) =>
      (foe.does === "runs" && farBetween(foe, own) < 2.7 * TILE) ||
      (foe.kind === "clay" &&
        (foe.does === "warns" || foe.does === "runs") &&
        farBetween(foe, own) < 5 * TILE) ||
      (!isUnaware(foe) &&
        !isHunter(foe.kind) &&
        farBetween(foe, own) < 1.2 * TILE),
  ) ||
  Object.values(yard.spits).some(
    (spit) =>
      farBetween(spit, own) < (spit.is ? 8 : 1.9) * TILE &&
      Math.abs(turned(spit.way, wayTo(spit, own))) < TURN / 9,
  )

const aimAt = ({ own, id, yard, step }: Known, foe: Point, most = OFF) => {
  const off = chance(yard.seed, `${id} off`, step >> 2, 2 * most + 1) - most
  return wayOf(wayTo(own, foe) + off)
}

/** One pull of the trigger for each shot or stab, as soon as they are ready for it. */
const pull = ({ own, step }: Known) =>
  step + 1 >= own.ready && own.pulls === undefined && own.loads === undefined
    ? ({ fires: true } as const)
    : {}

/** What is in the gun in its hands, and what it has left for that in its pockets. */
const gunIn = (own: Fighter) => {
  const [held, kit] = [inHand(own), kitOf(own)]
  const arm = kit.arms.find(({ kind }) => kind === held)
  return arm
    ? { loaded: arm.loaded, spare: kit[TAKES[arm.kind]] }
    : { loaded: own.rounds, spare: kit.cartridges }
}
/** Whether it has any for what it found, which it uses before the pistol. */
const isFoundLoaded = (own: Fighter) => {
  const kit = kitOf(own)
  return kit.arms.some(({ kind, loaded }) => loaded + kit[TAKES[kind]] > 0)
}

/** It has no round left, neither in a gun nor in its pockets. */
const isOutOfRounds = ({ own }: Known) =>
  roundsOf(own).cartridges === 0 && !isFoundLoaded(own)
/** It loads while there is time, if there is anything to load. */
const canLoad = ({ own }: Known, below: number) => {
  const { loaded, spare } = gunIn(own)
  return own.loads === undefined && loaded < below && spare > 0
}

/** With no rounds left it goes for whoever is there, and stabs once they are near enough. */
const stabbing = (known: Known, foe: Foe): FightingInput => {
  const { own } = known
  const { reach } = RAID.arms.knife
  const far = farBetween(own, foe) - RAID_YARD.foes[foe.kind].radius
  const isNear = far < reach + TILE / 4
  return doing({
    aim: aimAt(known, foe),
    ...(inHand(own) !== "knife" && { draws: 2 }),
    ...(isNear ? pull(known) : { way: wayTo(own, foe) }),
    ...(foe.does === "runs" && isInDanger(known) && { rolls: true }),
  })
}

/** Walks slowly, looks about, lets those lie who sleep and shoots at whoever comes. */
export const careful: Bot = (known) => {
  const { own, seen, heard, step } = known
  const awake = seen.filter((foe) => !isUnaware(foe) && isClear(known, foe))
  const foe = nearestOf(own, awake)
  const isWading = Object.values(known.yard.puddles).some(
    (puddle) => farBetween(own, puddle) < 1.1 * TILE,
  )
  if (foe && isOutOfRounds(known)) return stabbing(known, foe)
  // It walks round who hides behind their luggage, and shoots once it is behind them.
  if (foe?.kind === "hider") {
    const isOpen =
      Math.abs(turned(foe.way, wayTo(foe, own))) > RAID_YARD.foes.hider.covers
    const isNear = farBetween(own, foe) < 2.6 * TILE
    const by = isNear ? TURN / 4 : TURN / 9
    return doing({
      ...{ aim: aimAt(known, foe), way: wayOf(wayTo(own, foe) + by) },
      ...(isOpen && pull(known)),
      ...(foe.does === "runs" && isInDanger(known) && { rolls: true }),
      ...(!isOpen && canLoad(known, 5) && { reloads: true }),
    })
  }
  if (foe)
    return doing({
      aim: aimAt(known, foe),
      ...pull(known),
      ...((isWading || farBetween(own, foe) < 6 * TILE) && {
        way: awayFrom(known),
      }),
      ...(isInDanger(known) && { rolls: true }),
    })
  if (isWading) return doing({ aim: own.aim, way: awayFrom(known) })
  const on = wayOn(known)
  const way = on ?? own.aim
  // Who is right in the way gets the first shot, from as near as is good.
  const asleep = nearestOf(
    own,
    seen.filter((each) => isClear(known, each)),
  )
  if (
    asleep &&
    !isOutOfRounds(known) &&
    farBetween(own, asleep) < 6 * TILE &&
    Math.abs(turned(way, wayTo(own, asleep))) < TURN / 5
  )
    return doing({ aim: aimAt(known, asleep), ...pull(known) })
  if (own.binds !== undefined) return doing({ aim: own.aim })
  if (canLoad(known, 6)) return doing({ aim: way, reloads: true })
  if (own.hearts < RAID_YARD.fighter.hearts - 1 && kitOf(own).bandages > 0)
    return doing({ aim: way, binds: true })
  // It turns to what it hears now and then, and stops to look ahead.
  const near = nearestOf(own, heard)
  const beat = step % 90
  if (near && beat < 26) return doing({ aim: wayTo(own, near) })
  if (beat < 14) return doing({ aim: way })
  const looks = Math.round(Math.sin(step / 9) * (TURN / 11))
  return doing({ aim: wayOf(way + looks), ...(on !== null && { way }) })
}

/** Walks past whoever hasn't noticed it, and fights only who has. */
export const quiet: Bot = (known) => {
  const { own, seen, step } = known
  if (seen.some((foe) => !isUnaware(foe) && isClear(known, foe)))
    return careful(known)
  const on = wayOn(known)
  const way = on ?? own.aim
  const looks = Math.round(Math.sin(step / 9) * (TURN / 11))
  return doing({ aim: wayOf(way + looks), ...(on !== null && { way }) })
}

/** Runs through, and shoots at everything that it sees. */
export const hasty: Bot = (known) => {
  const { own, seen } = known
  const on = wayOn(known)
  const way = on ?? own.aim
  const goes = on !== null && { way }
  const foe = nearestOf(
    own,
    seen.filter((each) => isClear(known, each)),
  )
  if (foe && isOutOfRounds(known)) return stabbing(known, foe)
  return doing(
    foe
      ? { aim: aimAt(known, foe), ...pull(known), ...goes }
      : { aim: way, ...goes },
    { runs: true },
  )
}

/** Where somebody is by the time that a bullet gets there, who goes on as they go now. */
const aheadOf = ({ own }: Known, foe: Foe): Point => {
  if (foe.does === "rests" || (foe.does === "warns" && foe.kind === "glazed"))
    return foe
  const flies = farBetween(own, foe) / RAID_YARD.bullet.speed
  const speed =
    foe.does === "runs"
      ? RAID.hunters.clay.run.speed
      : isHunter(foe.kind)
        ? RAID.hunters.chases[foe.kind]
        : 0
  const by = along(foe.way, speed * (LATE + flies))
  return { x: foe.x + by.x, y: foe.y + by.y }
}

/** Runs, turns to what it hears, shoots only at who is after it and rolls out of the way: somebody who is good at it. */
export const sharp: Bot = (known) => {
  const { own, seen, heard } = known
  const on = wayOn(known)
  const way = on ?? own.aim
  const foe = nearestOf(
    own,
    seen.filter((each) => !isUnaware(each) && isClear(known, each)),
  )
  if (!foe) {
    if (canLoad(known, 3)) return doing({ aim: way, way, reloads: true })
    const near = nearestOf(own, heard)
    const isNear = near && farBetween(own, near) < 7 * TILE
    return doing(
      { aim: isNear ? wayTo(own, near) : way, ...(on !== null && { way }) },
      { runs: true },
    )
  }
  if (isInDanger(known))
    return doing({
      ...{ aim: aimAt(known, foe, OFF / 4), way: awayFrom(known) },
      rolls: true,
      ...pull(known),
    })
  // The knife is for who is beside it, and it goes after nobody with that.
  if (isOutOfRounds(known))
    return foe.does === "rests" || farBetween(own, foe) < 2 * TILE
      ? stabbing(known, foe)
      : doing({ aim: way, ...(on !== null && { way }) }, { runs: true })
  const isNear = farBetween(own, foe) < 5.5 * TILE
  return doing(
    {
      aim: aimAt(known, aheadOf(known, foe), OFF / 4),
      ...(isNear && pull(known)),
      ...(farBetween(own, foe) < 4 * TILE
        ? { way: awayFrom(known) }
        : on !== null && { way }),
    },
    isNear ? {} : { runs: true },
  )
}

export type Outcome = Readonly<{
  won: boolean
  seconds: number
  /** Hearts that it had when it was over */
  hearts: number
  lost: number
  /** How many it has seen or heard */
  met: number
  /** How many of those came from whom one had neither seen nor heard before. */
  unforeseen: number
  /** How often it has shot. */
  fired: number
  /** How many seconds it had seen or heard anybody for when it was hurt first, if it was. */
  hurtAfter: number | null
  /** How many it has shot or stabbed, how many rounds that took, and how many it has found. */
  kills: number
  shots: number
  found: number
  /** For how many seconds its time outdoors ran. */
  outdoors: number
  /** How many seconds it was out there when it was hurt first, or until it was over. */
  unhurt: number
}>

/** What is known before something hits: seen or heard within a few seconds, and not just then. */
const [SOONEST, OLDEST] = [8, 120]

/** Where one stands to search something. */
const beside = ({ things }: Arena, { x, y, width, height }: Spot): Point => {
  const by = RAID_YARD.fighter.radius + 100
  const [midX, midY] = [Math.round(x + width / 2), Math.round(y + height / 2)]
  const places = [
    { x: midX, y: y + height + by },
    { x: x + width + by, y: midY },
    { x: x - by, y: midY },
    { x: midX, y: y - by },
  ]
  const { radius } = RAID_YARD.fighter
  return (
    places.find(
      (at) => meets(at, { ...at, x: at.x + 1 }, things, radius) === null,
    ) ?? places[0]
  )
}

/** Something that lies in the same place always, or once it is needed, and so many other places near to it. */
const placesFor = (
  { spots }: TownMap,
  what: LootId,
  many: number,
): readonly Spot[] => {
  const first = spots.find(
    ({ always, whenNeeded }) => always === what || whenNeeded === what,
  )!
  const others = spots
    .filter((spot) => spot !== first)
    .toSorted((one, other) => farBetween(first, one) - farBetween(first, other))
  return [first, ...others.slice(0, many)]
}

/**
 * The street with all in it having the hearts and the pistol of the yard, rounds without end
 * and all the time in the world: for what takes longer to find out than a player lives.
 */
export const spared = ({ yard, night }: Street): Street => {
  const { hearts } = YARD.fighter
  const { rounds } = YARD.pistol
  const each = Object.entries(yard.fighters).map(([id, own]) => {
    const { arms, bandages } = kitOf(own)
    const packed = { arms: arms.map(({ kind }) => kind), bandages }
    const gear = { ...own.gear!, rounds, hearts }
    const plenty = { ...NO_ROUNDS, cartridges: 300 }
    return [id, outfitted({ ...own, gear, rounds, hearts }, packed, plenty)]
  })
  const spent = Object.fromEntries(each.map(([id]) => [id, -1_000_000]))
  return {
    yard: { ...yard, fighters: Object.fromEntries(each) },
    night: { ...night, spent },
  }
}

/** It takes what it found in hand while there are rounds for that, and else the pistol. */
const drawing = (own: Fighter, input: FightingInput): FightingInput => {
  const isFound = isFoundId(inHand(own))
  const [isBest, draws] = isFoundLoaded(own)
    ? ([isFound, 3] as const)
    : ([!isFound, 1] as const)
  return isBest ? input : { ...input, fight: { ...input.fight!, draws } }
}

export const goOut = (
  bot: Bot,
  seed: number,
  {
    most = 20 * 360,
    what = "trophy" as LootId,
    searches = 3,
    via = [] as readonly Point[],
    map = undefined as MapId | undefined,
    /** Whether it has far more of all than a player: see spared. */
    isSpared = true,
    /**
     * What it has in its backpack on the way home, in the place of what it found: so the way
     * there is the same with any of it.
     */
    load = undefined as readonly LootId[] | undefined,
    /** What the inn has had made, and what the bot has from the start: a gun, and rounds for it. */
    owns = [] as readonly WareId[],
    brings = [] as readonly LootId[],
    rounds = NO_ROUNDS as Rounds,
  } = {},
): Outcome => {
  const id = "bot"
  const town = mapOf(map)
  const arena = arenaOf("street", 0, map)
  let street = beginStreet(town, {
    ...{ seed, step: 0, places: 12 },
    owns,
    players: [
      { id, meals: [], pack: packOf(brings), kept: { arms: [], rounds } },
    ],
  })
  if (isSpared) street = spared(street)
  const past: Yard[] = []
  /** The first and the last time that each was seen or heard, without a long break. */
  const notes = new Map<string, readonly [number, number]>()
  let [lost, unforeseen, step] = [0, 0, 0]
  const home = town.home.starts[0]
  const [pump] = what === "fuel" ? town.pumps! : []
  const left = pump ? [] : [...placesFor(town, what, searches)]
  /** Where it goes first, and by which it comes back. */
  const there = [...via]
  const back = via.toReversed()
  let [firstMet, hurtAfter] = [Infinity, null as number | null]
  let triedFor = 0
  let [kills, shots, found, outdoors] = [0, 0, 0, 0]
  let hurtAt: number | null = null
  let isLoaded = load === undefined
  for (; step < most; step += 1) {
    const { yard, night } = street
    if (yard.phase.kind !== "fight") break
    past.push(yard)
    if (past.length > LATE) past.shift()
    const [late] = past
    const own = yard.fighters[id]
    const look = lookOf(own.stands ?? null, step)
    const seen = Object.entries(late.foes).filter(([, foe]) =>
      isSeen(arena, own, look, foe),
    )
    const heard = heardFrom(arena, late, step, own)
    for (const who of [
      ...seen.map(([who]) => who),
      ...heard.map((h) => h.id),
    ]) {
      const [first, last] = notes.get(who) ?? [step, step]
      notes.set(who, [step - last > OLDEST ? step : first, step])
    }
    if (notes.size > 0) firstMet = Math.min(firstMet, step)
    const passes = (all: Point[]) => {
      while (all[0] && farBetween(own, all[0]) < TILE) all.shift()
      return all[0]
    }
    const pumps = pump !== undefined && !night.pump?.taken
    const spot: Spot | undefined = left[0]
    const isDone = !spot && !pumps
    if (isDone && !isLoaded) {
      isLoaded = true
      const packs = { [id]: packOf(load!, night.places) }
      street = { yard, night: { ...night, packs } }
      continue
    }
    if (isDone && farBetween(own, home) < 2 * TILE) break
    // What somebody dropped near by it fetches first, if nobody is there.
    const drop = Object.values(night.drops ?? {}).find(
      (each) =>
        farBetween(own, each) < 6 * TILE &&
        meets(own, each, arena.things, RAID_YARD.fighter.radius) === null,
    )
    const goal =
      (seen.length === 0 ? drop : undefined) ??
      passes(isDone ? back : there) ??
      (spot ? beside(arena, spot) : pumps ? pump.noise : home)
    const isThere = spot !== undefined && farBetween(own, goal) < NIGHT.reach
    if (isThere) triedFor += 1
    if (spot && (isEmptied(night, spot.id) || triedFor > 160)) {
      left.shift()
      triedFor = 0
      continue
    }
    const known: Known = {
      arena,
      ...{ yard: late, own, id, step, seen: seen.map(([, foe]) => foe) },
      ...{ heard: heard.map(({ at }) => at), goal },
    }
    const isPumping = pumps && farBetween(own, pump.noise) < TILE / 2
    const isSafe =
      (isThere || isPumping) && !seen.some(([, foe]) => !isUnaware(foe))
    const input = !isUp(own)
      ? doing()
      : isSafe
        ? {
            ...doing({ aim: own.aim }),
            interactHeld: isPumping,
            interactPressed: isPumping
              ? step % 10 === 0
              : !night.searches[id] && spotBeside(town, night, own) !== null,
            choice: step % 10 === 0 ? "all" : null,
          }
        : drawing(own, bot(known))
    const next = stepStreet(town, street, step, { [id]: input })
    if (clockOf(town, street, id)!.runs) outdoors += 1 / 20
    const then = next.yard.fighters[id]
    const [had, has] = [own, then].map((each) => roundsOf(each).cartridges)
    // A stab counts among what was fired, but takes no round.
    const shot = inHand(own) === "pistol" ? then.fired - own.fired : 0
    found += Math.max(0, has - had + shot)
    shots += shot
    kills += next.yard.burst - yard.burst
    const less = own.hearts - next.yard.fighters[id].hearts
    if (less > 0) {
      lost += less
      hurtAt ??= step / 20
      hurtAfter ??= Math.max(0, step - firstMet) / 20
      const [by] = Object.keys(yard.foes).sort(
        (one, other) =>
          farBetween(yard.foes[one], own) - farBetween(yard.foes[other], own),
      )
      const note = notes.get(by)
      if (!note || step - note[0] < SOONEST || step - note[1] > OLDEST)
        unforeseen += less
    }
    street = next
  }
  const { hearts, fired } = street.yard.fighters[id]
  return {
    ...{ seconds: step / 20, hearts, lost, unforeseen, met: notes.size },
    ...{ kills, shots, found, outdoors },
    ...{ fired, hurtAfter, unhurt: hurtAt ?? step / 20 },
    won:
      hearts > 0 && left.length === 0 && (!pump || !!street.night.pump?.taken),
  }
}
