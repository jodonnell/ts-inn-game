import { isInBed } from "@/src/sim/beds"
import { freeBedIn, isBedtime } from "@/src/sim/bedtime"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import {
  CONFIG,
  type ExtraId,
  type InnItemId,
  type ItemId,
} from "@/src/sim/config"
import { hasCup } from "@/src/sim/cups"
import { DIALOGUE, MASTER_BEDROOM, type ChoiceId } from "@/src/sim/dialogue"
import { VISITOR } from "@/src/sim/ending"
import { hasExtraOn } from "@/src/sim/extras"
import { wrongIn } from "@/src/sim/faults"
import { isTaken } from "@/src/sim/freeRooms"
import { isLooseGoose } from "@/src/sim/goose"
import {
  canGoOnIn,
  isGuestIn,
  SALLY,
  suiteOf,
  taskOf,
  type Task,
} from "@/src/sim/housework"
import { NO_INPUT } from "@/src/sim/input"
import { isChore, jobsIn, toiletIdOf, toiletOf, type Job } from "@/src/sim/jobs"
import { keyCarriedBy } from "@/src/sim/keys"
import {
  allCarriedBy,
  litterIn,
  thingOf,
  type PlaceTap,
} from "@/src/sim/litter"
import { isToMakeUp } from "@/src/sim/makingUp"
import { isLoose } from "@/src/sim/mice"
import { canBeGiven, roomsToGiveIn } from "@/src/sim/openRooms"
import { isPowerOut } from "@/src/sim/power"
import { distanceSquared, isNear } from "@/src/sim/reach"
import { isReserved } from "@/src/sim/reserved"
import { randomFrom } from "@/src/sim/random"
import { askedOf, pageOf } from "@/src/sim/report"
import { buyableFor, type Ware } from "@/src/sim/shop"
import { bodyOf, isAtFrontDesk, isTalkedTo } from "@/src/sim/standing"
import type { GameState, Guest, Want } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { hasTowel } from "@/src/sim/towels"
import { isKeyWanted, waitsAt } from "@/src/sim/visit"
import { frontDoorOf } from "@/src/sim/visitor"
import { wantingIn } from "@/src/sim/wishes"
import {
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import { drives, luresFrom, runs } from "../bots"
import type { Level } from "./levels"
import { walkwaysOf } from "./walkways"
import { Worker, type Aim, type Doing, type Seen } from "./worker"

/*
 * A player who plays by rules, to count what the inn earns: see game.ts. They only send
 * inputs, as a person does, but know all of the state, as a person doesn't. What is to be
 * done about a room is what Sally would do next (housework.ts), so that new chores she
 * learns are done here too.
 */

/** Something to buy in the shop: whichever room is repaired next, or a thing by its id. */
export type Buy = "repair" | ItemId | InnItemId | ExtraId
export type Buys = readonly Buy[]

/** What they buy, one after the other: they save up for the next. And from which day on. */
export type Plan = Readonly<{ buys: Buys; from: number }>

/** Something to do now. */
type Chore = Readonly<{
  /** What tells it from others, to leave it for a while if it can't be done. */
  key: string
  aim: Aim
  /** Somebody waits for it. */
  isUrgent?: true
}>

const DAY_BEGINS = 6 * 60
/** How long something is left alone that couldn't be done: half a minute. */
const LEFT_FOR = 30 * CONFIG.stepsPerSecond
/** What tells that something in hand has got to where it goes. */
const PLACED: readonly (PlaceTap["kind"] | "returnCup")[] = [
  ...(["putBack", "hangBack", "tidyAway", "throwAway"] as const),
  ...(["putInCan", "dump", "returnCup"] as const),
]

/** The state as if a player's hands were Sally's, for her rules to say what is next. */
const asSally = (state: GameState, playerId: string): GameState => {
  type Held = Readonly<{ kind: string; by?: string }>
  const swapped = <T extends Held>(all: Readonly<Record<string, T>>) =>
    Object.values(all).some(({ kind }) => kind === "carried")
      ? Object.fromEntries(
          Object.entries(all).map(([id, each]) => {
            if (each.kind !== "carried") return [id, each]
            const by = each.by === playerId ? SALLY : "somebody else"
            return [id, { ...each, by }]
          }),
        )
      : all
  const { litter, bags, towels, cups, linen } = state
  return {
    ...state,
    ...{ litter: swapped(litter), bags: swapped(bags), cups: swapped(cups) },
    ...{ towels: swapped(towels), linen: swapped(linen) },
  } as GameState
}

/** Where in a room something can lie with nothing to use near it: as far from all as can be. */
const clearSpotIn = (world: World, name: string): Rect => {
  const { floors, furniture, doors, can } = world.rooms[name]
  const { places } = walkwaysOf(world, CONFIG)
  const things = [...furniture, ...doors, ...(can ? [can] : [])]
  const tile = CONFIG.unitsPerTile
  const farOf = (place: Place) => {
    let far = 0
    while (far < 6 && !things.some((each) => isNear(place, each, far * tile)))
      far += 0.25
    return far
  }
  const best = places
    .filter((place) => roomAt(world, place) === name)
    .reduce((one, other) => (farOf(other) > farOf(one) ? other : one), {
      x: floors[0].x,
      y: floors[0].y,
    })
  return { ...best, width: 0, height: 0 }
}

class Head {
  private readonly worker: Worker
  /** From 0 to 1: their own, so that nothing of the game is drawn otherwise. */
  private readonly chance: () => number
  /** The room that they are making up. */
  private own: string | undefined
  /** Until which step something is left alone. */
  private readonly left = new Map<string, number>()
  /** Whether they go to the phone, by the step since which it rings. */
  private readonly hears = new Map<number, boolean>()

  constructor(
    private readonly seen: Seen,
    private readonly id: string,
    private readonly world: World,
    private readonly level: Level,
    private readonly seed: number,
    private readonly plan: Plan,
  ) {
    this.chance = randomFrom(seed * 7919 + 17)
    this.worker = new Worker(seen, id, world, level, this.chance)
  }

  private get state() {
    return this.seen.state
  }

  private get self() {
    return this.worker.self
  }

  /** All that they do, for as long as anybody asks. */
  *plays(): Doing<never> {
    for (;;) {
      const { state, self } = this
      if (self.reads !== undefined) yield* this.read()
      else if (
        self.inBed !== undefined ||
        self.bitten ||
        state.playFrom === null
      )
        yield* this.wait()
      else if (this.mustTalk()) yield* this.talk()
      else if (this.isInUproar()) yield* this.cope()
      else if (this.worker.leftOpen().length > 0 && !this.isCalled())
        yield* this.worker.shutLeftOpen(() => this.isCalled())
      else {
        const chore = this.nextChore()
        if (chore) yield* this.see(chore)
        else yield* this.stand()
      }
    }
  }

  /** Whether something comes before all else, or before all that is urgent too. */
  private isCalled(isUrgent = false): boolean {
    const { bitten, reads } = this.self
    return (
      this.mustTalk() ||
      this.isInUproar() ||
      bitten !== undefined ||
      reads !== undefined ||
      (!isUrgent && this.callsOf(this.state).length > 0)
    )
  }

  private *wait(): Doing {
    yield NO_INPUT
  }

  private *see({ key, aim, isUrgent }: Chore): Doing {
    const isCalled = () => this.isCalled(isUrgent)
    const used = yield* this.worker.use(aim, isCalled, isUrgent)
    if (used === "stuck") {
      this.left.set(key, this.state.step + LEFT_FOR)
      yield NO_INPUT
    } else if (used === "over") yield NO_INPUT
    else if (used === "done" && !isUrgent) {
      const { from, to } = this.level.thinks
      yield* this.worker.pause(Math.round(from + this.chance() * (to - from)))
    }
  }

  // At the end of the day

  private *read(): Doing {
    const { world, state, id, self } = this
    const [closes] = askedOf(world, state, id)?.choices ?? []
    if (!closes) return yield* this.wait()
    const ware = pageOf(self) === "shop" ? this.nextWare() : undefined
    yield { ...NO_INPUT, choice: ware?.id ?? closes }
  }

  /** The next thing on their list, if there is money for it. */
  private nextWare(): Ware | undefined {
    const { buys, from } = this.plan
    const { state, self } = this
    const day = self.inBed ?? 0
    if (day < from) return undefined
    const isHad = (buy: Buy, i: number) => {
      if (buy === "repair") {
        const before = buys.slice(0, i).filter((each) => each === buy).length
        return Object.keys(state.reopensOn).length > before
      }
      if (Object.hasOwn(state.extras, buy))
        return hasExtraOn(state, buy as ExtraId, day + 1)
      const all: readonly string[] = [...state.innOwns, ...(self.owns ?? [])]
      return all.includes(buy)
    }
    const next = buys.find((buy, i) => !isHad(buy, i))
    return buyableFor(this.world, state, self, CONFIG).find(({ kind, id }) =>
      kind === "repair" ? next === "repair" : id === next,
    )
  }

  // Talking

  /** Whether they are in a talk that still wants something of them. */
  private mustTalk(): boolean {
    const { talk } = this.self
    return talk !== undefined && DIALOGUE[talk.line].choices.length > 0
  }

  private *talk(): Doing {
    const told = toldTo(this.world, this.state, this.id)
    if (!told || told.choices.length === 0) return yield* this.wait()
    yield* this.worker.pause(2 * this.level.reacts)
    const now = toldTo(this.world, this.state, this.id)
    if (!now || now.choices.length === 0) return
    yield { ...NO_INPUT, choice: this.answerTo(now.choices) }
  }

  private answerTo(choices: readonly ChoiceId[]): ChoiceId {
    const isMasterReady = this.readyRooms().includes(MASTER_BEDROOM)
    const { letsChoose } = this.level
    const wanted: readonly (ChoiceId | false)[] = [
      isMasterReady && letsChoose && "letThemChoose",
      isMasterReady && "offerMaster",
      ...(["offerRoom5", "offerRoom", "offerMaster"] as const),
      ...(["roomIsReady", "offerOther", "getItReady"] as const),
    ]
    const found = wanted.find((each) => each && choices.includes(each))
    return found || choices[0]
  }

  // When all goes wrong on the first day

  private mouseAbout() {
    return Object.values(this.state.mice).find(isLoose)
  }

  private isInUproar(): boolean {
    const { goose } = this.state
    if (isLooseGoose(goose) && goose.does !== "leaves") return true
    return (
      this.level.tidies &&
      this.mouseAbout() !== undefined &&
      !this.isLeft("mouse")
    )
  }

  private *cope(): Doing {
    const { state, seed } = this
    const { goose, pileUp } = state
    if (isLooseGoose(goose))
      return yield (this.level.tidies ? luresFrom(pileUp ?? 0) : runs)(
        ...([state, seed] as const),
      )
    const until = state.step + LEFT_FOR
    while (this.state.step < until) {
      const mouse = this.mouseAbout()
      if (!mouse || this.mustTalk() || isLooseGoose(this.state.goose)) return
      yield drives(this.state, mouse.place)
    }
    this.left.set("mouse", this.state.step + LEFT_FOR)
  }

  // What to do next

  private isLeft(key: string): boolean {
    return (this.left.get(key) ?? 0) > this.state.step
  }

  private nextChore(): Chore | undefined {
    const { state, level } = this
    const [call] = this.callsOf(state)
    if (call) return call
    const minute = minutesIntoDay(timeOf(state, CONFIG), CONFIG)
    const isLate = minute >= level.bedBy
    const ways: readonly (() => readonly Chore[])[] = [
      () => this.withHands(),
      () => this.wishes(),
      ...(isLate
        ? []
        : [
            () => this.coffee(minute),
            () => (level.mends === "everywhere" ? this.mendsHere() : []),
            () => this.rooms(),
            ...(level.tidies
              ? [() => this.strays(), () => this.housework(undefined)]
              : [() => this.strays((id) => this.isLackedBy(id))]),
            () => this.repairs(),
          ]),
      () => (isBedtime(state, CONFIG) ? this.bed() : []),
    ]
    for (const way of ways) {
      const found = way().find(({ key }) => !this.isLeft(key))
      if (found) return found
    }
    return undefined
  }

  /** What can't wait: the phone, whoever is at the desk, and the power. */
  private callsOf(state: GameState): readonly Chore[] {
    const all = [
      ...this.phone(state),
      ...this.desk(state),
      ...this.keys(state),
      ...this.troubles(state),
    ]
    return all
      .filter(({ key }) => !this.isLeft(key))
      .map((each) => ({ ...each, isUrgent: true }))
  }

  private phone({ phone: { rings } }: GameState): readonly Chore[] {
    const { phone } = this.world
    if (!rings || !phone) return []
    const { since } = rings
    if (!this.hears.has(since))
      this.hears.set(since, this.chance() * 100 < this.level.takesCalls)
    if (!this.hears.get(since)) return []
    const room = roomAt(this.world, middleOf(phone))
    return [
      {
        key: "phone",
        aim: {
          name: "the phone",
          find: ({ phone: { rings } }) => (rings ? { room, at: phone } : null),
          tap: ({ kind }) => kind === "answerPhone",
        },
      },
    ]
  }

  /** Whether a guest at the desk is still to be spoken to. */
  private wantsWord(state: GameState, guest: Guest): boolean {
    const { plan, answer, room } = guest
    if (!isAtFrontDesk(guest) || isTalkedTo(state.players, guest.id))
      return false
    if (plan === "complain" && answer === "given")
      return room !== null && wrongIn(this.world, state, room) === null
    return answer !== "given"
  }

  private talkAim(id: string, isSo: (guest: Guest) => boolean): Aim {
    return {
      name: `guest ${id}`,
      find: ({ guests, players }) => {
        const guest = guests.find((each) => each.id === id)
        const isBusy = players.some(
          (each) => each.id === this.id && each.talk?.guest === id,
        )
        if (!guest || isBusy || !isSo(guest)) return null
        const at = bodyOf(guest, CONFIG)
        return { room: roomAt(this.world, guest.place), at }
      },
      tap: (tap) => tap.kind === "talk" && tap.guest === id,
    }
  }

  private desk(state: GameState): readonly Chore[] {
    const word = state.guests
      .filter((guest) => this.wantsWord(state, guest))
      // Who checks out soon goes without.
      .toSorted(
        (one, other) =>
          Number(other.plan === "checkOut") - Number(one.plan === "checkOut"),
      )
    return word.map(({ id }) => ({
      key: `desk ${id}`,
      aim: this.talkAim(id, (guest) => this.wantsWord(this.state, guest)),
    }))
  }

  /** The rooms that somebody could have now and that are ready, the dearest first. */
  private readyRooms(state = this.state): readonly string[] {
    const { world } = this
    return roomsToGiveIn(world, state)
      .filter(
        (room) =>
          !isTaken(state.guests, room) &&
          !isReserved(world, state, room) &&
          wrongIn(world, state, room) === null,
      )
      .toSorted(
        (one, other) => CONFIG.roomPrices[other] - CONFIG.roomPrices[one],
      )
  }

  private hook(room: string, kind: "takeKey" | "returnKey"): Chore {
    const { keySlot } = this.world.guestRooms[room]
    return {
      key: `${kind} ${room}`,
      aim: {
        name: `the hook of ${room}`,
        find: ({ keys }) => {
          const isHeld = keyCarriedBy(keys, this.id) === room
          const isSo = kind === "takeKey" ? keys[room] === "rack" : isHeld
          return isSo ? { room: keySlot.room, at: keySlot } : null
        },
        tap: (tap) => tap.kind === kind && tap.room === room,
      },
    }
  }

  /** Keys to fetch, to give or to hang up again. */
  private keys(state: GameState): readonly Chore[] {
    const { world } = this
    const held = keyCarriedBy(state.keys, this.id)
    if (isKeyWanted(state, CONFIG)) {
      if (held === undefined) return [this.hook(MASTER_BEDROOM, "takeKey")]
      const place = waitsAt(world, state, CONFIG)
      if (held === MASTER_BEDROOM) {
        if (!place) return []
        const at = bodyOf({ place }, CONFIG)
        return [
          {
            key: VISITOR,
            aim: {
              name: VISITOR,
              find: (now) =>
                waitsAt(world, now, CONFIG)
                  ? { room: roomAt(world, place), at }
                  : null,
              tap: (tap) => tap.kind === "talk" && tap.guest === VISITOR,
            },
          },
        ]
      }
    }
    const waiting = state.guests.filter(
      ({ plan, answer }) => plan === "wait" && answer === "given",
    )
    const [first] = waiting
    const ready = this.readyRooms(state)
    if (held !== undefined) {
      const chosen = waiting.find(
        ({ asked }) => asked && held === MASTER_BEDROOM,
      )
      const guest = chosen ?? first
      if (!guest || !ready.includes(held)) return [this.hook(held, "returnKey")]
      const { id } = guest
      const isWaiting = ({ plan }: Guest) => plan === "wait"
      return [{ key: `give ${id}`, aim: this.talkAim(id, isWaiting) }]
    }
    return first && ready.length > 0 ? [this.hook(ready[0], "takeKey")] : []
  }

  /** The power that is out, and the front door that the wind has blown open. */
  private troubles(state: GameState): readonly Chore[] {
    const { world } = this
    const { fuseBox } = world
    const door = frontDoorOf(world)
    const isWindy = state.wind !== null && state.wind.over === undefined
    const lobby = roomAt(world, world.desk)
    return [
      ...(fuseBox && isPowerOut(state)
        ? [
            this.job(
              roomAt(world, middleOf(fuseBox)),
              ({ type }) => type === "fuses",
              "fuses",
            ),
          ]
        : []),
      ...(door && isWindy && state.doors[door.id]
        ? [
            {
              key: "wind",
              aim: {
                name: "the front door",
                find: ({ doors, wind }: GameState) =>
                  doors[door.id] && wind && wind.over === undefined
                    ? { room: lobby, at: door }
                    : null,
                tap: (tap) =>
                  tap.kind === "door" && tap.door === door.id && !tap.opens,
                reach: CONFIG.closeReach,
              } satisfies Aim,
            },
          ]
        : []),
    ]
  }

  /** A job of a room, to hold E for. */
  private job(room: string, isIt: (job: Job) => boolean, key: string): Chore {
    return {
      key,
      aim: {
        name: key,
        find: (state) => {
          const at = jobsIn(this.world, state, room, CONFIG).find(isIt)
          return at ? { room, at } : null
        },
        hold: isIt,
      },
    }
  }

  // What guests have called for

  /** Who wants something, the longest first, in rooms that one gets into. */
  private wanting(what?: Want) {
    return this.state.guests
      .flatMap(({ room, wants }) =>
        room !== null && wants && (!what || wants.what === what)
          ? [{ room, ...wants }]
          : [],
      )
      .toSorted((one, other) => one.since - other.since)
  }

  /** To bring something in hand to whoever wants it in a room. */
  private bring(room: string, what: "towel" | "coffee"): Chore {
    const kinds: readonly string[] = [
      ...(what === "towel"
        ? ["giveTowel", "leaveTowel"]
        : ["giveCoffee", "leaveCoffee"]),
    ]
    return {
      key: `bring ${what} ${room}`,
      aim: {
        name: `${what} for ${room}`,
        find: (state) => {
          const { up, bed } = wantingIn(this.world, state, room, what)
          const awake = up.find((guest) => !isInBed(guest))
          const at: Rect | undefined = awake ? bodyOf(awake, CONFIG) : bed
          return at ? { room, at } : null
        },
        tap: ({ kind }) => kinds.includes(kind),
      },
    }
  }

  private wishes(): readonly Chore[] {
    const { world, state } = this
    return this.wanting().flatMap(({ room, what }): Chore[] => {
      switch (what) {
        case "toilet": {
          const id = toiletIdOf(room)
          const { bathroom } = world.guestRooms[room]
          return bathroom && toiletOf(world, room)
            ? [this.job(bathroom, (job) => job.id === id, id)]
            : []
        }
        case "towel":
          return state.laundry.towels > 0 ? [this.fromShelf("takeTowel")] : []
        case "coffee":
          return [this.pour()]
      }
    })
  }

  private fromShelf(kind: "takeTowel"): Chore {
    const { rooms } = this.world
    const [room, shelf] = Object.keys(rooms).flatMap((each) =>
      rooms[each].furniture
        .filter((piece) => piece.kind === "towels")
        .map((piece) => [each, piece] as const),
    )[0]
    return {
      key: kind,
      aim: {
        name: "the shelf with towels",
        find: ({ laundry }) =>
          laundry.towels > 0 ? { room, at: shelf } : null,
        tap: (tap) => tap.kind === kind,
      },
    }
  }

  /** The coffee machine, with the room that it is in. */
  private machine() {
    const { rooms, coffee } = this.world
    return Object.keys(rooms).flatMap((room) =>
      rooms[room].fixtures
        .filter(({ id }) => id === coffee?.machine)
        .map((at) => ({ room, at })),
    )[0]
  }

  private makeCoffee(): Chore {
    const { room, at } = this.machine()
    return this.job(room, ({ id }) => id === at.id, "make coffee")
  }

  private pour(): Chore {
    const machine = this.machine()
    if (!this.state.fixtures[machine.at.id].done) return this.makeCoffee()
    return {
      key: "pour",
      aim: {
        name: "a cup of coffee",
        find: ({ fixtures }) => (fixtures[machine.at.id].done ? machine : null),
        tap: ({ kind }) => kind === "pourCoffee",
      },
    }
  }

  private coffee(minute: number): readonly Chore[] {
    const { at } = this.machine()
    const isTime = minute >= DAY_BEGINS && minute < this.level.coffeeUntil
    return isTime && !this.state.fixtures[at.id].done ? [this.makeCoffee()] : []
  }

  // The rooms

  /** What is to be done with what they have in hand. */
  private withHands(): readonly Chore[] {
    const { world, state, id } = this
    const all = allCarriedBy(state, id)
    if (all.length === 0) return []
    const [towel] = hasTowel(state, id) ? this.wanting("towel") : []
    if (towel) return [this.bring(towel.room, "towel")]
    const [coffee] = hasCup(state, id) ? this.wanting("coffee") : []
    if (coffee) return [this.bring(coffee.room, "coffee")]
    // They hold E for it with their hands full, too.
    const toilets = this.wishes().filter(({ aim }) => aim.hold)
    const own = Object.hasOwn(state.litter, all[0])
      ? thingOf(world, all[0]).room
      : this.own
    return [
      ...toilets,
      ...this.housework(own),
      {
        key: "put down",
        aim: {
          name: "the floor",
          find: (now) =>
            allCarriedBy(now, id).length > 0
              ? {
                  room: roomAt(world, this.self.place),
                  at: { ...this.self.place, width: 0, height: 0 },
                }
              : null,
          tap: ({ kind }) => kind === "putDown",
        },
      },
    ]
  }

  private rooms(): readonly Chore[] {
    const { world, state, id } = this
    const theirs = asSally(state, id)
    const isTheirs = (room: string) => isTaken(state.guests, room)
    const canDo = (room: string) =>
      isToMakeUp(world, state, room) &&
      (this.level.makesUpForGuests || !isTheirs(room)) &&
      canGoOnIn(world, theirs, room, CONFIG)
    if (this.own === undefined || !canDo(this.own)) this.own = undefined
    const waits = state.guests.some(({ plan }) => plan === "wait")
    // Those first that somebody could have at once
    const rank = (room: string) =>
      isTheirs(room) ? 2 : isReserved(world, state, room) ? 1 : 0
    const all = Object.keys(world.guestRooms)
      .filter(canDo)
      .toSorted((one, other) => rank(one) - rank(other))
    // What they have begun goes first, unless somebody waits for another.
    if (this.own === undefined || (waits && isTheirs(this.own)))
      [this.own] = all
    const first = this.own === undefined ? [] : [this.own]
    return [...first, ...all.filter((room) => room !== this.own)].flatMap(
      (room) => this.housework(room),
    )
  }

  /** What Sally would do next about a room, or about mud and laundry. */
  private housework(own: string | undefined): readonly Chore[] {
    const taskIn = (state: GameState) =>
      taskOf(this.world, asSally(state, this.id), own, CONFIG)
    const task = taskIn(this.state)
    if (!task) return []
    const isSame = (other: Task | undefined) =>
      other?.id === task.id && other.room === task.room
    const { id, kind, room } = task
    // Beside a machine it would be in the way of all that is there.
    const isLeft = id.startsWith("by-")
    const at = isLeft ? clearSpotIn(this.world, room) : task.at
    const find: Aim["find"] = (state) =>
      isSame(taskIn(state)) ? { room, at } : null
    const key = `${kind} ${id} ${room}`
    if (kind === "makeBed" || kind === "mop")
      return [{ key, aim: { name: key, find, hold: (job) => job.id === id } }]
    const isIt: Aim["tap"] = (tap) => {
      if (kind === "pickUp") return tap.kind === "pickUp" && tap.id === id
      if (isLeft) return tap.kind === "putDown"
      if (id.startsWith("bin-")) return tap.kind === "takeOut"
      return tap.kind === id || PLACED.some((each) => each === tap.kind)
    }
    const reach = isLeft ? { reach: CONFIG.playerSpeed } : {}
    return [{ key, aim: { name: key, find, tap: isIt, ...reach } }]
  }

  /** Things that lie about where no guest lives. */
  private strays(isIt: (id: string) => boolean = () => true): readonly Chore[] {
    const { world, state } = this
    return Object.keys(world.rooms)
      .filter((room) => suiteOf(world, room) === undefined)
      .flatMap((room) =>
        litterIn(world, state, room, CONFIG)
          .filter(
            ({ id }) =>
              isIt(id) &&
              // Those wait for a machine there.
              (!this.isCloset(room) ||
                !(
                  Object.hasOwn(state.linen, id) ||
                  Object.hasOwn(state.towels, id)
                )),
          )
          .map(({ id }) => ({
            key: `stray ${id}`,
            aim: {
              name: id,
              find: (now: GameState) => {
                const at = litterIn(world, now, room, CONFIG).find(
                  (thing) => thing.id === id,
                )
                return at ? { room, at } : null
              },
              tap: (tap) => tap.kind === "pickUp" && tap.id === id,
            } satisfies Aim,
          })),
      )
  }

  /** Whether it is of a room that nobody can have for as long as it lies there. */
  private isLackedBy(id: string): boolean {
    const { world, state } = this
    if (!Object.hasOwn(state.litter, id)) return false
    const { room } = thingOf(world, id)
    return canBeGiven(world, state, room) && !isTaken(state.guests, room)
  }

  private isCloset(room: string): boolean {
    return this.world.rooms[room].furniture.some(
      ({ kind }) => kind === "washer",
    )
  }

  /** The same in the guest room that they are in, while nobody waits for it. */
  private mendsHere(): readonly Chore[] {
    const { world, state } = this
    const own = suiteOf(world, roomAt(world, this.self.place))
    if (own === undefined) return []
    const isWaitedFor = state.guests.some(({ plan }) => plan === "wait")
    return isWaitedFor
      ? []
      : this.repairs((room) => suiteOf(world, room) === own)
  }

  /** Cobwebs and floorboards where guests get, the nearest first. */
  private repairs(
    isIn: (room: string) => boolean = () => true,
  ): readonly Chore[] {
    const { world, state, level, self } = this
    if (level.mends === "nowhere") return []
    const { desk, guestRooms } = world
    const lobby = roomAt(world, desk)
    const others = [
      lobby,
      roomAt(world, guestRooms[MASTER_BEDROOM].hallwayEntrance),
    ]
    const rooms = [
      ...Object.keys(guestRooms).flatMap((own) =>
        !canBeGiven(world, state, own) || isGuestIn(world, state, own)
          ? []
          : [
              own,
              ...(guestRooms[own].bathroom ? [guestRooms[own].bathroom] : []),
            ],
      ),
      ...(level.mends === "everywhere" ? others : []),
    ]
    const here = roomAt(world, self.place)
    const all = rooms.filter(isIn).flatMap((room) =>
      jobsIn(world, state, room, CONFIG)
        .filter(isChore)
        .map((job) => ({
          ...{ room, job },
          far:
            Math.sqrt(distanceSquared(self.place, middleOf(job))) +
            (room === here ? 0 : 15 * CONFIG.unitsPerTile) +
            // Guests are in their rooms for longest.
            (suiteOf(world, room) ? 0 : 100 * CONFIG.unitsPerTile),
        })),
    )
    return all
      .toSorted((one, other) => one.far - other.far)
      .slice(0, 5)
      .map(({ room, job }) => this.job(room, ({ id }) => id === job.id, job.id))
  }

  private bed(): readonly Chore[] {
    const { world, state } = this
    const { playerStarts } = world
    const room = roomAt(world, playerStarts[0])
    return freeBedIn(world, state, room)
      ? [
          {
            key: "go to bed",
            aim: {
              name: "bed",
              find: (now) => {
                const at = freeBedIn(world, now, room)
                return at && this.self.inBed === undefined ? { room, at } : null
              },
              tap: ({ kind }) => kind === "goToBed",
            },
          },
        ]
      : []
  }

  /** With nothing to do they wait behind the desk. */
  private *stand(): Doing {
    const { counter } = this.world
    const { reacts } = this.level
    if (!counter) return yield* this.worker.pause(reacts)
    yield* this.worker.goInto(counter.room, counter.behind, () =>
      this.isCalled(),
    )
    yield* this.worker.pause(reacts)
  }
}

/** All that such a player does in a game, a step at a time, from what `seen` has by then. */
export const playerWith = (
  seen: Seen,
  id: string,
  world: World,
  level: Level,
  seed: number,
  plan: Plan,
): Doing<never> => new Head(seen, id, world, level, seed, plan).plays()
