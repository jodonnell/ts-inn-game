import { isBarOpen } from "@/src/sim/bar"
import { bedOf } from "@/src/sim/beds"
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
import { FIRE, isFireLow, stoveIn } from "@/src/sim/fire"
import { isTaken, keptRoomsOf } from "@/src/sim/freeRooms"
import { isLooseGoose } from "@/src/sim/goose"
import { isGuestIn } from "@/src/sim/housework"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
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
import { innWorld as inn } from "@/src/sim/rooms"
import { isOrderOn } from "@/src/sim/serving"
import { bodyOf, isAtFrontDesk } from "@/src/sim/standing"
import type {
  Breakfast,
  Course,
  GameState,
  Guest,
  Player,
  Tray,
} from "@/src/sim/state"
import { isRailBare, usedOnRailIn } from "@/src/sim/towels"
import { waitsAt } from "@/src/sim/visit"
import { wantingIn } from "@/src/sim/wishes"
import {
  suiteOf,
  distance,
  isInStreet,
  middleOf,
  roomAt,
  type Furniture,
  type Place,
  type Rect,
} from "@/src/sim/world"
import { copes, drives, DOOR, INSIDE } from "@/test/sim/bots"
import { isFull, tending } from "./barkeeper"
import { Digger, DOWN, isDown, isToDig } from "./dig"
import {
  cellAsideIn,
  cellNear,
  cellsBy,
  doorOfCell,
  farFrom,
  placeOfCell,
  placesBy,
  wayFrom,
  type Spot,
} from "./ways"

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
  | ("idle" | "desk" | "phone" | "towel" | "coffeeUp" | "toilet" | "fuses")
  | ("coffee" | "freeRoom" | "madeUp" | "laundry" | "mud" | "tidy" | "doors")
  | (
      | "web"
      | "board"
      | "fire"
      | "trouble"
      | "bags"
      | "dig"
      | "breakfast"
      | "bar"
    )

type Target = Readonly<{
  does: Does
  spots: readonly Spot[]
  /** Whether this is what E would do. */
  can: (does: Interactions, place: Place) => boolean
  holds?: true
  /** They only go there, and press nothing. */
  waits?: true
  /** It can't wait: anything else is dropped for it. */
  isUrgent?: true
}>

/** What the bot knows where to bring. What else is loose came with an event, and it leaves that. */
const CAN_TIDY = ["litter", "bags", "linen", "towels", "cups", "trays"] as const

const { counter } = inn
const PUBLIC = Object.keys(inn.rooms).filter(
  (room) => suiteOf(inn, room) === undefined,
)
const pieces = (kind: Furniture["kind"]): Spot[] =>
  PUBLIC.flatMap((room) =>
    inn.rooms[room].furniture
      .filter((each) => each.kind === kind)
      .map((at) => ({ room, at })),
  )
const roomsOf = (own: string): string[] => {
  const { bathroom } = inn.guestRooms[own]
  return bathroom === undefined ? [own] : [own, bathroom]
}
const spotOf = (at: Rect): Spot => ({ room: roomAt(inn, middleOf(at)), at })

