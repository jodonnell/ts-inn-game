import { CONFIG } from "@/src/sim/config"
import { isBoardedUp } from "@/src/sim/doors"
import { suiteOf } from "@/src/sim/housework"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { interactionsOf, type TapTarget } from "@/src/sim/interaction"
import type { Job } from "@/src/sim/jobs"
import { isNear } from "@/src/sim/reach"
import { speedInShoes } from "@/src/sim/shop"
import type { GameState, Player } from "@/src/sim/state"
import { roomAt, type Rect, type World } from "@/src/sim/world"
import type { Level } from "./levels"
import { walkwaysOf, type Spot, type Walkways } from "./walkways"

/*
 * The legs and the hands of a player who plays by rules: they walk to something and use
 * it, only with the inputs that a person has, and by what E would do there. What to do is
 * up to player.ts.
 */

/** Something to walk up to and use, by a tap or by holding E. */
export type Aim = Readonly<{
  name: string
  /** Where it is now, and from which room it is used. It is null once there is nothing to do. */
  find: (state: GameState) => Readonly<{ room: string; at: Rect }> | null
  tap?: (tap: TapTarget) => boolean
  hold?: (job: Job) => boolean
  /** From how far it can be used, if not from as near as most things. */
  reach?: number
}>

/** What came of it: something else called them, or there was no way to do it. */
export type Used = "done" | "over" | "called" | "stuck"

export type Doing<T = void> = Generator<PlayerInput, T, void>

/** Where somebody sees how the game goes on. */
export type Seen = Readonly<{ state: GameState }>

/** How long E is down for a tap: a tenth of a second. */
const TAP_STEPS = 2
/** After how many steps on the way they look again: half a second. */
const LOOKS_EVERY = 10
/** After how many steps they give up: half a minute, as the longest way takes less. */
const MOST_STEPS = 30 * CONFIG.stepsPerSecond
/** They run only if it is further than this, in spots: four tiles. */
const WORTH_RUNNING = 16
/** How tired they get before they walk again, and until when they do. */
const TIRED = { most: CONFIG.running.steps - 10, rested: 40 }

export class Worker {
  private readonly ways: Walkways
  private isResting = false
  /** The spots from which E didn't do what it should, though it seemed to: for this aim. */
  private missed = new Set<Spot>()

  constructor(
    private readonly seen: Seen,
    readonly id: string,
    private readonly world: World,
    private readonly level: Level,
    /** From 0 to 1, for what they forget. */
    private readonly chance: () => number,
  ) {
    this.ways = walkwaysOf(world, CONFIG)
  }

  get state(): GameState {
    return this.seen.state
  }

  get self(): Player {
    return this.state.players.find(({ id }) => id === this.id)!
  }

  get room(): string {
    return roomAt(this.world, this.self.place)
  }

  *pause(steps: number): Doing {
    for (let i = 0; i < steps; i += 1) yield NO_INPUT
  }

  /** Presses E and lets go, or picks an answer with it. */
  *press(choice: string | null = null): Doing {
    const held = { ...NO_INPUT, interactHeld: true }
    yield { ...held, interactPressed: true, choice }
    for (let i = 1; i < TAP_STEPS; i += 1) yield held
    yield NO_INPUT
  }

  /** Whether E does here what this is for. */
  private isAt(aim: Aim, player: Player = this.self): boolean {
    const { state } = this
    // Whoever is still in a doorway keeps nobody from shutting it who has gone on.
    const then = player === this.self ? state : this.with(player)
    const { tap, hold } = interactionsOf(this.world, then, player, CONFIG)
    if (aim.hold) return hold !== null && aim.hold(hold)
    return tap !== null && aim.tap?.(tap) === true
  }

  /** The game as it would be with them there. */
  private with(player: Player): GameState {
    const players = this.state.players.map((each) =>
      each.id === this.id ? player : each,
    )
    return { ...this.state, players }
  }

