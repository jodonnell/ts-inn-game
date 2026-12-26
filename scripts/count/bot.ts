import { isBarOpen } from "@/src/sim/bar"
import { bedOf } from "@/src/sim/beds"
import { goesTo, isAtHome, luggageToBringIn } from "@/src/sim/bringing"
import { cartToTakeIn, hasCart, onCart } from "@/src/sim/cart"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { hasSuitcase } from "@/src/sim/luggage"
import { isBedtime } from "@/src/sim/bedtime"
import { ordersIn } from "@/src/sim/breakfast"
import { minutesIntoDay, stepsIn, timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import {
  cookedOn,
  isClean,
  isToTurn,
  placeOfVessel,
  traysLeft,
  trayOf,
  vesselOf,
} from "@/src/sim/cooking"
import { hasOnMenu } from "@/src/sim/menu"
import { COURSES } from "@/src/sim/recipes"
import { hasCup } from "@/src/sim/cups"
import { DIALOGUE } from "@/src/sim/dialogue"
import { doorOf } from "@/src/sim/doors"
import { VISITOR } from "@/src/sim/ending"
import { wrongIn } from "@/src/sim/faults"
import { isCold } from "@/src/sim/cold"
import { FIRE, isFireLow, stoveIn } from "@/src/sim/fire"
import { isTaken, keptRoomsOf } from "@/src/sim/freeRooms"
import { isLooseGoose } from "@/src/sim/goose"
import { isGuestIn } from "@/src/sim/housework"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf, type Interactions } from "@/src/sim/interaction"
import { jobsIn, type Job } from "@/src/sim/jobs"
import { keyCarriedBy } from "@/src/sim/keys"
import { isRunning, type Machine } from "@/src/sim/laundry"
import { coursesOf } from "@/src/sim/recipes"
import { strippedIn, toStripIn } from "@/src/sim/linen"
import {
  allCarriedBy,
  binHoldsOf,
  isRubbish,
  isSmall,
  kindOf,
  litterIn,
  outOfPlaceIn,
  placesFor,
  thingOf,
} from "@/src/sim/litter"
import { hasBasket, hasRoomFor } from "@/src/sim/loose"
import { isToMakeUp } from "@/src/sim/makingUp"
import { isLoose } from "@/src/sim/mice"
import { canBeGiven, isClosed, roomsToGiveIn } from "@/src/sim/openRooms"
import { isMorningAfter } from "@/src/sim/morningAfter"
import { isPowerOut } from "@/src/sim/power"
import { isInReach } from "@/src/sim/reach"
import { askedOf } from "@/src/sim/report"
import { isReserved } from "@/src/sim/reserved"
import { innWorld } from "@/src/sim/rooms"
import { isOrderOn } from "@/src/sim/serving"
import { bodyOf, isAtFrontDesk, isInTalk } from "@/src/sim/standing"
import type {
  Breakfast,
  Course,
  GameState,
  Guest,
  Player,
  Tray,
} from "@/src/sim/state"
import { seenFrom } from "@/src/sim/stairs"
import { isRailBare, usedOnRailIn } from "@/src/sim/towels"
import { waitsAt } from "@/src/sim/visit"
import { worldOf } from "@/src/sim/wings"
import { wantingIn } from "@/src/sim/wishes"
import {
  suiteOf,
  distance,
  findRoom,
  isInStreet,
  middleOf,
  roomAt,
  type Furniture,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import { copes, drives, DOOR, INSIDE } from "@/test/sim/bots"
import { isFull, tending } from "./barkeeper"
import { Digger, DOWN, isDown, isToDig } from "./dig"
import { rightAnswer } from "./answers"
import { helpsNow } from "./helps"
import { Team } from "./team"
import { NOWHERE, waysOf, type Spot } from "./ways"

/*
 * Built on the bots of the tests, which see to the mouse, the goose and the way about.
 * Somebody who plays the inn as a person does: only by walking and pressing E, one thing
 * after another. They know the rules and where all is, but see and hear as if they were
 * everywhere: what is new they only notice after a while (`notices`).
 */

/** What sets one player apart from another. All times are in seconds. */
export type Habits = Readonly<{
  /** How long it takes them to notice something new, wherever it is, */
  notices: number
  /** to press E once they are there, */
  reacts: number
  /** and to make up their mind after each thing they have done. */
  thinks: number
  runs: boolean
  /** They clean the rooms of guests who are out, for them to be pleased. */
  makesUp: boolean
  /** How often they forget to shut a guest's door, in percent. */
  forgetsDoors: number
  /**
   * What share of the cobwebs and broken boards they bother about, in percent: it isn't the
   * same ones for everybody, but they are for each of them on every day.
   */
  bothers: number
  /** How often they give the best answer rather than the first, in percent, */
  listens: number
  /** and whether they see to what an event asks of them, rather than leave it. */
  helps: boolean
  /** They let guests choose the best room, for one more star, and see to their coffee. */
  knowsGuests: boolean
  /** What they do with nothing else to do. */
  chores: readonly ("web" | "board" | "fire")[]
  /**
   * They break up the junk in the cellar: with nothing else to do at all, rather than sweep
   * and mend where no guest sleeps, or all day, and look after nobody.
   */
  digs?: Digs
  /** They tend the bar for as long as it is open, once rooms are ready for who comes. */
  tendsBar?: true
  /** They make breakfast for who has ordered it, before all but guests who wait. */
  cooks?: true
}>
export type Digs = "last" | "first" | "only"

/** What they are busy with, for how much of the day goes on what. */
export type Does =
  /** Making up their mind about what is next, after something is done. */
  | "thinks"
  | ("idle" | "desk" | "phone" | "towel" | "coffeeUp" | "toilet" | "fuses")
  | ("coffee" | "freeRoom" | "madeUp" | "laundry" | "mud" | "tidy" | "doors")
  | ("web" | "board" | "fire" | "trouble" | "bags" | "dig")
  | ("luggage" | "wish" | "breakfast" | "event" | "bar")

type Target = Readonly<{
  does: Does
  spots: readonly Spot[]
  /** What it is for, which nobody else sees to meanwhile: a guest, for instance. */
  of?: string
  /** The room that is made up with it, where somebody else can still help. */
  room?: string
  /** Where that is by now, for what moves. */
  now?: (state: GameState) => readonly Spot[]
  /** They walk there. */
  isQuiet?: true
  /** For everybody at once, as beds are. */
  isShared?: true
  /** Whether this is what E would do. */
  can: (does: Interactions, place: Place) => boolean
  holds?: true
  /** They only go there, and press nothing. */
  waits?: true
  /** It can't wait: anything else is dropped for it. */
  isUrgent?: true
}>

/** What the bot knows where to bring. What else is loose came with an event: see helps.ts. */
const CAN_TIDY = ["litter", "bags", "linen", "towels", "cups", "trays"] as const

const publicIn = (world: World) =>
  Object.keys(world.rooms).filter((room) => suiteOf(world, room) === undefined)
const piecesIn = (world: World, kind: Furniture["kind"]): Spot[] =>
  publicIn(world).flatMap((room) =>
    world.rooms[room].furniture
      .filter((each) => each.kind === kind)
      .map((at) => ({ room, at })),
  )
const groundsIn = (world: World) => {
  const ways = waysOf(world)
  const toBed: Target = {
    ...{ does: "idle", isShared: true },
    spots: [...piecesIn(world, "bed"), ...piecesIn(world, "daybed")],
    can: ({ tap }) => tap?.kind === "goToBed",
  }
  return {
    ...{ ways, toBed, public: publicIn(world) },
    /** Where to leave what can't be put anywhere, with the machines to be got at. */
    aside: piecesIn(world, "dryer").map(({ room }) => ways.cellAsideIn(room)),
    // In the kitchen, where everything stands along the walls and the front
    inKitchen: world.kitchen ? [ways.cellAsideIn(world.kitchen)] : [],
  }
}
const known = new WeakMap<World, ReturnType<typeof groundsIn>>()
/**
 * The inn as it stands in the state that is looked at, which has more rooms once a wing is
 * open, and what is worked out of it once.
 */
let inn = innWorld
let grounds = groundsIn(inn)
known.set(inn, grounds)
const lookAt = (state: GameState) => {
  const world = worldOf(innWorld, state)
  if (world === inn) return
  inn = world
  grounds = known.get(world) ?? groundsIn(world)
  known.set(world, grounds)
}

/** All that can be worked on in the inn, listed once for each state. */
const listed = new WeakMap<GameState, readonly (Spot & { at: Job })[]>()
const allJobs = (state: GameState, config: Config) => {
  const before = listed.get(state)
  if (before) return before
  // Nobody gets into a kitchen before it is bought.
  const rooms = Object.keys(inn.rooms).filter(
    (room) => room !== inn.kitchen || isKitchenOpen(state, config),
  )
  const jobs = rooms.flatMap((room) =>
    jobsIn(inn, state, room, config).map((at) => ({ room, at })),
  )
  listed.set(state, jobs)
  return jobs
}
/** The jobs that only an event or a kitchen brings. */
export const TROUBLES: readonly Job["type"][] = [
  ...(["washer", "plug", "cord", "douse", "flue", "looseFuses"] as const),
  ...(["bell", "ring", "wash", "puddle", "foam", "dishes"] as const),
]

const pieces = (kind: Furniture["kind"]) => piecesIn(inn, kind)
const roomsOf = (own: string): string[] => {
  const { bathroom } = inn.guestRooms[own]
  return bathroom === undefined ? [own] : [own, bathroom]
}
const spotOf = (at: Rect): Spot => ({ room: roomAt(inn, middleOf(at)), at })

/** When they go to bed, whatever is left to do. */
const LATE = 21.5 * 60
/** Or once the bar has closed, if they tend it */
const LATE_AT_BAR = 23 * 60
/** How many minutes before a breakfast is due they begin to make it. */
const BEGINS_BEFORE = 73
/** So early they do with the lamp, and they bring it so long before. */
const BEGINS_WITH_LAMP = 130
const BRINGS_BEFORE = 40

/** Whether something is made on the tray itself, of what an order says. */
const isFilled = (course: Course): boolean => {
  const { begins } = CONFIG.recipes[course]
  return typeof begins === "object" && "fillings" in begins
}
/** Whether there is anything on a tray that isn't in an order. */
const hasMore = (tray: Tray, { what, fillings = [] }: Breakfast): boolean =>
  COURSES.some(
    (course) => tray[course] !== undefined && !coursesOf(what).includes(course),
  ) || (tray.fillings ?? []).some((each) => !fillings.includes(each))

export class Bot {
  private target: Target | null = null
  private way: readonly number[] = []
  /** Where to stand at the end of it, if that is no cell. */
  private last: Place | undefined
  private at = 0
  private waits = 0
  private stuck = 0
  private lastPlace = ""
  private lastWork = ""
  private isHolding = false
  /** They are in the cellar, or at its door to go down. */
  private isDigging = false
  private readonly digger: Digger
  private readonly seen = new Map<string, number>()
  /** Where nothing went right last, and for how many steps they still walk about for that. */
  private lost?: Player["place"]
  private strays = 0
  private strayWay: readonly [1 | 0 | -1, 1 | 0 | -1] = [0, 0]
  /** How often they have set off for the same thing again. */
  private tries = 0
  /** What they did last to drive something out, and when. */
  private drove?: Readonly<{ step: number; input: PlayerInput }>
  /** What they have asked in the conversation that they are in. */
  private readonly asked = new Set<string>()
  /** What they couldn't get at, and until when they leave it. */
  private readonly given = new Map<string, number>()
  private random: number
  /** Steps by what they were busy with, on this day. */
  spent: Partial<Record<Does, number>> = {}
  /** What went wrong with the bot itself. */
  readonly failed: Record<string, number> = {}

  constructor(
    private readonly habits: Habits,
    seed: number,
    private readonly config: Config,
    readonly id = "p1",
    private readonly team = new Team(),
  ) {
    this.random = seed * 7919 + 13
    this.digger = new Digger(config)
  }

  private chance(percent: number): boolean {
    this.random = (this.random * 48271 + 11) % 2147483647
    return this.random % 100 < percent
  }

  private steps(seconds: number) {
    return Math.round(seconds * this.config.stepsPerSecond)
  }

  /** Whether something that is so now has been for long enough to be noticed. */
  private hasNoticed(state: GameState, what: string): boolean {
    const since = this.seen.get(what)
    if (since === undefined) this.seen.set(what, state.step)
    return state.step - (since ?? state.step) >= this.steps(this.habits.notices)
  }

  /** The same for what comes again under the same name: once it is over, it is forgotten. */
  private hasNoticedNow(
    state: GameState,
    what: string,
    isSo: boolean,
  ): boolean {
    if (!isSo) this.seen.delete(what)
    return isSo && this.hasNoticed(state, what)
  }

  private me(state: GameState): Player {
    return state.players.find(({ id }) => id === this.id)!
  }

  /** The same state as the bots of the tests know it, who are always its first player. */
  private asFirst(state: GameState): GameState {
    if (state.players[0].id === this.id) return state
    const others = state.players.filter(({ id }) => id !== this.id)
    return { ...state, players: [this.me(state), ...others] }
  }

  /** Their input for the next step. `buys` picks what to buy in the shop. */
  play(
    state: GameState,
    seed: number,
    buys: (state: GameState, choices: readonly string[]) => string | null,
  ): PlayerInput {
    lookAt(state)
    const me = this.me(state)
    if (me.reads !== undefined) {
      this.drop()
      const { choices = [], line } =
        askedOf(inn, state, me.id, this.config) ?? {}
      if (choices.length === 0) return NO_INPUT
      const ware = line === "shop" ? buys(state, choices.slice(1)) : null
      return { ...NO_INPUT, choice: ware ?? choices[0] }
    }
    if (me.inBed !== undefined || state.playFrom === null) return NO_INPUT
    const count = (does: Does) => {
      this.spent[does] = (this.spent[does] ?? 0) + 1
    }
    const trouble = this.trouble(state, seed)
    if (trouble) {
      this.drop()
      count("trouble")
      return trouble
    }
    if (me.puffs !== undefined || me.bitten) {
      count(this.target?.does ?? "idle")
      return NO_INPUT
    }
    const { talk } = me
    // To walk off from an answer would offend them.
    if (talk && DIALOGUE[talk.line].choices.length > 0) {
      count(DIALOGUE[talk.line].isByPhone ? "phone" : "desk")
      const input = this.answer(state)
      if (input) return input
    }
    if (!talk) this.asked.clear()
    // It hops up for a moment only: whoever watches for it is ready.
    const { ring } = state
    if (ring && ring !== "toLose" && ring.up !== undefined) {
      const isTooSoon = state.step - ring.up < this.steps(this.habits.reacts)
      if (this.can(state).tap?.kind === "catchRing") {
        count("event")
        return { ...NO_INPUT, interactPressed: !isTooSoon }
      }
    }
    if (this.waits > 0) {
      this.waits -= 1
      count(this.target?.does ?? "thinks")
      return NO_INPUT
    }
    if (this.isDigging || isDown(me)) return this.digOn(state, me, count)
    if (this.strays > 0) {
      const side = () => (this.chance(50) ? 1 : -1)
      if (this.strays % 12 === 0) this.strayWay = [side(), side()]
      this.strays -= 1
      const [moveX, moveY] = this.strayWay
      count(this.target?.does ?? "thinks")
      return { ...NO_INPUT, moveX, moveY }
    }
    if (state.step % 10 === 0 && !this.target?.isUrgent) {
      const urgent = this.urgent(state)
      if (urgent) this.aim(state, urgent)
    }
    const { target } = this
    if (target?.now && state.step % 8 === 0) {
      const spots = target.now(state)
      if (spots.length === 0) this.drop()
      else if (!this.isHolding && !this.aim(state, { ...target, spots }))
        this.drop()
    }
    if (!this.target) {
      this.tries = 0
      this.team.tell(this.id, null)
      for (const target of this.wishes(state)) {
        if ((this.given.get(this.keyOf(target)) ?? 0) > state.step) continue
        if (this.aim(state, target)) break
      }
      if (!this.target) {
        // As if they looked round for something to do
        this.waits = 5
        count("idle")
        return NO_INPUT
      }
    }
    count(this.target!.does)
    return this.follow(state)
  }

  /** In the cellar: they go on until there is anything else to do, and then go up again. */
  private digOn(
    state: GameState,
    me: Player,
    count: (does: Does) => void,
  ): PlayerInput {
    count("dig")
    if (state.step % 10 === 0) {
      const next = [...this.wishes(state)].find(
        (each) => (this.given.get(this.keyOf(each)) ?? 0) <= state.step,
      )
      // What can wait does so until the piece that they are at is broken.
      const isAtIt = this.can(state).hold?.type === "junk"
      this.isDigging =
        next?.does === "dig" || (this.isDigging && isAtIt && !next?.isUrgent)
    }
    if (this.isDigging)
      return this.digger.dig(state, me.place, (at) => this.can(state, at))
    this.drop()
    return isDown(me)
      ? this.digger.goUp(state, me.place, this.can(state))
      : NO_INPUT
  }

  /** What they are at, for who wonders why nothing goes on. */
  describe(state: GameState): string {
    lookAt(state)
    const me = this.me(state)
    const { x, y } = me.place
    const wishes = [...this.wishes(state)].map((each) => this.keyOf(each))
    return JSON.stringify({
      ...{ in: roomAt(inn, me.place), at: [x / 3200, y / 3200] },
      ...{ target: this.target && this.keyOf(this.target), wishes, me },
      ...{ can: this.can(state), stuck: this.stuck, way: this.way.length },
      ...{ minute: timeOf(state, this.config), failed: this.failed },
    })
  }

  private drop() {
    this.target = null
    this.isHolding = false
    this.way = []
    this.last = undefined
  }

  private keyOf({ does, spots: [spot] }: Target) {
    return `${does} ${spot?.room} ${spot?.at.x} ${spot?.at.y}`
  }

  private can(state: GameState, place = this.me(state).place) {
    const me = { ...this.me(state), place }
    return interactionsOf(inn, state, me, this.config)
  }

  /** Works out the way to the nearest place from where E would do it, if there is any. */
  private aim(state: GameState, target: Target): boolean {
    const { ways } = grounds
    const { team, id } = this
    if (target.of !== undefined && team.isTaken(id, target.of)) return false
    const spots = target.isShared
      ? target.spots
      : target.spots.filter(
          ({ room, at }) =>
            !team.isTakenAt(id, at) &&
            (this.given.get(`spot ${room} ${at.x} ${at.y}`) ?? 0) <= state.step,
        )
    if (spots.length === 0) return false
    const start = ways.cellNear(this.me(state).place)
    const far = ways.farFrom(start)
    const best = spots
      .flatMap((spot) => ways.cellsBy(spot).map((cell) => ({ cell, spot })))
      .filter(({ cell }) => far[cell] < NOWHERE)
      .toSorted((one, other) => far[one.cell] - far[other.cell])
      .slice(0, 80)
      .find(({ cell }) => {
        const place = ways.placeOfCell(cell)
        return target.can(this.can(state, place), place)
      })
    const last = best
      ? undefined
      : spots
          .flatMap((spot) =>
            ways.placesBy(spot).map((each) => ({ ...each, spot })),
          )
          .filter(({ cell }) => far[cell] < NOWHERE)
          .slice(0, 120)
          .find(({ place }) => target.can(this.can(state, place), place))
    const end = best ?? last
    if (end === undefined) {
      this.given.set(this.keyOf(target), state.step + 100)
      return false
    }
    this.target = target
    this.way = ways.wayFrom(start, end.cell)
    this.last = last?.place
    this.at = 0
    this.stuck = 0
    this.isHolding = false
    const { does, of, room, isUrgent, isShared } = target
    team.tell(id, {
      ...{ does, of: of ?? (room && `room ${room}`) },
      ...(!isShared && { at: end.spot.at }),
      ...(isUrgent && { isUrgent }),
    })
    return true
  }

  private press(holds: boolean): PlayerInput {
    return { ...NO_INPUT, interactPressed: true, interactHeld: holds }
  }

  private follow(state: GameState): PlayerInput {
    const { target } = this
    const me = this.me(state)
    if (!target) return NO_INPUT
    const here = roomAt(inn, me.place)
    const isBeside = target.spots.some(
      ({ room, at }) => here === room && isInReach(me.place, at, this.config),
    )
    const shut = this.shutAhead(state)
    const isToLook =
      isBeside || this.isHolding || shut !== null || this.stuck > 0
    const can: Interactions =
      isToLook || state.step % 6 === 0
        ? this.can(state)
        : { tap: null, hold: null }
    const isThere = isBeside && target.can(can, me.place)
    if (this.isHolding) {
      const { id, work } = can.hold ?? {}
      const now = `${id} ${work}`
      this.stuck = now === this.lastWork ? this.stuck + 1 : 0
      this.lastWork = now
      if (target.does === "bar" && isFull(state, me, this.config)) {
        this.done()
        return NO_INPUT
      }
      // Someone's words can end it: then E is pressed again.
      if (isThere && this.stuck < 10) return { ...NO_INPUT, interactHeld: true }
      this.done()
      return NO_INPUT
    }
    if (isThere) {
      if (target.waits) {
        this.isDigging = target.does === "dig"
        this.drop()
        return NO_INPUT
      }
      if (this.stuck >= 0) {
        // They have just come, and take a moment to press.
        this.stuck = -1
        this.waits = this.steps(this.habits.reacts)
        return NO_INPUT
      }
      if (target.holds) {
        this.isHolding = true
        this.stuck = 0
        return this.press(true)
      }
      this.done()
      return this.press(false)
    }
    this.stuck = Math.max(0, this.stuck)
    if (this.isToShutBehind(state, can)) return this.press(false)
    if (shut && can.tap?.kind === "door" && can.tap.door === shut.id)
      if (can.tap.opens) return this.press(false)
    const step = this.towards(me)
    const place = `${me.place.x} ${me.place.y}`
    this.stuck = place === this.lastPlace ? this.stuck + 1 : 0
    this.lastPlace = place
    if (step && this.stuck < 12) return step
    if (shut && this.stuck < 60) {
      // Something else is nearer than the door: from another side of it, it isn't.
      const isDoor = ({ tap }: Interactions) =>
        tap?.kind === "door" && tap.door === shut.id && tap.opens
      const cell = grounds.ways
        .cellsBy({ room: roomAt(inn, me.place), at: shut.at })
        .filter((each) =>
          isDoor(this.can(state, grounds.ways.placeOfCell(each))),
        )
        .toSorted(
          (one, other) =>
            grounds.ways.farFrom(one)[grounds.ways.cellNear(me.place)] -
            grounds.ways.farFrom(other)[grounds.ways.cellNear(me.place)],
        )[0]
      if (cell !== undefined) {
        this.way = grounds.ways.wayFrom(grounds.ways.cellNear(me.place), cell)
        this.last = undefined
        this.at = 0
        const next = this.towards(me)
        if (next) return next
      }
    }
    if (this.stuck > 0 && this.stuck % 6 !== 0)
      return {
        ...NO_INPUT,
        moveX: this.chance(50) ? 1 : -1,
        moveY: this.chance(50) ? 1 : -1,
      }
    // What it was for is over, or it isn't as it looked: think again.
    if (this.stuck > 24 && this.stuck < 1000) {
      this.failed[target.does] = (this.failed[target.does] ?? 0) + 1
      this.given.set(this.keyOf(target), state.step + 200)
      this.drop()
      return NO_INPUT
    }
    const still = target
    this.drop()
    // Not again and again: from where they stand it isn't as it looked from afar.
    this.tries += 1
    if (this.tries > 4) {
      this.failed[still.does] = (this.failed[still.does] ?? 0) + 1
      // Caught beside some furniture, with a way that leads through it
      if (this.lost && distance(this.lost, me.place) < 1600) this.strays = 60
      this.lost = me.place
      for (const { room, at } of still.spots)
        if (isInReach(me.place, at, { ...this.config, reach: 9600 }))
          this.given.set(`spot ${room} ${at.x} ${at.y}`, state.step + 400)
      return NO_INPUT
    }
    if (!this.aim(state, still)) this.drop()
    return NO_INPUT
  }

  /** As they go past the open door of a guest's room, they shut it. */
  private isToShutBehind(state: GameState, { tap }: Interactions): boolean {
    if (tap?.kind !== "door" || tap.opens || state.step % 6 !== 0) return false
    const room = Object.keys(inn.guestRooms).find(
      (each) => doorOf(inn, each)?.id === tap.door,
    )
    const isAhead = this.way
      .slice(this.at)
      .some((cell) => grounds.ways.doorOfCell(cell) === tap.door)
    if (room === undefined || isAhead) return false
    const here = suiteOf(inn, roomAt(inn, this.me(state).place))
    return here === undefined && !this.forgets(state, room)
  }

  private forgets(state: GameState, room: string): boolean {
    const key = `door ${room} ${Math.floor(state.step / 600)}`
    if (!this.seen.has(key))
      this.seen.set(key, this.chance(this.habits.forgetsDoors) ? 1 : 0)
    return this.seen.get(key) === 1
  }

  private done() {
    this.tries = 0
    this.drop()
    this.stuck = 0
    this.waits = this.steps(this.habits.thinks)
  }

  /** The first shut door on the way that is still ahead. */
  private shutAhead({ doors }: GameState) {
    const id = this.way
      .slice(this.at, this.at + 8)
      .map(grounds.ways.doorOfCell)
      .find((door) => door !== undefined && !doors[door])
    if (id === undefined) return null
    const door = Object.values(inn.rooms)
      .flatMap((room) => room.doors)
      .find((each) => each.id === id)!
    return { id, at: door as Rect }
  }

  private towards(me: Player): PlayerInput | null {
    const { place, tired = 0 } = me
    const own = suiteOf(inn, roomAt(inn, place))
    // They stop before they are out of breath, and make no noise in a guest's room.
    const runs =
      this.habits.runs &&
      !this.target?.isQuiet &&
      own === undefined &&
      tired < this.config.running.steps - 2 &&
      this.way.length - this.at > 4
    while (this.at < this.way.length + (this.last ? 1 : 0)) {
      const next =
        this.at < this.way.length
          ? grounds.ways.placeOfCell(this.way[this.at])
          : this.last!
      const to = seenFrom(inn, place, next)
      const near = this.at === this.way.length ? 290 : runs ? 620 : 380
      const [x, y] = [to.x - place.x, to.y - place.y]
      if (Math.abs(x) > near || Math.abs(y) > near)
        return {
          ...NO_INPUT,
          moveX: Math.abs(x) > near ? (Math.sign(x) as 1 | -1) : 0,
          moveY: Math.abs(y) > near ? (Math.sign(y) as 1 | -1) : 0,
          ...(runs && { runs: true as const }),
        }
      this.at += 1
    }
    return null
  }

  /** What goes wrong on the first day is seen to by the bots of its tests, as is what is like it. */
  private trouble(state: GameState, seed: number): PlayerInput | null {
    const { goose, mice, raccoon } = state
    const { team, id } = this
    const isGoose = isLooseGoose(goose) && goose.does !== "leaves"
    const runner = [...Object.values(mice).filter(isLoose), raccoon].find(
      (each) =>
        each &&
        findRoom(innWorld, each.place) !== undefined &&
        !isInStreet(inn, each.place),
    )
    const isRunner = this.hasNoticedNow(state, "mouse", runner !== undefined)
    if (!isGoose && !isRunner) {
      if (team.chaser === id) team.chaser = undefined
      return null
    }
    const isBusy = (each: Player) =>
      each.talk !== undefined || each.inBed !== undefined || isDown(each)
    if (team.chaser === undefined && !isBusy(this.me(state))) team.chaser = id
    if (team.chaser !== id) return null
    team.tell(id, { does: "trouble" })
    const { place } = this.me(state)
    // Those bots know nothing of a wing, but how to go on from the lobby.
    if (findRoom(innWorld, place) === undefined) return null
    const seen = this.asFirst(state)
    if (isGoose) return copes(seen, seed)
    if (!runner) return null
    // It works its way out anew each time, which takes long: every other step will do.
    const { drove } = this
    const drive = (): PlayerInput => {
      if (drove?.step === state.step - 1 && state.step % 2 === 1)
        return { ...drove.input, interactPressed: false }
      const input = drives(seen, runner.place)
      this.drove = { step: state.step, input }
      return input
    }
    // It can only be driven out if the front door is open.
    if (state.doors[DOOR.id]) return drive()
    const { tap } = this.can(state)
    const isAtDoor = tap?.kind === "door" && tap.door === DOOR.id && tap.opens
    return isAtDoor && distance(place, INSIDE) < 2 * this.config.unitsPerTile
      ? { ...NO_INPUT, interactPressed: state.step % 10 === 0 }
      : drive()
  }

  private answer(state: GameState): PlayerInput | null {
    const me = this.me(state)
    const { talk } = me
    const { choices = [] } = askedOf(inn, state, me.id, this.config) ?? {}
    if (!talk || choices.length === 0) return NO_INPUT
    if (!this.seen.has(`talk ${talk.since} ${talk.line}`)) {
      this.seen.set(`talk ${talk.since} ${talk.line}`, state.step)
      this.waits = this.steps(2 * this.habits.reacts)
      return null
    }
    const pick = (...ids: string[]) =>
      ids.find((id) => choices.some((each) => each === id))
    const right = this.chance(this.habits.listens)
      ? rightAnswer(state, me, choices, this.asked)
      : undefined
    const choice =
      right ??
      pick("weHaveRoom", "roomIsReady") ??
      pick("offerOther", "getItReady") ??
      choices[0]
    this.asked.add(choice)
    return { ...NO_INPUT, choice }
  }

  /** The room to give a guest who waits for a key, if one is ready. */
  private roomFor(state: GameState): string | undefined {
    const kept = keptRoomsOf(inn, state)
    const ready = roomsToGiveIn(inn, state, this.config).filter(
      (room) =>
        !kept.includes(room) &&
        !isTaken(state.guests, room) &&
        !state.players.some(
          ({ id }) => id !== this.id && keyCarriedBy(state.keys, id) === room,
        ) &&
        wrongIn(inn, state, room) === null,
    )
    // The dearest first
    return ready.toSorted(
      (one, other) =>
        this.config.roomPrices[other] - this.config.roomPrices[one],
    )[0]
  }

  private *urgentWishes(state: GameState): Generator<Target> {
    const { config } = this
    if (this.isOnlyDigging(state)) return
    const me = this.me(state)
    const { phone, guests, keys } = state
    if (hasCart(state, me.id) && me.talk) return
    if (
      this.hasNoticedNow(state, "power", isPowerOut(state)) &&
      inn.fuseBox !== undefined &&
      // For a surprise party they have pulled them themselves.
      (!state.party || state.party.ends !== undefined)
    )
      yield {
        ...{ does: "fuses", spots: [spotOf(inn.fuseBox)], holds: true },
        ...{ can: ({ hold }) => hold?.type === "fuses", isUrgent: true },
      }
    if (phone.rings && this.hasNoticed(state, `rings ${phone.rings.since}`))
      yield {
        ...{
          does: "phone",
          of: "phone",
          spots: [spotOf(inn.phone!)],
          isUrgent: true,
        },
        can: ({ tap }) => tap?.kind === "answerPhone",
      }
    const held = keyCarriedBy(keys, me.id)
    const hook = (room: string): Spot => {
      const { room: at, ...rest } = inn.guestRooms[room].keySlot
      return { room: at, at: rest }
    }
    const bring = (
      room: string,
      id: string,
      place: Pick<Guest, "place">,
    ): Target =>
      // A suitcase takes both hands.
      hasSuitcase(state, me.id)
        ? { ...this.putDown(state), isUrgent: true }
        : held === room
          ? {
              ...{ does: "desk", of: `guest ${id}`, isUrgent: true },
              spots: this.toTalkTo(place),
              can: ({ tap }) => tap?.kind === "talk" && tap.guest === id,
            }
          : held !== undefined
            ? this.hangUp(held)
            : {
                ...{ does: "desk", of: `guest ${id}`, isUrgent: true },
                spots: [hook(room)],
                can: ({ tap }) => tap?.kind === "takeKey" && tap.room === room,
              }
    const visitor = waitsAt(inn, state, config)
    if (this.hasNoticedNow(state, "visitor", !!visitor) && visitor)
      yield bring("room-1", VISITOR, { place: visitor })
    for (const guest of guests.toSorted(
      (one, other) => other.unanswered - one.unanswered,
    )) {
      if (!isAtFrontDesk(guest) && guest.plan !== "asks") continue
      const { id, plan, answer } = guest
      if (!me.talk && isInTalk(state.players, id)) continue
      if (this.team.isTaken(this.id, `guest ${id}`)) continue
      if (!this.hasNoticed(state, `${id} ${plan}`)) continue
      const wants = plan === "wait" || plan === "complain"
      const room = wants ? this.roomFor(state) : undefined
      // Who has been answered only waits for a room.
      if (answer === "given" || (answer === "told" && wants)) {
        if (room !== undefined) yield bring(room, id, guest)
        continue
      }
      if (answer === "told" || me.talk) continue
      // They would be given whichever key is in hand.
      if (held !== undefined && wants && held !== room) {
        yield { ...this.hangUp(held), isUrgent: true }
        continue
      }
      yield {
        ...{ does: "desk", of: `guest ${id}`, isUrgent: true },
        spots: this.toTalkTo(guest),
        can: ({ tap }) => tap?.kind === "talk" && tap.guest === id,
      }
    }
    yield* this.breakfastNow(state)
    if (this.habits.helps) yield* this.helps(state, true)
  }

  /** What is next to do for a breakfast that is due soon. */
  private *breakfastNow(state: GameState): Generator<Target> {
    const now = timeOf(state, this.config)
    const isSoon = hasOnMenu(state.kitchen ?? {}, "warmer")
      ? BEGINS_WITH_LAMP
      : BEGINS_BEFORE
    if (!ordersIn(state).some(({ by }) => now >= by - isSoon)) return
    for (const target of this.breakfast(state))
      yield { ...target, isUrgent: true }
  }

  /** What an event asks for by a press: see helps.ts. */
  private *helps(state: GameState, isUrgent: boolean): Generator<Target> {
    const me = this.me(state)
    const isEmpty =
      allCarriedBy(state, me.id).length === 0 &&
      !hasCart(state, me.id) &&
      keyCarriedBy(state.keys, me.id) === undefined
    for (const help of helpsNow(inn, state, me, this.config)) {
      const { name, now, taps, waits, isQuiet, isOpenHanded, isOwn, spots } =
        help
      if ((help.isUrgent === true) !== isUrgent) continue
      if (isOpenHanded && !isEmpty) continue
      if (!isOwn && !this.hasNoticedNow(state, `help ${name}`, true)) continue
      yield {
        ...{ does: "event", spots: now },
        now: (next) => spots(inn, next, this.me(next), this.config),
        can: ({ tap }) =>
          waits === true ||
          (tap !== null && taps.some((kind) => kind === tap.kind)),
        ...(waits && { waits }),
        ...(isQuiet && { isQuiet }),
        ...(isUrgent && { isUrgent }),
      }
    }
  }

  /** What is in hand, right here. */
  private putDown(state: GameState): Target {
    const { x, y } = this.me(state).place
    const at = { x, y, width: 0, height: 0 }
    return {
      ...{ does: "tidy", spots: [{ room: roomAt(inn, { x, y }), at }] },
      can: ({ tap }) => tap?.kind === "putDown" || tap?.kind === "leaveCart",
    }
  }

  private hangUp(room: string): Target {
    const { room: at, ...rest } = inn.guestRooms[room].keySlot
    return {
      ...{ does: "desk", spots: [{ room: at, at: rest }] },
      can: ({ tap }) => tap?.kind === "returnKey",
    }
  }

  private toTalkTo(guest: Pick<Guest, "place">): Spot[] {
    const room = roomAt(inn, guest.place)
    return [
      { room, at: bodyOf(guest, this.config) },
      ...(inn.counter && inn.counter.room === room
        ? [{ room, at: inn.counter.behind }]
        : []),
    ]
  }

  private urgent(state: GameState): Target | undefined {
    for (const target of this.urgentWishes(state)) {
      if ((this.given.get(this.keyOf(target)) ?? 0) > state.step) continue
      if (!this.leavesToOther(state, target)) return target
    }
    return undefined
  }

  /** For a moment, what is new is left to who is nearer to it and has nothing as urgent. */
  private leavesToOther(state: GameState, target: Target): boolean {
    const [other] = state.players.filter(({ id }) => id !== this.id)
    const [spot] = target.spots
    if (!other || !spot) return false
    if (target.of !== undefined && this.team.isTaken(this.id, target.of))
      return true
    if (this.team.isTakenAt(this.id, spot.at)) return true
    const [errand] = this.team.othersOf(this.id)
    const isBusy =
      errand?.isUrgent === true ||
      errand?.does === "trouble" ||
      other.talk !== undefined ||
      other.inBed !== undefined ||
      other.away !== undefined ||
      isDown(other)
    if (isBusy || keyCarriedBy(state.keys, this.id) !== undefined) return false
    const { ways } = grounds
    const far = ways.farFrom(ways.cellNear(middleOf(spot.at)))
    const [mine, theirs] = [this.me(state), other].map(
      ({ place }) => far[ways.cellNear(place)],
    )
    const key = `leaves ${target.of ?? this.keyOf(target)}`
    const since = this.seen.get(key) ?? state.step
    this.seen.set(key, since)
    return theirs * 1.3 < mine && state.step - since < this.steps(3)
  }

  /** Whether they may go into a room now: nobody else is there. */
  private isOpenTo(state: GameState, room: string): boolean {
    const own = suiteOf(inn, room)
    return (
      own === undefined ||
      (!isClosed(inn, state, own) && !isGuestIn(inn, state, own))
    )
  }

  /** Its guest is at the desk, as it wasn't ready. */
  private isComplainedOf({ guests }: GameState, room: string): boolean {
    return guests.some(
      (guest) =>
        guest.room === room &&
        (guest.plan === "complain" || guest.plan === "return"),
    )
  }

  private isToDo(state: GameState, room: string): boolean {
    return (
      isToMakeUp(inn, state, room) ||
      (this.isComplainedOf(state, room) && wrongIn(inn, state, room) !== null)
    )
  }

  private jobs(
    state: GameState,
    rooms: readonly string[],
    isSo: (job: Job) => boolean,
  ): Spot[] {
    return allJobs(state, this.config).filter(
      ({ room, at }) => isSo(at) && rooms.includes(room),
    )
  }

  private *feedsFire(): Generator<Target> {
    const stove = stoveIn(inn.rooms.lobby)
    if (this.habits.chores.includes("fire") && stove)
      yield {
        ...{ does: "fire", spots: [{ room: "lobby", at: stove }], holds: true },
        can: ({ hold }) => hold?.id === FIRE,
      }
  }

  /** All there is to do now, what matters most first. */
  private *wishes(state: GameState): Generator<Target> {
    const { config, habits } = this
    const me = this.me(state)
    const minute = minutesIntoDay(timeOf(state, config), config)
    if (this.isOnlyDigging(state)) {
      if (isBedtime(state, config) && minute >= LATE) yield grounds.toBed
      yield* this.digging(state)
      return
    }
    yield* this.urgentWishes(state)
    const own = suiteOf(inn, roomAt(inn, me.place))
    if (own === undefined) yield* this.doorsToShut(state, true)
    if (hasCart(state, me.id)) {
      yield* this.pushing(state)
      return
    }
    // On the first day the wind blows it open.
    if (state.doors[DOOR.id] && state.wind && !state.wind.over)
      yield {
        ...{ does: "doors", spots: [{ room: "lobby", at: DOOR }] },
        can: ({ tap }) =>
          tap?.kind === "door" && tap.door === DOOR.id && !tap.opens,
      }
    const toilets = this.jobs(
      state,
      Object.keys(inn.rooms),
      ({ type }) => type === "toilet",
    )
    if (this.hasNoticedNow(state, "toilet", toilets.length > 0))
      yield {
        ...{ does: "toilet", spots: toilets, holds: true },
        can: ({ hold }) => hold?.type === "toilet",
      }
    const key = keyCarriedBy(state.keys, me.id)
    if (key !== undefined && !state.guests.some(({ plan }) => plan === "wait"))
      yield this.hangUp(key)
    yield* this.breakfast(state)
    const held = allCarriedBy(state, me.id)
    if (held.length > 0) yield* this.withHands(state, held)
    else yield* this.brings(state)
    // While it freezes nobody minds anything as much as a low fire.
    if (isCold(state, config) && isFireLow(state, config))
      yield* this.feedsFire()
    const troubles = this.jobs(state, Object.keys(inn.rooms), ({ type }) =>
      TROUBLES.includes(type),
    )
    if (
      this.hasNoticedNow(state, "job", troubles.length > 0) &&
      trayOf(state, me.id) === undefined
    )
      yield {
        ...{ does: "event", spots: troubles, holds: true },
        can: ({ hold }) => !!hold && TROUBLES.includes(hold.type),
      }
    if (habits.helps) yield* this.helps(state, false)
    if (held.length === 0) {
      if (habits.makesUp) yield* this.luggage(state)
    }
    // Of two who play one does, and the other sees to the inn.
    const isKeeper = state.players.at(-1)?.id === me.id
    const tends = habits.tendsBar && isKeeper && isBarOpen(state, config)
    // Whatever is left to do is left for the morning.
    const late = tends ? LATE_AT_BAR : LATE
    if (isBedtime(state, config) && minute >= late) yield grounds.toBed
    const machine = inn.coffee?.machine
    if (machine && !state.fixtures[machine].done && minute < 17 * 60)
      yield {
        ...{ does: "coffee", holds: true },
        spots: this.jobs(state, grounds.public, ({ id }) => id === machine),
        can: ({ hold }) => hold?.id === machine,
      }
    if (held.length === 0) {
      if (this.isLinenLow(state)) yield* this.laundry(state)
      const rooms = roomsToGiveIn(inn, state, config).filter(
        (room) =>
          this.isToDo(state, room) &&
          state.maid.here?.room !== room &&
          this.isOpenTo(state, room),
      )
      const { team, id } = this
      const isTheirs = (room: string) => team.isTaken(id, `room ${room}`)
      const isLived = (room: string) => isTaken(state.guests, room)
      const isMissed = (room: string) => this.isComplainedOf(state, room)
      for (const room of rooms.filter(isMissed))
        yield* this.makingUp(state, room, "freeRoom")
      // Each takes one of their own first, and then what can be done where the other is.
      const free = rooms.filter((each) => !isLived(each))
      for (const room of free.filter((each) => !isTheirs(each)))
        yield* this.makingUp(state, room, "freeRoom")
      for (const room of free.filter(isTheirs))
        yield* this.helpingIn(state, room, "freeRoom")
      if (tends)
        for (const task of tending(state, me, config))
          yield { ...task, does: "bar" }
      if (habits.makesUp) {
        const lived = rooms.filter(isLived)
        for (const room of lived.filter((each) => !isTheirs(each)))
          yield* this.makingUp(state, room, "madeUp")
        for (const room of lived.filter(isTheirs))
          yield* this.helpingIn(state, room, "madeUp")
      }
      if (!habits.makesUp) yield* this.luggage(state)
    }
    const mud = this.jobs(
      state,
      Object.keys(inn.rooms).filter((room) => this.isOpenTo(state, room)),
      ({ type }) => type === "mud",
    )
    if (mud.length > 0)
      yield {
        ...{ does: "mud", spots: mud, holds: true },
        can: ({ hold }) => hold?.type === "mud",
      }
    // Those are what guests have around them for hours.
    const theirs = Object.keys(inn.rooms).filter(
      (room) =>
        !grounds.public.includes(room) &&
        this.isOpenTo(state, room) &&
        canBeGiven(inn, state, suiteOf(inn, room)!, config),
    )
    for (const chore of ["board", "web"] as const)
      if (habits.chores.includes(chore))
        yield* this.repairs(state, theirs, chore)
    if (held.length === 0) {
      yield* this.lyingAbout(state)
      yield* this.laundry(state)
    }
    yield* this.doorsToShut(state, false)
    if (held.length === 0 && minute > 19 * 60)
      yield* grounds.public.flatMap((room): Target[] => {
        const { can } = inn.rooms[room]
        return can && state.cans[room] >= 5
          ? [
              {
                ...{ does: "bags", spots: [{ room, at: can }] },
                can: ({ tap }) => tap?.kind === "emptyCan",
              },
            ]
          : []
      })
    if (isBedtime(state, config)) yield grounds.toBed
    if (isFireLow(state, config)) yield* this.feedsFire()
    if (habits.digs === "first") yield* this.digging(state)
    for (const chore of ["web", "board"] as const) {
      if (!habits.chores.includes(chore)) continue
      yield* this.repairs(state, grounds.public, chore)
    }
    if (habits.digs) yield* this.digging(state)
    // Then they wait by the phone.
    const { place } = me
    if (inn.phone && !isInReach(place, inn.phone, config))
      yield {
        ...{ does: "idle", isShared: true, spots: [spotOf(inn.phone)] },
        can: (_, at) => isInReach(at, inn.phone!, config),
        waits: true,
      }
  }

  /**
   * What guests have ordered, from the first that is due: made, put on a tray and brought,
   * and the dishes. All of it goes by the recipes, so that this knows of no meal by its name.
   */
  private *breakfast(state: GameState): Generator<Target> {
    const { config } = this
    const { recipes } = config
    const me = this.me(state)
    if (!state.kitchen || !this.habits.cooks) return
    const { kitchen } = state
    const at = (
      kind: Furniture["kind"],
      ...taps: readonly string[]
    ): Target => ({
      ...{ does: "breakfast", of: `breakfast ${kind}`, spots: pieces(kind) },
      can: ({ tap }) => tap !== null && taps.includes(tap.kind),
    })
    const now = timeOf(state, config)
    const how = (course: Course) => cookedOn(state, course, config)
    const isReady = (course: Course) =>
      isFilled(course) || how(course) === "good"
    // They begin in time, unless there is nothing left to make it of.
    const { left } = kitchen
    const hasLamp = hasOnMenu(kitchen, "warmer")
    const begins = hasLamp ? BEGINS_WITH_LAMP : BEGINS_BEFORE
    const allOrders = ordersIn(state).filter(
      ({ by, guest, what }) =>
        now >= by - begins &&
        coursesOf(what).every(
          (course) => left?.[course] !== 0 || how(course) !== null,
        ) &&
        this.hasNoticed(state, `${guest} breakfast ${by}`),
    )
    // He cooks and washes up, and they carry.
    const isChefIn = state.chef?.here !== undefined
    // What stands under the lamp already is as good as made, and is brought in time.
    const underLamp = Object.entries(state.trays).filter(([, { warm }]) => warm)
    const kept = underLamp.flatMap(([id, tray]) => {
      const order = allOrders.find((each) => isOrderOn(each, tray))
      return order ? [{ id, order }] : []
    })
    const orders = allOrders.filter(
      (each) => !kept.some(({ order }) => order === each),
    )
    const pan = vesselOf(state, me.id)
    if (pan) {
      const [vessel, { kind: _, ...within }] = pan
      void _
      const isFull = COURSES.some((course) => Object.hasOwn(within, course))
      if (isFull) yield at("trash", "tipPan")
      else yield at(placeOfVessel(vessel, config), "returnPan")
      return
    }
    const tray = trayOf(state, me.id)?.[1]
    if (tray) {
      if (tray.used) {
        yield at("sink", "toWash")
        return
      }
      // Where the chef had it, if whoever it is for has given up on it
      if (isChefIn && !allOrders.some((order) => isOrderOn(order, tray))) {
        if (isClean(tray)) yield at("trays", "returnTray")
        else yield at("trash", "tipTray")
        return
      }
      const theirs = allOrders.filter(
        (order) => isOrderOn(order, tray) && !hasMore(tray, order),
      )
      const canWait = theirs[0] && now < theirs[0].by - BRINGS_BEFORE
      if (hasLamp && !isChefIn && canWait && orders.length > 1)
        yield at("pass", "keepWarm")
      for (const order of theirs) {
        const guest = state.guests.find(({ id }) => id === order.guest)!
        yield {
          ...{ does: "breakfast", of: `guest ${order.guest}` },
          // In bed, about to get up, or at their desk
          spots: [
            bodyOf(guest, config),
            bedOf(inn, order.room)!,
            ...inn.rooms[order.room].furniture.filter(
              ({ kind }) => kind === "desk-chair",
            ),
          ].map((at) => ({ room: order.room, at })),
          can: ({ tap }) =>
            tap?.kind === "serveBreakfast" && tap.guest === order.guest,
        }
      }
      if (theirs.length > 0) return
      const order = orders.find((each) => !hasMore(tray, each))
      if (order)
        for (const course of coursesOf(order.what)) {
          if (isFilled(course)) {
            const { fillings = [] } = order
            for (const filling of fillings)
              if (!tray.fillings?.includes(filling)) yield at(filling, "fill")
          } else if (!tray[course] && how(course) === "good")
            yield at(recipes[course].madeOn, "plate")
        }
      if (isClean(tray)) yield at("trays", "returnTray")
      // Nobody wants it any more, or what was to go on it is gone.
      else if (!order) yield at("trash", "tipTray")
      return
    }
    if (allCarriedBy(state, me.id).length > 0) {
      // What was in hand waits on the floor of the kitchen.
      if (orders.length > 0)
        yield {
          ...{ does: "breakfast", spots: grounds.inKitchen },
          can: ({ tap }) => tap?.kind === "putDown",
        }
      return
    }
    // Whoever has just brought one takes along what was eaten off, on their way back.
    const room = roomAt(inn, me.place)
    if (room !== inn.kitchen && room !== "lobby")
      yield* this.trays(state, ({ used }) => used === true)
    if (isChefIn) {
      yield* this.fromChef(
        state,
        allOrders.filter(({ by }) => now >= by - BEGINS_BEFORE),
      )
      return
    }
    for (const course of COURSES) {
      const { madeOn, vessel } = recipes[course]
      if (isToTurn(state, course, config)) yield at(madeOn, "turn")
      if (how(course) === "burnt" && vessel) yield at(madeOn, "liftPan")
    }
    const isAnyClean = traysLeft(state, config) > 0
    const [next, after] = orders
    const [first] = kept
    if (
      first &&
      (!next || !isAnyClean || now >= first.order.by - BRINGS_BEFORE)
    )
      yield {
        ...{ does: "breakfast", spots: pieces("pass") },
        can: ({ tap }) => tap?.kind === "pickUp" && tap.id === first.id,
      }
    if (next) {
      const toMake = coursesOf(next.what).filter((each) => how(each) === null)
      // For the one after that they begin what doesn't burn if they are late for it.
      const besides = coursesOf(after?.what ?? []).filter(
        (each) =>
          how(each) === null && recipes[each].steps.at(-1)!.burnsAfter === null,
      )
      for (const course of [...toMake, ...besides]) {
        const { madeOn, begins, goesWith } = recipes[course]
        if (begins === "tap") {
          const since = goesWith && kitchen[goesWith.course]
          const isOn =
            !goesWith ||
            (since !== undefined &&
              state.step - since >= stepsIn(goesWith.after, config))
          if (isOn) yield at(madeOn, "cook")
        } else if ("workSteps" in begins)
          yield {
            ...{ does: "breakfast", spots: pieces(madeOn), holds: true },
            can: ({ hold }) => hold?.type === "juice",
          }
      }
      if (isAnyClean) {
        if (coursesOf(next.what).every(isReady)) yield at("trays", "takeTray")
        // They stay with it until it is ready.
        yield {
          ...{ does: "breakfast", spots: pieces("trays"), waits: true },
          can: (_, place) =>
            pieces("trays").some((each) => isInReach(place, each.at, config)),
        }
      }
    }
    const isLater = ordersIn(state).length > 0
    if (isAnyClean && isLater && !next) return
    if (state.kitchen?.rack) yield at("rack", "takeWashed")
    if (state.kitchen.sink)
      yield {
        ...{ does: "breakfast", spots: pieces("sink"), holds: true },
        can: ({ hold }) => hold?.type === "dishes",
      }
    yield* this.trays(state, ({ for: whose }) => whose === undefined)
  }

  /** What there is to carry while the chef is there: what is ready, and what was eaten. */
  private *fromChef(
    state: GameState,
    orders: readonly Readonly<{ guest: string }>[],
  ): Generator<Target> {
    const isWanted = ({ for: whose }: Tray, by: string) => whose === by
    for (const { guest } of orders)
      yield* this.trays(state, (tray) => isWanted(tray, guest))
    yield* this.trays(state, ({ used }) => used === true)
  }

  /** Trays that lie about, or stand ready. */
  private *trays(
    state: GameState,
    isSo: (tray: Tray) => boolean,
  ): Generator<Target> {
    const found = grounds.public.flatMap((room) =>
      litterIn(inn, state, room, this.config)
        .filter(
          ({ id }) => Object.hasOwn(state.trays, id) && isSo(state.trays[id]),
        )
        .map((lies) => ({ room, at: lies })),
    )
    if (found.length > 0)
      yield {
        ...{ does: "breakfast", spots: found },
        can: ({ tap }) =>
          tap?.kind === "pickUp" && found.some(({ at }) => at.id === tap.id),
      }
  }

  /** From when the cellar opens. Until then they do as anybody does. */
  private isOnlyDigging(state: GameState): boolean {
    const { habits, config } = this
    return (
      habits.digs === "only" && todayOf(state, config) >= config.cellar.opensOn
    )
  }

  /** To the door of the cellar, from where `digOn` goes on. */
  private *digging(state: GameState): Generator<Target> {
    if (isToDig(state, this.config))
      yield {
        ...{ does: "dig", spots: [DOWN], waits: true },
        can: () => true,
      }
  }

  /** Cobwebs to sweep, or floorboards to repair. */
  private bothersAbout(id: string): boolean {
    let mixed = 7
    for (const letter of `${this.id} ${id}`)
      mixed = (mixed * 31 + letter.charCodeAt(0)) % 10_007
    return mixed % 100 < this.habits.bothers
  }

  private *repairs(
    state: GameState,
    rooms: readonly string[],
    chore: "web" | "board",
  ): Generator<Target> {
    const spots = this.jobs(
      state,
      rooms,
      ({ type, id }) => type === chore && this.bothersAbout(id),
    )
    if (spots.length > 0)
      yield {
        ...{ does: chore, spots, holds: true },
        can: ({ hold }) => hold?.type === chore,
      }
  }

  /** The doors of guests' rooms that are open, with nothing more to do in there. */
  private *doorsToShut(state: GameState, isNow: boolean): Generator<Target> {
    const me = this.me(state)
    for (const room of roomsToGiveIn(inn, state, this.config)) {
      const door = doorOf(inn, room)
      if (!door || !state.doors[door.id]) continue
      const outside = inn.rooms[door.to.room].doors.find(
        ({ id }) => id === door.id,
      )!
      const isAsleep = state.guests.some(
        (guest) => guest.room === room && guest.doing === "sleeping",
      )
      if (!isNow && isAsleep) continue
      if (
        isNow &&
        !isInReach(me.place, outside, { ...this.config, reach: 9600 })
      )
        continue
      if (this.forgets(state, room)) continue
      yield {
        ...{ does: "doors", spots: [{ room: door.to.room, at: outside }] },
        can: ({ tap }) =>
          tap?.kind === "door" && tap.door === door.id && !tap.opens,
      }
    }
  }

  /** What guests have asked for, with empty hands: to fetch it. */
  private *brings(state: GameState): Generator<Target> {
    const others = state.players.filter(({ id }) => id !== this.id)
    /** Whether more of them want something than somebody else is about to bring. */
    const wants = (what: "towel" | "coffee" | "sheets") =>
      state.guests.filter(
        ({ id, wants }) =>
          wants?.what === what &&
          this.hasNoticed(state, `${id} ${what} ${wants.since}`),
      ).length >
      others.filter(
        ({ id }) =>
          this.team.isTaken(this.id, `brings ${what}`) ||
          (what === "towel" &&
            allCarriedBy(state, id).some(
              (each) => kindOf(inn, state, each) === "towel",
            )) ||
          (what === "coffee" && hasCup(state, id)) ||
          (what === "sheets" &&
            allCarriedBy(state, id).some(
              (each) => kindOf(inn, state, each) === "cleanLinen",
            )),
      ).length
    for (const { id, room, wants: wish } of state.guests) {
      if (!wish || room === null) continue
      if (!this.hasNoticed(state, `${id} ${wish.what} ${wish.since}`)) continue
      const { bin } = inn.rooms[room]
      if (wish.what === "bin" && bin && state.bins[room] > 0)
        yield {
          ...{ does: "wish", spots: [{ room, at: bin }] },
          can: ({ tap }) => tap?.kind === "takeOut",
        }
      if (wish.what === "cobweb") {
        const webs = this.jobs(state, [room], ({ type }) => type === "web")
        if (webs.length > 0)
          yield {
            ...{ does: "wish", spots: webs, holds: true },
            can: ({ hold }) => hold?.type === "web",
          }
      }
    }
    if (wants("sheets") && state.laundry.sheets > 0)
      yield {
        ...{ does: "wish", of: "brings sheets", spots: pieces("linens") },
        can: ({ tap }) => tap?.kind === "takeLinen",
      }
    if (wants("towel") && state.laundry.towels > 0)
      yield {
        ...{ does: "towel", of: "brings towel", spots: pieces("towels") },
        can: ({ tap }) => tap?.kind === "takeTowel",
      }
    const machine = inn.coffee?.machine
    if (!wants("coffee") || !machine) return
    const spots = grounds.public.flatMap((room) =>
      inn.rooms[room].fixtures
        .filter(({ id }) => id === machine)
        .map((at) => ({ room, at })),
    )
    if (state.fixtures[machine].done)
      yield {
        ...{ does: "coffeeUp", of: "brings coffee", spots },
        can: ({ tap }) => tap?.kind === "pourCoffee",
      }
  }

  /** To take what is in hand to where it goes, or some more of it on the way. */
  private *withHands(
    state: GameState,
    held: readonly string[],
  ): Generator<Target> {
    const { config } = this
    const me = this.me(state)
    const kinds = held.map((id) => kindOf(inn, state, id))
    const has = (kind: (typeof kinds)[number]) => kinds.includes(kind)
    const open = Object.keys(inn.rooms).filter((room) =>
      this.isOpenTo(state, room),
    )
    // See breakfast(), but for food that nobody waits for any more
    if (trayOf(state, me.id)) {
      const isWanted = ordersIn(state).some((order) =>
        isOrderOn(order, trayOf(state, me.id)![1]),
      )
      if (!isWanted)
        yield {
          ...{ does: "breakfast", spots: pieces("trash") },
          can: ({ tap }) => tap?.kind === "tipTray",
        }
      return
    }
    const [piece] = held.filter((id) => Object.hasOwn(state.luggage, id))
    if (piece !== undefined) {
      const home = goesTo(inn, state, piece)
      const at = home !== null && this.dropIn(home)
      yield at
        ? {
            ...{ does: "luggage", spots: [at] },
            can: ({ tap }, place) =>
              tap?.kind === "putDown" &&
              isAtHome(inn, roomAt(inn, place), home!),
          }
        : this.putDown(state)
      yield this.putDown(state)
      return
    }
    const wanting = (what: "towel" | "coffee" | "sheets"): Spot[] =>
      Object.keys(inn.guestRooms).flatMap((room) => {
        if (isClosed(inn, state, room)) return []
        const { up, bed } = wantingIn(inn, state, room, what)
        return [
          ...up.map((guest) => bodyOf(guest, config)),
          ...(bed ? [bed] : []),
        ].map((at) => ({ room, at }))
      })
    if (hasCup(state, me.id) || has("emptyCup")) {
      const to = has("cup") ? wanting("coffee") : []
      if (to.length > 0)
        yield {
          ...{ does: "coffeeUp", spots: to },
          can: ({ tap }) =>
            tap?.kind === "giveCoffee" || tap?.kind === "leaveCoffee",
        }
      const machine = inn.coffee!.machine
      yield {
        ...{ does: "coffeeUp" },
        spots: grounds.public.flatMap((room) =>
          inn.rooms[room].fixtures
            .filter(({ id }) => id === machine)
            .map((at) => ({ room, at })),
        ),
        can: ({ tap }) => tap?.kind === "returnCup",
      }
      return
    }
    const inLaundry = (does: Does = "laundry") => ({ does }) as const
    if (has("cleanLinen")) {
      const to = wanting("sheets")
      if (to.length > 0)
        yield {
          ...{ does: "wish", spots: to },
          can: ({ tap }) =>
            tap?.kind === "giveSheets" || tap?.kind === "leaveSheets",
        }
    }
    if (has("towel")) {
      const to = wanting("towel")
      if (to.length > 0)
        yield {
          ...{ does: "towel", spots: to },
          can: ({ tap }) =>
            tap?.kind === "giveTowel" || tap?.kind === "leaveTowel",
        }
    }
    const isFree = (room: string) =>
      !isTaken(state.guests, room) && canBeGiven(inn, state, room, config)
    const wanted = Object.keys(inn.guestRooms)
      .filter((room) => open.includes(room) && this.isToDo(state, room))
      .filter(
        (room) =>
          !isMorningAfter(inn, state, config) || !isReserved(inn, state, room),
      )
      .toSorted((one, other) => Number(isFree(other)) - Number(isFree(one)))
    const own = wanted.filter(
      (room) => !this.team.isTaken(this.id, `room ${room}`),
    )
    const rooms = own.length > 0 ? own : wanted
    const here = suiteOf(inn, roomAt(inn, me.place))
    const basket = hasBasket(me)
    for (const room of here && rooms.includes(here) ? [here] : rooms) {
      const { bathroom } = inn.guestRooms[room]
      if (has("cleanLinen")) {
        const beds = strippedIn(inn, state, room).map((at) => ({ room, at }))
        if (beds.length > 0)
          yield {
            ...{ does: "freeRoom", room, spots: beds, holds: true },
            can: ({ hold }) => hold?.type === "bed",
          }
      }
      const canTake = (kind: "linen" | "towels") =>
        hasRoomFor(state, kind, me, config)
      if ((basket || has("usedTowels")) && canTake("linen")) {
        const beds = toStripIn(inn, state, room).map((at) => ({ room, at }))
        if (beds.length > 0)
          yield {
            ...{ does: "freeRoom", room, spots: beds },
            can: ({ tap }) => tap?.kind === "stripBed",
          }
      }
      if (!bathroom) continue
      if (
        (has("usedLinen") || (basket && has("towel"))) &&
        canTake("towels") &&
        usedOnRailIn(inn, state, bathroom).length > 0
      )
        yield {
          ...{ does: "freeRoom", room },
          spots: usedOnRailIn(inn, state, bathroom).map((at) => ({
            ...{ room: bathroom, at },
          })),
          can: ({ tap }) => tap?.kind === "takeUsedTowels",
        }
      if (has("towel") && isRailBare(inn, state, bathroom))
        yield {
          ...{ does: "freeRoom", room },
          spots: [{ room: bathroom, at: inn.rooms[bathroom].rail! }],
          can: ({ tap }) => tap?.kind === "hangTowels",
        }
    }
    // Both that a room lacks are fetched together.
    const lacks = (is: "sheets" | "towels") =>
      rooms.some((room) =>
        is === "sheets"
          ? strippedIn(inn, state, room).length > 0 ||
            (basket && toStripIn(inn, state, room).length > 0)
          : isRailBare(inn, state, inn.guestRooms[room].bathroom!) ||
            (basket &&
              usedOnRailIn(inn, state, inn.guestRooms[room].bathroom!).length >
                0),
      )
    const more: Target[] = []
    const { laundry } = state
    if (
      !has("cleanLinen") &&
      has("towel") &&
      laundry.sheets > 0 &&
      lacks("sheets") &&
      hasRoomFor(state, "linen", me, config)
    )
      more.push({
        ...{ ...inLaundry("freeRoom"), spots: pieces("linens") },
        can: ({ tap }) => tap?.kind === "takeLinen",
      })
    if (
      !has("towel") &&
      has("cleanLinen") &&
      laundry.towels > 0 &&
      lacks("towels") &&
      hasRoomFor(state, "towels", me, config)
    )
      more.push({
        ...{ ...inLaundry("freeRoom"), spots: pieces("towels") },
        can: ({ tap }) => tap?.kind === "takeTowel",
      })
    if (more.length > 0) {
      yield* more
    }
    // Another small thing from the same floor, for a basket with room
    if (basket && here && held.every((id) => isSmall(state, id)))
      yield* this.pickUpIn(state, here, "madeUp", held)
    const places = open.flatMap((room) =>
      held.flatMap((id) =>
        placesFor(inn, state, id, room, config)
          .filter(({ tap }) => tap.kind !== "binFull" && tap.kind !== "canFull")
          .map(({ tap, ...at }) => ({ tap, spot: { room, at } })),
      ),
    )
    const kindsOfTap = places.map(({ tap }) => tap.kind as string)
    const isBag = has("bag") || has("bigBag")
    if (places.length > 0)
      yield {
        ...{ does: isBag ? "bags" : "madeUp" },
        spots: places.map(({ spot }) => spot),
        can: ({ tap }) => tap !== null && kindsOfTap.includes(tap.kind),
      }
    for (const [machine, ...is] of [
      ["washer", "usedLinen", "usedTowels"],
      ["dryer", "wetLinen", "wetTowels"],
    ] as const) {
      if (!is.some(has)) continue
      const spots = pieces(machine)
      yield {
        ...{ ...inLaundry(), spots },
        can: ({ tap }) => !!tap && "machine" in tap && tap.machine === machine,
      }
      // Others that lie before it are in the way: they go along if they can go in.
      const inWay = spots.flatMap(({ room }) =>
        litterIn(inn, state, room, config)
          .filter(({ kind }) => is.some((each) => each === kind))
          .map((at) => ({ room, at })),
      )
      if (!isRunning(state, machine, config) && inWay.length > 0)
        yield {
          ...{ ...inLaundry(), spots: inWay },
          can: ({ tap }) =>
            tap?.kind === "pickUp" && inWay.some(({ at }) => at.id === tap.id),
        }
    }
    if (has("cleanLinen"))
      yield {
        ...{ ...inLaundry(), spots: pieces("linens") },
        can: ({ tap }) => tap?.kind === "shelveLinen",
      }
    if (has("towel"))
      yield {
        ...{ ...inLaundry(), spots: pieces("towels") },
        can: ({ tap }) => tap?.kind === "returnTowel",
      }
    // It can't go anywhere now, as what it needs runs: aside with it, out of the way there
    yield {
      ...{ does: "tidy", spots: grounds.aside },
      can: ({ tap }) => tap?.kind === "putDown",
    }
  }

  private *pickUpIn(
    state: GameState,
    own: string,
    does: Does,
    held: readonly string[],
  ): Generator<Target> {
    const me = this.me(state)
    const { config } = this
    const rubbish = held.filter((id) => isRubbish(kindOf(inn, state, id)))
    const isFull = state.bins[own] + rubbish.length >= binHoldsOf(state, config)
    const strays = new Set(outOfPlaceIn(inn, state, own).map(({ id }) => id))
    const lying = Object.keys(inn.rooms).flatMap((room) =>
      this.isOpenTo(state, room)
        ? litterIn(inn, state, room, config)
            .filter(
              ({ id, kind }) =>
                CAN_TIDY.some((all) => Object.hasOwn(state[all], id)) &&
                (roomsOf(own).includes(room) || strays.has(id)) &&
                !(isRubbish(kind) && isFull) &&
                hasRoomFor(
                  state,
                  Object.hasOwn(state.linen, id)
                    ? "linen"
                    : Object.hasOwn(state.towels, id)
                      ? "towels"
                      : Object.hasOwn(state.bags, id)
                        ? "bags"
                        : Object.hasOwn(state.cups, id)
                          ? "cups"
                          : "litter",
                  me,
                  config,
                ),
            )
            .map((at) => ({ room, at }))
        : [],
    )
    if (lying.length > 0)
      yield {
        ...{ does, spots: lying },
        can: ({ tap }) =>
          tap?.kind === "pickUp" && lying.some(({ at }) => at.id === tap.id),
      }
  }

  /** What can be done for a room that somebody else makes up, right in there. */
  private *helpingIn(
    state: GameState,
    room: string,
    does: "freeRoom" | "madeUp",
  ): Generator<Target> {
    for (const target of this.makingUp(state, room, does)) {
      const spots = target.spots.filter((spot) =>
        roomsOf(room).includes(spot.room),
      )
      if (spots.length > 0) yield { ...target, spots }
    }
  }

  /** Where to put luggage down in a room, or in the lobby. */
  private dropIn(home: string): Spot | undefined {
    const at =
      home === roomAt(inn, inn.desk) ? inn.luggage?.area : bedOf(inn, home)
    return at && { room: home, at }
  }

  /** Luggage to bring up, or down again. Several pieces go on the cart. */
  private *luggage(state: GameState): Generator<Target> {
    const { config } = this
    const waiting = Object.keys(inn.rooms).flatMap((room) =>
      luggageToBringIn(inn, state, room, config).map((at) => ({ room, at })),
    )
    if (!this.hasNoticedNow(state, "luggage", waiting.length > 0)) return
    const carts = grounds.public.flatMap((room) =>
      cartToTakeIn(inn, state, room, config).map((at) => ({ room, at })),
    )
    if (waiting.length > 1 && carts.length > 0)
      yield {
        ...{ does: "luggage", spots: carts },
        can: ({ tap }) => tap?.kind === "takeCart",
      }
    yield {
      ...{ does: "luggage", spots: waiting },
      can: ({ tap }) =>
        tap?.kind === "pickUp" && waiting.some(({ at }) => at.id === tap.id),
    }
  }

  /** On with the cart: first what is here goes on it, then off again room by room. */
  private *pushing(state: GameState): Generator<Target> {
    const { config } = this
    const here = roomAt(inn, this.me(state).place)
    const loaded = onCart(state)
    const loads = (rooms: readonly string[]): Target => ({
      does: "luggage",
      spots: rooms.flatMap((room) =>
        luggageToBringIn(inn, state, room, config).map((at) => ({ room, at })),
      ),
      can: ({ tap }) => tap?.kind === "loadCart",
    })
    const isFull = loaded.length >= config.luggage.cart.holds
    if (!isFull) yield loads([here])
    const homes = loaded.flatMap((id) => {
      const home = goesTo(inn, state, id)
      const at = home !== null && this.dropIn(home)
      return at ? [at] : []
    })
    if (homes.length > 0)
      yield {
        ...{ does: "luggage", spots: homes },
        can: ({ tap }) => tap?.kind === "unload",
      }
    if (!isFull) yield loads(Object.keys(inn.rooms))
    // Not in the way of who sleeps there, nor far from where the next is needed
    if (inn.cart)
      yield {
        ...{ does: "luggage", spots: [spotOf(inn.cart)] },
        can: ({ tap }) => tap?.kind === "leaveCart",
      }
    yield this.putDown(state)
  }

  /** What is next to do for a guest room, with empty hands. */
  private *makingUp(
    state: GameState,
    room: string,
    does: "freeRoom" | "madeUp",
  ): Generator<Target> {
    const { config } = this
    const me = this.me(state)
    const { laundry } = state
    if (isMorningAfter(inn, state, config) && isReserved(inn, state, room))
      return
    const bathroom = inn.guestRooms[room].bathroom!
    const beds = toStripIn(inn, state, room).map((at) => ({ room, at }))
    const used = usedOnRailIn(inn, state, bathroom)
    const fetches = (kind: "takeLinen" | "takeTowel"): Target => ({
      ...{
        does,
        room,
        spots: pieces(kind === "takeLinen" ? "linens" : "towels"),
      },
      can: ({ tap }) => tap?.kind === kind,
    })
    // With a basket one brings clean ones along.
    const isInside = roomsOf(room).includes(roomAt(inn, me.place))
    if (hasBasket(me) && beds.length > 0 && !isInside && laundry.sheets > 0)
      yield fetches("takeLinen")
    if (beds.length > 0)
      yield {
        does,
        room,
        spots: beds,
        can: ({ tap }) => tap?.kind === "stripBed",
      }
    if (used.length > 0)
      yield {
        ...{ does, room, spots: used.map((at) => ({ room: bathroom, at })) },
        can: ({ tap }) => tap?.kind === "takeUsedTowels",
      }
    const bed = bedOf(inn, room)!
    const { done, linen } = state.fixtures[bed.id]
    if (!done && linen === undefined)
      yield {
        ...{ does, room, spots: [{ room, at: bed }], holds: true },
        can: ({ hold }) => hold?.id === bed.id,
      }
    yield* this.pickUpIn(state, room, does, [])
    const lacksSheets = strippedIn(inn, state, room).length > 0
    const lacksTowels = isRailBare(inn, state, bathroom)
    if (lacksSheets || lacksTowels) {
      const isWanted = (is: "linen" | "towels") =>
        is === "linen" ? lacksSheets : lacksTowels
      const clean = grounds.public.flatMap((at) =>
        litterIn(inn, state, at, config)
          .filter(
            ({ kind }) =>
              (kind === "cleanLinen" && isWanted("linen")) ||
              (kind === "towel" && isWanted("towels")),
          )
          .map((thing) => ({ room: at, at: thing })),
      )
      if (clean.length > 0)
        yield {
          ...{ does, room, spots: clean },
          can: ({ tap }) =>
            tap?.kind === "pickUp" && clean.some(({ at }) => at.id === tap.id),
        }
      if (lacksSheets && laundry.sheets > 0) yield fetches("takeLinen")
      if (lacksTowels && laundry.towels > 0) yield fetches("takeTowel")
      // None are left: on with the washing
      if (
        (lacksSheets && laundry.sheets === 0) ||
        (lacksTowels && laundry.towels === 0)
      )
        yield* this.laundry(state)
    }
    // The bin last, or as it is full
    const { bin } = inn.rooms[room]
    if (bin && state.bins[room] > 0)
      yield {
        ...{ does, room, spots: [{ room, at: bin }] },
        can: ({ tap }) => tap?.kind === "takeOut",
      }
  }

  /** What lies in the lobby, the hallway or the street, for guests to mind. */
  private *lyingAbout(state: GameState): Generator<Target> {
    const lying = grounds.public.flatMap((room) =>
      litterIn(inn, state, room, this.config)
        .filter(({ id, kind }) => {
          if (Object.hasOwn(state.linen, id) || Object.hasOwn(state.towels, id))
            return false
          if (kind !== "emptyCup" && kind !== "bag" && kind !== "bigBag") {
            // Not what only an event brings, such as the numbers off the doors
            return (
              Object.hasOwn(state.litter, id) &&
              this.isOpenTo(state, thingOf(inn, id).room)
            )
          }
          return kind !== "emptyCup" || this.habits.knowsGuests
        })
        .map((at) => ({ room, at })),
    )
    if (lying.length > 0)
      yield {
        ...{ does: "tidy", spots: lying },
        can: ({ tap }) =>
          tap?.kind === "pickUp" && lying.some(({ at }) => at.id === tap.id),
      }
  }

  /** Whether more rooms need sheets or towels than there are on the shelves. */
  private isLinenLow(state: GameState): boolean {
    const rooms = roomsToGiveIn(inn, state, this.config).filter((room) =>
      this.isToDo(state, room),
    )
    const sheets = rooms.filter(
      (room) =>
        strippedIn(inn, state, room).length > 0 ||
        toStripIn(inn, state, room).length > 0,
    )
    const towels = rooms.filter((room) => {
      const bathroom = inn.guestRooms[room].bathroom!
      return (
        isRailBare(inn, state, bathroom) ||
        usedOnRailIn(inn, state, bathroom).length > 0
      )
    })
    const { laundry } = state
    return sheets.length > laundry.sheets || towels.length > laundry.towels
  }

  /** On with sheets and towels, from one machine to the next and to their shelves. */
  private *laundry(state: GameState): Generator<Target> {
    const { config } = this
    const { laundry } = state
    const isDone = (machine: Machine) =>
      laundry[machine] !== null && !isRunning(state, machine, config)
    const isIdle = (machine: Machine) =>
      laundry[machine] === null || isDone(machine)
    const takes = (machine: Machine): Target => ({
      ...{ does: "laundry", spots: pieces(machine) },
      can: ({ tap }) => !!tap && "machine" in tap && tap.machine === machine,
    })
    if (isDone("dryer")) yield takes("dryer")
    if (isDone("washer") && isIdle("dryer")) yield takes("washer")
    const lying = grounds.public.flatMap((room) =>
      litterIn(inn, state, room, config)
        .filter(
          ({ kind }) =>
            kind === "cleanLinen" ||
            kind === "towel" ||
            ((kind === "usedLinen" || kind === "usedTowels") &&
              isIdle("washer")) ||
            ((kind === "wetLinen" || kind === "wetTowels") && isIdle("dryer")),
        )
        .map((at) => ({ room, at })),
    )
    if (lying.length > 0)
      yield {
        ...{ does: "laundry", spots: lying },
        can: ({ tap }) =>
          tap?.kind === "pickUp" && lying.some(({ at }) => at.id === tap.id),
      }
  }
}