/** Where to leave what can't be put anywhere, with the machines to be got at. */
const ASIDE = pieces("dryer").map(({ room }) => cellAsideIn(room))
/** The same in the kitchen, where everything stands along the walls and the front. */
const IN_KITCHEN = [cellAsideIn(inn.kitchen!)]
const TO_BED: Target = {
  ...{ does: "idle", spots: [...pieces("bed"), ...pieces("daybed")] },
  can: ({ tap }) => tap?.kind === "goToBed",
}
/** When they go to bed, whatever is left to do. */
const LATE = 21.5 * 60
/** Or once the bar has closed, if they tend it */
const LATE_AT_BAR = 23 * 60
/** How many minutes before a breakfast is due they begin to make it. */
const BEGINS_BEFORE = 65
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
  /** How often they have looked for another way to the same thing. */
  private tries = 0
  private lastPlace = ""
  private lastWork = ""
  private isHolding = false
  /** They are in the cellar, or at its door to go down. */
  private isDigging = false
  private readonly digger: Digger
  private readonly seen = new Map<string, number>()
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
    return state.players[0]
  }

  /** Their input for the next step. `buys` picks what to buy in the shop. */
  play(
    state: GameState,
    seed: number,
    buys: (state: GameState, choices: readonly string[]) => string | null,
  ): PlayerInput {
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
    if (this.waits > 0) {
      this.waits -= 1
      count(this.target?.does ?? "idle")
      return NO_INPUT
    }
    if (this.isDigging || isDown(me)) return this.digOn(state, me, count)
    if (state.step % 10 === 0 && !this.target?.isUrgent) {
      const urgent = this.urgent(state)
      if (urgent) this.aim(state, urgent)
    }
    if (!this.target) {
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
    const start = cellNear(this.me(state).place)
    const far = farFrom(start)
    const best = target.spots
      .flatMap((spot) => cellsBy(spot))
      .filter((cell) => far[cell] < Infinity)
      .toSorted((one, other) => far[one] - far[other])
      .slice(0, 80)
      .find((cell) => {
        const place = placeOfCell(cell)
        return target.can(this.can(state, place), place)
      })
    const last =
      best === undefined
        ? target.spots
            .flatMap((spot) => placesBy(spot))
            .filter(({ cell }) => far[cell] < Infinity)
            .slice(0, 40)
            .find(({ place }) => target.can(this.can(state, place), place))
        : undefined
    const end = best ?? last?.cell
    if (end === undefined) {
      this.given.set(this.keyOf(target), state.step + 100)
      return false
    }
    this.target = target
    this.way = wayFrom(start, end)
    this.last = last?.place
    this.at = 0
    this.stuck = 0
    this.isHolding = false
    return true
  }

  private press(holds: boolean): PlayerInput {
    return { ...NO_INPUT, interactPressed: true, interactHeld: holds }
  }

  private follow(state: GameState): PlayerInput {
    const { target } = this
    const me = this.me(state)
    if (!target) return NO_INPUT
    const can = this.can(state)
    const isThere =
      target.can(can, me.place) &&
      target.spots.some(
        ({ room, at }) =>
          roomAt(inn, me.place) === room &&
          isInReach(me.place, at, this.config),
      )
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
    const shut = this.shutAhead(state)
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
      const cell = cellsBy({ room: roomAt(inn, me.place), at: shut.at })
        .filter((each) => isDoor(this.can(state, placeOfCell(each))))
        .toSorted(
          (one, other) =>
            farFrom(one)[cellNear(me.place)] -
            farFrom(other)[cellNear(me.place)],
        )[0]
      if (cell !== undefined) {
        this.way = wayFrom(cellNear(me.place), cell)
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
    this.tries += 1
    // Something stands in the way, such as the luggage of a guest: out of it with that.
    if (this.tries > 8 && allCarriedBy(state, me.id).length === 0) {
      this.tries = 0
      if (can.tap?.kind === "pickUp") return this.press(false)
      this.given.set(this.keyOf(still), state.step + 200)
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
      .some((cell) => doorOfCell(cell) === tap.door)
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
      .map(doorOfCell)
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
      own === undefined &&
      tired < this.config.running.steps - 2 &&
      this.way.length - this.at > 4
    while (this.at < this.way.length + (this.last ? 1 : 0)) {
      const to =
        this.at < this.way.length ? placeOfCell(this.way[this.at]) : this.last!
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

  /** What goes wrong on the first day is seen to by the bots of its tests. */
  private trouble(state: GameState, seed: number): PlayerInput | null {
    const { goose, mice } = state
    if (isLooseGoose(goose) && goose.does !== "leaves")
      return copes(state, seed)
    const mouse = Object.values(mice).find(isLoose)
    const isInside = !!mouse && !isInStreet(inn, mouse.place)
    if (!this.hasNoticedNow(state, "mouse", isInside) || !mouse) return null
    // It can only be driven out if the front door is open.
    if (state.doors[DOOR.id]) return drives(state, mouse.place)
    const { place } = this.me(state)
    const { tap } = this.can(state)
    const isAtDoor = tap?.kind === "door" && tap.door === DOOR.id && tap.opens
    return isAtDoor && distance(place, INSIDE) < 2 * this.config.unitsPerTile
      ? { ...NO_INPUT, interactPressed: state.step % 10 === 0 }
      : drives(state, mouse.place)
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
    const choice =
      pick("weHaveRoom", "roomIsReady") ??
      pick("offerOther", "getItReady") ??
      choices[0]
    return { ...NO_INPUT, choice }
  }

  /** The room to give a guest who waits for a key, if one is ready. */
  private roomFor(state: GameState): string | undefined {
    const kept = keptRoomsOf(inn, state)
    const ready = roomsToGiveIn(inn, state, this.config).filter(
      (room) =>
        !kept.includes(room) &&
        !isTaken(state.guests, room) &&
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
    if (
      this.hasNoticedNow(state, "power", isPowerOut(state)) &&
      inn.fuseBox !== undefined
    )
      yield {
        ...{ does: "fuses", spots: [spotOf(inn.fuseBox)], holds: true },
        ...{ can: ({ hold }) => hold?.type === "fuses", isUrgent: true },
      }
    if (phone.rings && this.hasNoticed(state, `rings ${phone.rings.since}`))
      yield {
        ...{ does: "phone", spots: [spotOf(inn.phone!)], isUrgent: true },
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
      held === room
        ? {
            ...{ does: "desk", isUrgent: true },
            spots: this.toTalkTo(place),
            can: ({ tap }) => tap?.kind === "talk" && tap.guest === id,
          }
        : held !== undefined
          ? this.hangUp(held)
          : {
              ...{ does: "desk", isUrgent: true, spots: [hook(room)] },
              can: ({ tap }) => tap?.kind === "takeKey" && tap.room === room,
            }
    const visitor = waitsAt(inn, state, config)
    if (this.hasNoticedNow(state, "visitor", !!visitor) && visitor)
      yield bring("room-1", VISITOR, { place: visitor })
    for (const guest of guests.toSorted(
      (one, other) => other.unanswered - one.unanswered,
    )) {
      if (!isAtFrontDesk(guest)) continue
      const { id, plan, answer } = guest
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
        ...{ does: "desk", isUrgent: true, spots: this.toTalkTo(guest) },
        can: ({ tap }) => tap?.kind === "talk" && tap.guest === id,
      }
    }
    yield* this.breakfastNow(state)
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
      ...(counter && counter.room === room
        ? [{ room, at: counter.behind }]
        : []),
    ]
  }

  private urgent(state: GameState): Target | undefined {
    for (const target of this.urgentWishes(state))
      if ((this.given.get(this.keyOf(target)) ?? 0) <= state.step) return target
    return undefined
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
    return rooms.flatMap((room) =>
      jobsIn(inn, state, room, this.config)
        .filter(isSo)
        .map((at) => ({ room, at })),
    )
  }

  /** All there is to do now, what matters most first. */
  private *wishes(state: GameState): Generator<Target> {
    const { config, habits } = this
    const me = this.me(state)
    const minute = minutesIntoDay(timeOf(state, config), config)
    if (this.isOnlyDigging(state)) {
      if (isBedtime(state, config) && minute >= LATE) yield TO_BED
      yield* this.digging(state)
      return
    }
    yield* this.urgentWishes(state)
    const own = suiteOf(inn, roomAt(inn, me.place))
    if (own === undefined) yield* this.doorsToShut(state, true)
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
    const tends = habits.tendsBar && isBarOpen(state, config)
    // Whatever is left to do is left for the morning.
    const late = tends ? LATE_AT_BAR : LATE
    if (isBedtime(state, config) && minute >= late) yield TO_BED
    const machine = inn.coffee?.machine
    if (machine && !state.fixtures[machine].done && minute < 17 * 60)
      yield {
        ...{ does: "coffee", holds: true },
        spots: this.jobs(state, PUBLIC, ({ id }) => id === machine),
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
      const isLived = (room: string) => isTaken(state.guests, room)
      const isMissed = (room: string) => this.isComplainedOf(state, room)
      for (const room of rooms.filter(isMissed))
        yield* this.makingUp(state, room, "freeRoom")
      for (const room of rooms.filter((each) => !isLived(each)))
        yield* this.makingUp(state, room, "freeRoom")
      if (tends)
        for (const task of tending(state, me, config))
          yield { ...task, does: "bar" }
      if (habits.makesUp)
        for (const room of rooms.filter(isLived))
          yield* this.makingUp(state, room, "madeUp")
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
        !PUBLIC.includes(room) &&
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
      yield* PUBLIC.flatMap((room): Target[] => {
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
    if (isBedtime(state, config)) yield TO_BED
    const stove = stoveIn(inn.rooms.lobby)
    if (habits.chores.includes("fire") && stove && isFireLow(state, config))
      yield {
        ...{ does: "fire", spots: [{ room: "lobby", at: stove }], holds: true },
        can: ({ hold }) => hold?.id === FIRE,
      }
    if (habits.digs === "first") yield* this.digging(state)
    for (const chore of ["web", "board"] as const) {
      if (!habits.chores.includes(chore)) continue
      yield* this.repairs(state, PUBLIC, chore)
    }
    if (habits.digs) yield* this.digging(state)
    // Then they wait by the phone.
    const { place } = me
    if (inn.phone && !isInReach(place, inn.phone, config))
      yield {
        ...{ does: "idle", spots: [spotOf(inn.phone)] },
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
      ...{ does: "breakfast", spots: pieces(kind) },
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
          ...{ does: "breakfast" },
          spots: [
            { room: order.room, at: bodyOf(guest, config) },
            { room: order.room, at: bedOf(inn, order.room)! },
          ],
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
          ...{ does: "breakfast", spots: IN_KITCHEN },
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
    const found = PUBLIC.flatMap((room) =>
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
  private *repairs(
    state: GameState,
    rooms: readonly string[],
    chore: "web" | "board",
  ): Generator<Target> {
    const spots = this.jobs(state, rooms, ({ type }) => type === chore)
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
    const wants = (what: "towel" | "coffee") =>
      state.guests.some(
        ({ id, wants }) =>
          wants?.what === what &&
          this.hasNoticed(state, `${id} ${what} ${wants.since}`),
      )
    if (wants("towel") && state.laundry.towels > 0)
      yield {
        ...{ does: "towel", spots: pieces("towels") },
        can: ({ tap }) => tap?.kind === "takeTowel",
      }
    const machine = inn.coffee?.machine
    if (!wants("coffee") || !machine) return
    const spots = PUBLIC.flatMap((room) =>
      inn.rooms[room].fixtures
        .filter(({ id }) => id === machine)
        .map((at) => ({ room, at })),
    )
    if (state.fixtures[machine].done)
      yield {
        ...{ does: "coffeeUp", spots },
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
    const wanting = (what: "towel" | "coffee"): Spot[] =>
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
        spots: PUBLIC.flatMap((room) =>
          inn.rooms[room].fixtures
            .filter(({ id }) => id === machine)
            .map((at) => ({ room, at })),
        ),
        can: ({ tap }) => tap?.kind === "returnCup",
      }
      return
    }
    const inLaundry = (does: Does = "laundry") => ({ does }) as const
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
    const rooms = Object.keys(inn.guestRooms)
      .filter((room) => open.includes(room) && this.isToDo(state, room))
      .filter(
        (room) =>
          !isMorningAfter(inn, state, config) || !isReserved(inn, state, room),
      )
      .toSorted((one, other) => Number(isFree(other)) - Number(isFree(one)))
    const here = suiteOf(inn, roomAt(inn, me.place))
    const basket = hasBasket(me)
    for (const room of here && rooms.includes(here) ? [here] : rooms) {
      const { bathroom } = inn.guestRooms[room]
      if (has("cleanLinen")) {
        const beds = strippedIn(inn, state, room).map((at) => ({ room, at }))
        if (beds.length > 0)
          yield {
            ...{ does: "freeRoom", spots: beds, holds: true },
            can: ({ hold }) => hold?.type === "bed",
          }
      }
      const canTake = (kind: "linen" | "towels") =>
        hasRoomFor(state, kind, me, config)
      if ((basket || has("usedTowels")) && canTake("linen")) {
        const beds = toStripIn(inn, state, room).map((at) => ({ room, at }))
        if (beds.length > 0)
          yield {
            ...{ does: "freeRoom", spots: beds },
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
          ...{ does: "freeRoom" },
          spots: usedOnRailIn(inn, state, bathroom).map((at) => ({
            ...{ room: bathroom, at },
          })),
          can: ({ tap }) => tap?.kind === "takeUsedTowels",
        }
      if (has("towel") && isRailBare(inn, state, bathroom))
        yield {
          ...{ does: "freeRoom" },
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
      ...{ does: "tidy", spots: ASIDE },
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
      ...{ does, spots: pieces(kind === "takeLinen" ? "linens" : "towels") },
      can: ({ tap }) => tap?.kind === kind,
    })
    // With a basket one brings clean ones along.
    const isInside = roomsOf(room).includes(roomAt(inn, me.place))
    if (hasBasket(me) && beds.length > 0 && !isInside && laundry.sheets > 0)
      yield fetches("takeLinen")
    if (beds.length > 0)
      yield { does, spots: beds, can: ({ tap }) => tap?.kind === "stripBed" }
    if (used.length > 0)
      yield {
        ...{ does, spots: used.map((at) => ({ room: bathroom, at })) },
        can: ({ tap }) => tap?.kind === "takeUsedTowels",
      }
    const bed = bedOf(inn, room)!
    const { done, linen } = state.fixtures[bed.id]
    if (!done && linen === undefined)
      yield {
        ...{ does, spots: [{ room, at: bed }], holds: true },
        can: ({ hold }) => hold?.id === bed.id,
      }
    yield* this.pickUpIn(state, room, does, [])
    const lacksSheets = strippedIn(inn, state, room).length > 0
    const lacksTowels = isRailBare(inn, state, bathroom)
    if (lacksSheets || lacksTowels) {
      const isWanted = (is: "linen" | "towels") =>
        is === "linen" ? lacksSheets : lacksTowels
      const clean = PUBLIC.flatMap((at) =>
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
          ...{ does, spots: clean },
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
        ...{ does, spots: [{ room, at: bin }] },
        can: ({ tap }) => tap?.kind === "takeOut",
      }
  }

  /** What lies in the lobby, the hallway or the street, for guests to mind. */
  private *lyingAbout(state: GameState): Generator<Target> {
    const lying = PUBLIC.flatMap((room) =>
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
    const lying = PUBLIC.flatMap((room) =>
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