  /** Walks to something and uses it, unless something calls them on the way. */
  *use(
    aim: Aim,
    isCalled: (state: GameState) => boolean = () => false,
    inHaste = false,
  ): Doing<Used> {
    const started = this.state.step
    this.missed = new Set()
    while (this.state.step - started < MOST_STEPS) {
      if (!aim.find(this.state)) return "over"
      if (isCalled(this.state)) return "called"
      if (this.isAt(aim)) {
        yield* this.pause(this.level.reacts)
        if (!this.isAt(aim)) continue
        if (!aim.hold) {
          yield* this.press()
          return "done"
        }
        return yield* this.work(aim, isCalled)
      }
      if (!(yield* this.approach(aim, isCalled, inHaste))) return "stuck"
    }
    return "stuck"
  }

  /** Holds E for as long as there is anything to do about it. */
  private *work(
    aim: Aim,
    isCalled: (state: GameState) => boolean,
  ): Doing<Used> {
    const held = { ...NO_INPUT, interactHeld: true }
    yield { ...held, interactPressed: true }
    while (aim.find(this.state) && this.isAt(aim)) {
      if (isCalled(this.state)) {
        yield NO_INPUT
        return "called"
      }
      yield held
    }
    yield NO_INPUT
    return aim.find(this.state) ? "called" : "done"
  }

  /** Goes on towards something for a moment, or opens the door that is in the way. */
  private *approach(
    aim: Aim,
    isCalled: (state: GameState) => boolean,
    inHaste: boolean,
  ): Doing<boolean> {
    const way = this.wayTo(aim)
    if (!way) return false
    const { doors } = this.ways
    const { doors: isOpen } = this.state
    const shut = way.findIndex(
      (spot) => doors[spot] !== undefined && !isOpen[doors[spot]],
    )
    if (shut >= 0) return yield* this.open(doors[way[shut]]!, isCalled, inHaste)
    const before = this.state.step
    yield* this.follow(way, isCalled, inHaste)
    if (this.state.step === before) {
      // They are as near to it as they get, and it isn't near enough.
      this.missed.add(way.at(-1) ?? this.ways.spotAt(this.self.place))
      yield NO_INPUT
    }
    return true
  }

  /** The way to the nearest spot where E does what this is for. */
  private wayTo(aim: Aim): readonly Spot[] | null {
    const target = aim.find(this.state)
    if (!target) return null
    const { self, world, state } = this
    const { room, at } = target
    const { places, spotAt, from } = this.ways
    const { end, wayTo } = from(
      spotAt(self.place),
      (door) => isBoardedUp(world, state, door),
      (spot) =>
        !this.missed.has(spot) &&
        isNear(places[spot], at, aim.reach ?? CONFIG.reach) &&
        roomAt(world, places[spot]) === room &&
        this.isAt(aim, { ...self, place: places[spot] }),
    )
    return end === undefined ? null : wayTo(end)
  }

  /** A door as something to use from this side of it. */
  private doorAim(id: string, opens: boolean, room: string): Aim {
    const door = this.world.rooms[room].doors.find((each) => each.id === id)
    return {
      name: `${opens ? "open" : "shut"} ${id}`,
      find: ({ doors }) =>
        door && doors[id] !== opens ? { room, at: door } : null,
      tap: (tap) =>
        tap.kind === "door" && tap.door === id && tap.opens === opens,
      ...(!opens && { reach: CONFIG.closeReach }),
    }
  }

  private *open(
    id: string,
    isCalled: (state: GameState) => boolean,
    inHaste: boolean,
  ): Doing<boolean> {
    // The first shut one on the way leads out of where they get without it.
    const here = this.world.rooms[this.room].doors.some(
      (each) => each.id === id,
    )
      ? this.room
      : Object.keys(this.world.rooms).find(
          (room) =>
            this.world.rooms[room].doors.some((each) => each.id === id) &&
            this.isOnThisSide(id, room),
        )
    if (here === undefined) return false
    const used = yield* this.use(
      ...([this.doorAim(id, true, here), isCalled, inHaste] as const),
    )
    return used !== "stuck"
  }

