import { heardFrom } from "@/src/outside/combat/sim/raid/hearing"
import { isUnaware } from "@/src/outside/combat/sim/raid/moods"
import { isSeen, lookOf } from "@/src/outside/combat/sim/raid/sight"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import {
  farBetween,
  TURN,
  wayOf,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import type { Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import { isArm } from "@/src/outside/town/sim/arming"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { bagBeside } from "@/src/outside/town/sim/bags"
import { outdoorsLeft } from "@/src/outside/town/sim/clock"
import { FOUND, isLookedForIn, LOOKED_FOR } from "@/src/outside/town/sim/gives"
import { gapFor, hasSuch, whatIn } from "@/src/outside/town/sim/packing"
import { TILE, type LootId, type Spot } from "@/src/outside/town/sim/place"
import { doesAtPump } from "@/src/outside/town/sim/pumping"
import { isEmptied, spotBeside } from "@/src/outside/town/sim/searching"
import { carBeside } from "@/src/outside/town/sim/siphoning"
import type { Freed, Night } from "@/src/outside/town/sim/state"
import { TOWN } from "@/src/outside/town/sim/theMap"
import type { WholeState } from "@/src/game/sim/state"
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { sharp } from "@/test/outside/town/sim/raidBots"
import { besidePoint, besideSpot, fromDoor, outdoorsFrom } from "./streetWays"

/*
 * Somebody who goes out into the town for what the inn lacks, and comes home with it. They see
 * and hear what a player does, a moment late. They know what a player learns of the town: where
 * food, water and the like always lie, which cars have fuel, and what they have seen before.
 */

/** What sets one apart from another out there. */
export type Style = Readonly<{
  /** They see and hear all so many steps late, */
  late: number
  /** don't pull the trigger so many times of a hundred that they could, */
  misses: number
  /** and aim so far off at most, to either side. */
  off: number
  /** How far they get in a step, all in all, by which they reckon, */
  pace: number
  /** and so many steps they leave themselves on the way home. */
  spares: number
}>
export const NEAT: Style = {
  ...{ late: 5, misses: 20, off: 60 },
  ...{ pace: 720, spares: 150 },
}
export const CLUMSY: Style = {
  ...{ late: 8, misses: 45, off: 150 },
  ...{ pace: 640, spares: 60 },
}

/** What a trip is for. */
export type Errand = Readonly<{
  /** What the inn lacks, that which matters most first. */
  wants: readonly LootId[]
  /** What it can use some other day: they take it if they come upon it. */
  uses?: readonly LootId[]
  /** Whoever is shut in out there is brought home, or who hasn't come back from a walk. */
  freesThem: boolean
  /** So many other things they look into besides. */
  looks?: number
}>
/** What something is worth to who goes out so, by the place that it takes up. */
export const worthOf = ({ wants, uses = [] }: Errand, what: LootId): number => {
  const i = wants.indexOf(what)
  if (i >= 0) return 1000 - i
  if (isArm(what)) return 900
  if (uses.includes(what)) return 800
  const { size, worth } = FOUND[what]
  return size === 0 ? 2000 : worth / size
}
const NOTHING: Errand = { wants: [], freesThem: false }

const { ways } = arenasOf(TOWN)
const { radius } = YARD.fighter
const DOOR = middleOf(TOWN.home.door)
/** So often of a hundred something has to lie somewhere for them to look for it there. */
const LIKELY = 10

/** What they are after now. */
type Aim = Readonly<{
  /** By which it is known again, once it is given up. */
  id: string
  at: Point
  /** Whether they do it from where they are, */
  isAt: (night: Night, own: Fighter) => boolean
  /** by pressing E, or by holding it. */
  does: "presses" | "holds"
}>

export class Goer {
  private errand = NOTHING
  private readonly past: Yard[] = []
  private trip: number | undefined
  private aim: Aim | null = null
  private tried = 0
  private looked = 0
  /** What they have given up on, on this trip. */
  private readonly given = new Set<string>()
  private isGoingHome = false

  constructor(
    readonly id: string,
    private readonly style: Style,
  ) {}

  /** What they go out for next. */
  sets(errand: Errand) {
    this.errand = errand
  }

  private begin(night: Night) {
    this.trip = night.began
    this.past.length = 0
    this.given.clear()
    ;[this.aim, this.tried, this.looked] = [null, 0, 0]
    this.isGoingHome = false
  }

  play(state: WholeState): FightingInput {
    const { step } = state
    const yard = state.yard!
    const night = state.town!.night!
    if (this.trip !== night.began) this.begin(night)
    this.past.push(yard)
    if (this.past.length > this.style.late) this.past.shift()
    const own = yard.fighters[this.id]
    if (!own || !isUp(own)) return NO_INPUT
    const [late] = this.past
    const look = lookOf(own.stands ?? null, step)
    const seen = Object.values(late.foes).filter((foe) =>
      isSeen(ways, own, look, foe),
    )
    const isSafe = !seen.some(
      (foe) => !isUnaware(foe) && farBetween(foe, own) < 9 * TILE,
    )
    const holding = { ...NO_INPUT, interactHeld: true }
    if (canHelp(yard, this.id, YARD)) return holding
    const heard = heardFrom(ways, late, step, own).map(({ at }) => at)
    // They look to where they hear somebody, whatever they are at.
    const [near] = heard.toSorted(
      (one, other) => farBetween(one, own) - farBetween(other, own),
    )
    const fight = { aim: near ? wayTo(own, near) : own.aim }
    if (isSafe && night.searches[this.id])
      return { ...this.searching(night, step), fight }
    const goal = this.goal(state, own)
    const isThere = this.aim?.isAt(night, own)
    if (isSafe && this.aim && isThere) {
      this.tried += 1
      // It isn't as it looked, or takes too long.
      if (this.tried > 500) this.giveUp()
      const isPress = this.aim?.does !== "holds" && step % 10 === 0
      return { ...holding, fight, interactPressed: isPress }
    }
    if (isSafe && !this.aim && this.waitsFor(night, yard, own)) return NO_INPUT
    const input = sharp({
      ...{ arena: ways, yard: late, own, id: this.id, step, seen, heard, goal },
    })
    return this.asTheyCan(input, yard, own, goal, isSafe, step)
  }

  /** The same with the last of the way, round corners, and by a hand that isn't so sure. */
  private asTheyCan(
    input: FightingInput,
    { seed }: Yard,
    own: Fighter,
    goal: Point,
    isSafe: boolean,
    step: number,
  ): FightingInput {
    const { off, misses } = this.style
    const { fight } = input
    if (!fight) return input
    const isNear = farBetween(own, goal) < 2 * TILE
    const way = isNear && isSafe ? wayRound(ways, own, goal, radius) : fight.way
    const isCaught =
      way !== undefined && own.stands !== undefined && step - own.stands > 6
    const turns = isCaught
      ? (TURN / 4) * (chance(seed, `${this.id} round`, step >> 4, 2) ? 1 : -1)
      : 0
    const { fires, way: _, ...rest } = fight
    void _
    const pulls =
      fires && chance(seed, `${this.id} pulls`, step >> 2, 100) >= misses
    const by =
      isSafe || !fires
        ? 0
        : chance(seed, `${this.id} by`, step >> 2, 2 * off + 1) - off
    return {
      ...input,
      fight: {
        ...{ ...rest, aim: wayOf(fight.aim + by) },
        ...(way !== undefined && { way: wayOf(way + turns) }),
        ...(pulls && { fires }),
      },
    }
  }

  private giveUp() {
    if (this.aim) this.given.add(this.aim.id)
    ;[this.aim, this.tried] = [null, 0]
  }

  /** In the door, and for who comes along with them. */
  private waitsFor(night: Night, yard: Yard, own: Fighter): boolean {
    if (farBetween(own, DOOR) < 0.5 * TILE) return true
    const isWith = (freed: Freed | undefined) =>
      freed !== undefined &&
      (freed.does === "follows" || freed.does === "ducks") &&
      Object.values(yard.fighters).every(
        (each) => farBetween(freed, own) <= farBetween(freed, each),
      ) &&
      farBetween(freed, own) > 4 * TILE
    const hasTime = this.sparesOn(night, own) > 100
    return hasTime && [night.captive, night.stray].some(isWith)
  }

  /** How many steps outdoors are left over if they go home now. */
  private sparesOn(night: Night, own: Point): number {
    const back = fromDoor(own) / this.style.pace
    return outdoorsLeft(night, this.id) - back - this.style.spares
  }

  private goal(state: WholeState, own: Fighter): Point {
    const night = state.town!.night!
    if (state.step % 10 === 0 && this.sparesOn(night, own) < 0)
      this.isGoingHome = true
    const follows = [night.captive, night.stray].some(
      (each) => each?.does === "follows" || each?.does === "ducks",
    )
    if (this.isGoingHome || follows) this.aim = null
    else if (!this.aim || !this.isStill(night)) {
      ;[this.aim, this.tried] = [this.next(state, own), 0]
      if (!this.aim) this.isGoingHome = true
    }
    return this.aim?.at ?? DOOR
  }

  /** Whether what they are after is still there. */
  private isStill(night: Night): boolean {
    const { id } = this.aim!
    const [kind, name] = [id.slice(0, id.indexOf(":")), id.slice(4)]
    if (kind === "car") return night.cars?.[name] !== undefined
    if (kind === "pum") return !night.pump?.taken
    if (kind === "bag") return night.bags.length > 0
    if (kind === "who")
      return [night.captive, night.stray].some((each) => each?.does === "waits")
    return !isEmptied(night, name) && !this.given.has(id)
  }

  /** All they could go for next, the best first, of which they take the first they have time for. */
  private next(state: WholeState, own: Fighter): Aim | null {
    const night = state.town!.night!
    const far = outdoorsFrom(own)
    const left = outdoorsLeft(night, this.id) - this.style.spares
    const canDo = ({ at, id }: Aim) =>
      !this.given.has(id) &&
      (far(at) + fromDoor(at)) / this.style.pace +
        (id.startsWith("car") ? 200 : id.startsWith("pum") ? 330 : 0) <
        left
    for (const some of this.wishes(state)) {
      const [first] = some.filter(canDo).toSorted(
        // The nearest, by what is outdoors and by all of it
        (one, other) =>
          far(one.at) +
          farBetween(own, one.at) -
          far(other.at) -
          farBetween(own, other.at),
      )
      if (first) return first
    }
    return null
  }

  private *wishes({ town }: WholeState): Generator<readonly Aim[]> {
    const night = town!.night!
    const pack = night.packs[this.id]
    const { wants, freesThem, looks = 3 } = this.errand
    const hasRoom = (what: LootId) =>
      gapFor(pack, night.places, what) !== null ||
      whatIn(pack).some(
        (each) => worthOf(this.errand, each) < worthOf(this.errand, what),
      )
    if (hasRoom("tins"))
      yield night.bags.map((bag, i): Aim => ({
        ...{ id: `bag:${i}`, at: bag, does: "presses" },
        isAt: (now, own) => bagBeside(now, own) !== null,
      }))
    const has = whatIn(pack)
    const brought = [...has]
    const stillWants = wants.filter((what) => {
      const at = brought.indexOf(what)
      if (at >= 0) brought.splice(at, 1)
      return at < 0
    })
    // Who comes along is slow, so all else is fetched on another trip.
    if (freesThem)
      yield [night.captive, night.stray].flatMap((who): Aim[] =>
        who?.does === "waits"
          ? [
              {
                ...{ id: "who:", at: who, does: "holds" },
                isAt: (_, own) => farBetween(own, who) < 1.2 * TILE,
              },
            ]
          : [],
      )
    for (const what of new Set(stillWants)) {
      if (!hasRoom(what)) continue
      if (what === "littleFuel") yield this.cars(night)
      else if (what === "fuel") yield this.pumps(night)
      else yield this.placesOf(town!, night, what)
    }
    if (this.looked >= looks || !hasRoom("tins")) return
    yield TOWN.spots
      .filter(({ id }) => night.uncovered[id] === undefined)
      .map((spot) => this.spotAim(spot))
  }

  private spotAim(spot: Spot): Aim {
    return {
      ...{ id: `at::${spot.id}`, at: besideSpot(spot), does: "presses" },
      isAt: (now, own) => spotBeside(TOWN, now, own)?.id === spot.id,
    }
  }

  private cars({ cars = {} }: Night): readonly Aim[] {
    return TOWN.cars!.filter(({ id }) => cars[id] !== undefined).map(
      ({ id, cap }): Aim => ({
        ...{ id: `car:${id}`, at: besidePoint(cap), does: "holds" },
        isAt: (now, own) => carBeside(TOWN, now, own)?.id === id,
      }),
    )
  }

  private pumps({ pump }: Night): readonly Aim[] {
    return TOWN.pumps!.filter(({ id }) => !pump || pump.at === id).map(
      ({ id, noise }): Aim => ({
        ...{ id: `pum:${id}`, at: noise, does: "presses" },
        isAt: (now, own) => doesAtPump(TOWN, now, this.id, own) !== null,
      }),
    )
  }

  /** Where it is likely to be: as they know, as they were told, or as one would think. */
  private placesOf(
    { tips = [] }: NonNullable<WholeState["town"]>,
    night: Night,
    what: LootId,
  ): readonly Aim[] {
    const known = TOWN.spots.filter((spot) => {
      const { id, always, whenNeeded } = spot
      const been = night.uncovered[id]
      // They have seen what is there.
      if (been)
        return night.lies[id]?.slice(0, been.shown).includes(what) === true
      return (
        always === what ||
        (whenNeeded === what && night.lies[id]?.includes(what)) ||
        tips.some((tip) => tip.spot === id && tip.what === what)
      )
    })
    const others = TOWN.spots.filter((spot) => {
      if (night.uncovered[spot.id]) return false
      if (LOOKED_FOR[what])
        return (
          isLookedForIn(TOWN, spot, what) && LOOKED_FOR[what].often >= LIKELY
        )
      return FOUND[what].lies[spot.worth] > 1
    })
    const [first, ...rest] = known.length > 0 ? [known, others] : [others]
    const isFor = (spot: Spot) => !this.given.has(`at::${spot.id}`)
    const all = first.some(isFor) ? first : rest.flat()
    return all.map((spot) => this.spotAim(spot))
  }

  /** They take the best of what they have uncovered, in place of what is worth less. */
  private searching(night: Night, step: number): FightingInput {
    const { spot } = night.searches[this.id]
    const lies = night.lies[spot] ?? []
    const { shown } = night.uncovered[spot]
    const pack = night.packs[this.id]
    const says = (choice: string) => ({ ...NO_INPUT, choice })
    const leave = () => {
      if (!this.given.has(`at::${spot}`)) this.looked += 1
      this.given.add(`at::${spot}`)
      ;[this.aim, this.tried] = [null, 0]
      return says("leave")
    }
    if (shown < lies.length) return NO_INPUT
    // One thing after another, as fast as one can press
    if (step % 4 !== 0) return NO_INPUT
    const [best] = lies
      .flatMap((what, at) =>
        what && !hasSuch(pack, what) ? [{ what, at }] : [],
      )
      .toSorted(
        (one, other) =>
          worthOf(this.errand, other.what) - worthOf(this.errand, one.what),
      )
    if (!best) return leave()
    if (gapFor(pack, night.places, best.what)) return says(`take ${best.at}`)
    const [worst] = pack
      .map(({ what }, at) => ({ what, at }))
      .toSorted(
        (one, other) =>
          worthOf(this.errand, one.what) - worthOf(this.errand, other.what),
      )
    return worst &&
      worthOf(this.errand, worst.what) < worthOf(this.errand, best.what)
      ? says(`drop ${worst.at}`)
      : leave()
  }
}