  /** Whether they get to a room without going through this door. */
  private isOnThisSide(door: string, room: string): boolean {
    const { places, spotAt, from } = this.ways
    const { end } = from(
      spotAt(this.self.place),
      (each) => each === door || isBoardedUp(this.world, this.state, each),
      (spot) => roomAt(this.world, places[spot]) === room,
    )
    return end !== undefined
  }

  /** Shuts the door that they have just come out by. */
  private *shut(id: string): Doing {
    const aim = this.doorAim(id, false, this.room)
    const started = this.state.step
    while (this.state.step - started < 3 * CONFIG.stepsPerSecond) {
      if (!aim.find(this.state)) return
      if (this.isAt(aim)) {
        yield* this.pause(this.level.reacts)
        if (this.isAt(aim)) yield* this.press()
        continue
      }
      const way = this.wayTo(aim)
      if (!way || way.length === 0) return
      yield* this.follow(way, () => false, false)
    }
  }

  /** Walks some of a way, as far as one goes without looking again. */
  private *follow(
    way: readonly Spot[],
    isCalled: (state: GameState) => boolean,
    inHaste: boolean,
  ): Doing {
    const { places } = this.ways
    const { doors } = this.state
    let at = 0
    let still = 0
    // One who changes their mind on the way shows it only now and then.
    for (let steps = 0; at < way.length; steps += 1) {
      if (steps > 0 && steps % LOOKS_EVERY === 0) {
        if (isCalled(this.state) || this.state.doors !== doors) return
        if (steps >= 6 * LOOKS_EVERY) return
      }
      const { place } = this.self
      const input = this.stepTo(way, at, inHaste)
      if (input.moveX === 0 && input.moveY === 0) {
        at += 1
        steps -= 1
        continue
      }
      const suite = suiteOf(this.world, this.room)
      yield input
      const left = suite !== suiteOf(this.world, this.room) ? suite : undefined
      if (left !== undefined && this.chance() * 100 < this.level.shutsDoors) {
        const door = this.world.rooms[this.room].doors.find(
          ({ to }) => to.room === left,
        )
        if (door) yield* this.shut(door.id)
        return
      }
      const now = this.self.place
      still = now.x === place.x && now.y === place.y ? still + 1 : 0
      if (still > 3 && this.self.puffs === undefined) return
      while (at < way.length - 1 && this.isBy(places[way[at]])) at += 1
    }
  }

  private isBy({ x, y }: Rect | { x: number; y: number }): boolean {
    const { place } = this.self
    const near = CONFIG.playerSpeed / 2
    return Math.abs(place.x - x) <= near && Math.abs(place.y - y) <= near
  }

  /** The input for a step towards the end of the straight part of a way that they are on. */
  private stepTo(
    way: readonly Spot[],
    at: number,
    inHaste: boolean,
  ): PlayerInput {
    const { places } = this.ways
    const { place, tired = 0 } = this.self
    if (tired >= TIRED.most) this.isResting = true
    if (tired <= TIRED.rested) this.isResting = false
    const { runs: when } = this.level
    const suite = suiteOf(this.world, this.room)
    const isQuiet =
      suite !== undefined &&
      this.state.guests.some((guest) => guest.room === suite)
    const runs =
      (when === "often" || (when === "inHaste" && inHaste)) &&
      !this.isResting &&
      !isQuiet &&
      way.length - at > WORTH_RUNNING
    const pace = runs ? CONFIG.running.speed : CONFIG.playerSpeed
    const near = Math.ceil(speedInShoes(this.self, pace, CONFIG) / 2)
    const to = places[way[at]]
    const side = (from: number, end: number) =>
      (Math.abs(end - from) <= Math.min(near, 400)
        ? 0
        : Math.sign(end - from)) as -1 | 0 | 1
    const [moveX, moveY] = [side(place.x, to.x), side(place.y, to.y)]
    return { ...NO_INPUT, moveX, moveY, ...(runs && { runs: true }) }
  }
}
