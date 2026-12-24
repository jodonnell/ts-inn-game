import { openedAt } from "@/src/sim/wind"
import type { Frame } from "@/src/render/frame"
import { isBellRung } from "@/src/session/bell"
import { ceremonyAt, type Revealed } from "@/src/sim/ceremony"
import { moneyOf, mortgageOf, wagesOf } from "@/src/sim/money"
import { buyableFor, hasItem, itemsIn } from "@/src/sim/shop"
import { dayReportOf, pageOf, type DayReport } from "@/src/sim/report"
import { freeBedIn, isBedtime, isNight } from "@/src/sim/bedtime"
import { clockAt, playStepAt, stepsIn, type Clock } from "@/src/sim/clock"
import { CONFIG, type Config, type ItemId } from "@/src/sim/config"
import { doorTowards, roomsInView, shutDoorBetween } from "@/src/sim/doors"
import { canChat } from "@/src/sim/grumbling"
import { SALLY } from "@/src/sim/housework"
import { interactionsOf, type TapTarget } from "@/src/sim/interaction"
import { jobsIn, type Job } from "@/src/sim/jobs"
import type { Machine, Shelf } from "@/src/sim/laundry"
import { litterIn, type TidiedInto } from "@/src/sim/litter"
import { billOf } from "@/src/sim/checkingOut"
import { sceneAt, sceneTexts } from "@/src/sim/scene"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { keyToGive, OFFERS, toldTo, type Told } from "@/src/sim/talking"
import {
  DIALOGUE,
  MASTER_BEDROOM,
  type LineId,
  type SaidId,
} from "@/src/sim/dialogue"
import {
  endingAt,
  isCutToBlack,
  isFrom,
  isLookingOn,
  TITLE,
} from "@/src/sim/ending"
import { watchedAt } from "@/src/sim/lookingOut"
import { hasTheirKey } from "@/src/sim/visit"
import { sighOf } from "@/src/sim/morningAfter"
import {
  frontDoorOf,
  saidByVisitor,
  VISITOR,
  visitorAt,
} from "@/src/sim/visitor"
import {
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import type { Pictures } from "./pictures"
import type {
  AboutGuest,
  CheckedOut,
  OtherRoom,
  RoomName,
  TapHint,
  TextId,
  Undone,
} from "./words"
import { isSaidBy } from "@/src/sim/speech"
import { heardAt } from "@/src/sim/hearing"
import { keptRoomOf } from "@/src/sim/freeRooms"
import { isNewAtDesk } from "@/src/sim/standing"

/** Someone in the inn. */
export type Person = Readonly<{
  kind: "player" | "guest" | "maid"
  id: string
}>

const SALLY_THERE = { kind: "maid", id: SALLY } as const
/** Who has reserved a room: see visitor.ts. */
const VISITOR_THERE = { kind: "visitor", id: VISITOR } as const

/** Where someone is, or nowhere if they aren't in the game or at the inn. */
export const placeOf = (
  { players, guests, maid }: GameState,
  { kind, id }: Person,
): Place | undefined =>
  kind === "maid"
    ? maid.here?.place
    : (kind === "player" ? players : guests).find((each) => each.id === id)
        ?.place

/** A job that has had some work. How much of it changes all the time. */
export type StartedJob = Omit<Job, "work"> &
  Readonly<{
    /** Otherwise the work is slowly being lost. */
    isWorkedOn: boolean
  }>

/**
 * - on: nobody has asked to skip it
 * - waiting: this player has asked, and waits for the others
 * - waitedFor: someone else has asked, and waits for this player
 */
export type SceneHud = "on" | "waiting" | "waitedFor"

const sceneFor = (
  { players, playFrom }: GameState,
  viewer: Player,
): SceneHud | null => {
  if (playFrom !== null) return null
  if (viewer.skips) return "waiting"
  return players.some(({ skips }) => skips) ? "waitedFor" : "on"
}

/** How long the manager's shout stays, from when it is heard: to read it twice. */
const SHOUT_SECONDS = 2.6

const isShouting = (state: GameState, config: Config) => {
  const now = sceneAt(state, 0, config)
  if (now?.part === "shout") return true
  // It stays a little into the next part.
  const { steps } = config.scene
  return (
    now?.part === "texts" &&
    now.seconds + steps.shout / config.stepsPerSecond < SHOUT_SECONDS
  )
}

/** The texts of the staff in the order they come. */
const TEXT_IDS: readonly TextId[] = ["sick"]

export type TextsHud = Readonly<{
  /** Those that are there. */
  come: readonly TextId[]
  /** They fade out, as the manager gets up. */
  isLeaving: boolean
}>

/** How long they still are there to fade: a little longer than ui.css takes. */
const LEAVING_SECONDS = 0.35

const textsFor = (state: GameState, config: Config): TextsHud | null => {
  const now = sceneAt(state, 0, config)
  if (!now) return null
  const isLeaving = now.part === "getUp"
  if (isLeaving && now.seconds > LEAVING_SECONDS) return null
  const at = sceneTexts(config)
  const come = TEXT_IDS.filter((_, i) => at[i] <= state.step)
  return come.length > 0 ? { come, isLeaving } : null
}

/** What a guest tells a player, and all there is to say about it. */
export type ToldHud = Told &
  Readonly<{
    about: AboutGuest
    other: OtherRoom | null
    /** The phone that the guest is on, unless they are there. */
    phone?: Rect
    /** Where they stand, if they are no guest. */
    at?: Place
  }>

/** What the words of somebody say of them who has no room and no bill of their own. */
const ABOUT_NOBODY: AboutGuest = { bill: 0, wrong: null, room: "" }

/** What a guest's words say of them. */
const aboutOf = (
  { guestRooms }: World,
  guest: Guest,
  config: Config,
): AboutGuest => ({
  bill: billOf(guest, config),
  wrong: guest.wrong,
  room: guest.room === null ? "" : guestRooms[guest.room].keySlot.label,
})

/** The phone at the front desk, if a line comes out of it. */
const phoneOf = ({ phone }: World, line: LineId) =>
  phone && DIALOGUE[line].isByPhone ? { phone: areaOf(phone) } : {}

/**
 * What someone says over their head, since the step it began: a line of a
 * guest, or the answer a player gave, or something kind they said.
 */
export type SaidHud = Readonly<{
  by: Person | typeof VISITOR_THERE
  since: number
  /** Where they stand who say it, if they are nobody of the inn. */
  at?: Place
  /** It is heard from wherever one is, as the picture has gone there. */
  isLoud?: true
  /** The shut door that it is heard through, if it is shouted behind one. */
  door?: Rect
  /** The phone that it comes out of, if who says it is on the phone. */
  phone?: Rect
}> &
  (
    | Readonly<{ line: LineId; about: AboutGuest }>
    | Readonly<{ choice: SaidId; other: OtherRoom | null }>
  )

/** For how many steps the word for a bite is there. */
const CHOMP_STEPS = 16

const chompedIn = (
  world: World,
  { players, guests }: GameState,
  inView: readonly string[],
  { goose: { yelpSteps } }: Config,
): Person[] => {
  const isSeen = ({ place }: Player | Guest) =>
    inView.includes(roomAt(world, place))
  return [
    ...players
      .filter(({ bitten }) => bitten && yelpSteps - bitten.left < CHOMP_STEPS)
      .filter(isSeen)
      .map(({ id }) => ({ kind: "player" as const, id })),
    ...guests
      .filter(({ bitten }) => bitten && bitten.steps < CHOMP_STEPS)
      .filter(isSeen)
      .map(({ id }) => ({ kind: "guest" as const, id })),
  ]
}

/** For how many steps the bang is there. */
const BANG_STEPS = 24

/** The front door, just as the wind throws it open. */
const bangedIn = (
  world: World,
  state: GameState,
  inView: readonly string[],
): Rect | null => {
  const opened = openedAt(state)
  const isNow = opened !== null && state.step - opened < BANG_STEPS
  const isSeen = inView.includes(roomAt(world, world.desk))
  return (isNow && isSeen && frontDoorOf(world)) || null
}

/** A room that is offered to a guest, by its name. */
const offered = (
  world: World,
  room: string | null | undefined,
  { roomPrices }: Config,
): OtherRoom | null =>
  room
    ? { room: world.guestRooms[room].keySlot.label, price: roomPrices[room] }
    : null

const toldFor = (
  world: World,
  state: GameState,
  viewer: Player,
  config: Config,
): ToldHud | null => {
  const told = toldTo(world, state, viewer.id, config)
  if (told && viewer.talk?.guest === VISITOR) {
    const at = visitorAt(world, state, config)?.place
    return at ? { ...told, about: ABOUT_NOBODY, other: null, at } : null
  }
  const guest = state.guests.find(({ id }) => id === viewer.talk?.guest)
  if (!told || !guest) return null
  const rooms = told.choices.map((id) => OFFERS[id]?.(world, state))
  return {
    ...told,
    ...phoneOf(world, told.line),
    about: aboutOf(world, guest, config),
    other: offered(world, rooms.find(Boolean), config),
  }
}

const lineOf = ({ line, since }: NonNullable<Player["talk"]>) => ({
  line,
  since,
})

/**
 * What a player and the guest they talk to say, over their heads, for whoever
 * is in a room in view. On the phone, what the guest says is over that. A guest's reply
 * to an answer is said from when it begins, once the answer has been said. A room
 * that was offered is still the one named if somebody else gets it meanwhile.
 */
const saidBy = (
  world: World,
  state: GameState,
  { id, place, talk, said: answered, inBed }: Player,
  inView: readonly string[],
  config: Config,
): SaidHud[] => {
  const isVisitor = talk?.guest === VISITOR
  const at = isVisitor ? visitorAt(world, state, config)?.place : undefined
  const guest = state.guests.find((each) => each.id === talk?.guest)
  const about = at ? ABOUT_NOBODY : guest && aboutOf(world, guest, config)
  const onPhone = talk && phoneOf(world, talk.line)
  const from = onPhone?.phone ? middleOf(onPhone.phone) : (at ?? guest?.place)
  const theirs: SaidHud[] =
    talk &&
    talk.since <= state.step &&
    about &&
    from &&
    inView.includes(roomAt(world, from))
      ? [
          {
            by: at ? VISITOR_THERE : { kind: "guest", id: talk.guest },
            ...{ ...lineOf(talk), ...onPhone, ...(at && { at }), about },
          },
        ]
      : []
  const sigh = talk || inBed !== undefined ? null : sighOf(world, state, config)
  const sighs = sigh !== null && sigh.says <= state.step
  const said =
    answered ??
    (sighs ? { choice: "neverAgain" as const, since: sigh.says } : undefined)
  if (!said || !inView.includes(roomAt(world, place))) return theirs
  const { choice, since } = said
  const room = answered?.room
  const other = offered(world, room, config)
  return [...theirs, { by: { kind: "player", id }, choice, since, other }]
}

/** The door of a room that is first on the way to another. */
const firstDoorTo = (world: World, here: string, there: string) => {
  const first = doorTowards(world, here, [there])
  return world.rooms[here].doors.find(({ id }) => id === first)
}

/**
 * What a guest says with nobody talking to them, until it has been said: in a
 * room in view, or shouted or sung so that the viewer hears it through a shut door.
 */
const calledBy = (
  world: World,
  state: GameState,
  guest: Guest,
  viewer: Player,
  inView: readonly string[],
  config: Config,
): SaidHud[] => {
  const { id, says, place } = guest
  if (!says || isSaidBy(says, state.step, config)) return []
  const said: SaidHud = {
    by: { kind: "guest", id },
    ...says,
    about: aboutOf(world, guest, config),
  }
  const [here, there] = [viewer.place, place].map((at) => roomAt(world, at))
  if (inView.includes(there)) return [said]
  const { doors } = state
  const { sung, isShouted } = DIALOGUE[says.line]
  // These come from further away, by the first door on the way.
  const door =
    sung || isShouted === "everywhere"
      ? firstDoorTo(world, here, there)
      : shutDoorBetween(world, doors, here, there)
  const heard = heardAt(world, doors, viewer.place, place, config, says.line)
  return door && heard > 0 ? [{ ...said, door: areaOf(door) }] : []
}

/** So many tiles along the hallway are in the picture, to both sides. */
const CRIES_WITHIN = 9

/** What guests cry at the children, for all who look on, and nothing else. */
const criedIn = (
  world: World,
  state: GameState,
  inView: readonly string[],
  config: Config,
): SaidHud[] => {
  const watched = watchedAt(world, state, 0, false, config)
  /** Whether that is in the picture, once it has gone down the hallway. */
  const isShown = ({ x }: Place) =>
    !watched || Math.abs(x - watched.x) < CRIES_WITHIN * config.unitsPerTile
  return state.guests.flatMap(({ id, says, place, ...guest }) => {
    const isCry =
      says &&
      endingAt(state, 0, config)?.part === "children" &&
      isShown(place) &&
      inView.includes(roomAt(world, place))
    if (!isCry) return []
    const about = aboutOf(world, { ...guest, id, place }, config)
    return [{ by: { kind: "guest", id }, ...says, about, isLoud: true }]
  })
}

/** What Sally grumbles to a player, for whoever is in a room in view. */
const grumbledBy = (
  world: World,
  { maid, step }: GameState,
  inView: readonly string[],
  config: Config,
): SaidHud[] => {
  const { place, says } = maid.here ?? {}
  if (!place || !says || step < says.since || isSaidBy(says, step, config))
    return []
  // She speaks of no room or bill of her own.
  const about = ABOUT_NOBODY
  return inView.includes(roomAt(world, place))
    ? [{ by: SALLY_THERE, ...says, about }]
    : []
}

/** What the one says who has reserved a room, for whoever is in a room in view. */
const askedFor = (
  world: World,
  state: GameState,
  inView: readonly string[],
  config: Config,
): SaidHud[] => {
  const at = visitorAt(world, state, config)?.place
  const says = saidByVisitor(world, state, config)
  if (!at || !says || isSaidBy(says, state.step, config)) return []
  const about = ABOUT_NOBODY
  return inView.includes(roomAt(world, at))
    ? [{ by: VISITOR_THERE, ...says, at, about }]
    : []
}

/** How long the news stays that a guest has checked out. */
const CHECKED_OUT_SECONDS = 6

const checkedOutFor = (
  { guestRooms }: World,
  { payments, step }: GameState,
  { stepsPerSecond }: Config,
): CheckedOut[] =>
  payments
    .filter(
      ({ paidAt }) => step < paidAt + CHECKED_OUT_SECONDS * stepsPerSecond,
    )
    .map(({ room, amount, stars }) => ({
      ...{ room: guestRooms[room].keySlot.label, amount, stars },
    }))

/** The rooms of those who wait at the desk to check out, but for who sees them there. */
const checkingOutFor = (
  world: World,
  { guests }: GameState,
  inView: readonly string[],
): string[] =>
  guests.flatMap(({ plan, room, place }) =>
    plan === "checkOut" &&
    room !== null &&
    !inView.includes(roomAt(world, place))
      ? [world.guestRooms[room].keySlot.label]
      : [],
  )

/** What is left undone, with each room by what it is called. */
const namedIn = (
  { guestRooms }: World,
  { undone, binsLeft }: Pick<DayReport, "undone" | "binsLeft">,
  { roomPrices }: Config,
) => {
  const nameOf = (room: string): RoomName => ({
    room: guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
  })
  return {
    undone: undone.map((room) => ({
      ...nameOf(room),
      price: roomPrices[room],
    })),
    binsLeft: binsLeft.map(nameOf),
  }
}

/** The report on the day, with each room by what it is called. */
export type ReportHud = Pick<DayReport, "taken" | "takenInAll"> &
  Readonly<{
    checkedOut: readonly (CheckedOut &
      Pick<DayReport["checkedOut"][number], "reasons">)[]
    undone: readonly Undone[]
    binsLeft: readonly RoomName[]
    /** What of it is revealed so far. */
    revealed: Revealed
  }>

const reportFor = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): ReportHud | null => {
  const { reads, inBed } = player
  if (reads === undefined || inBed === undefined) return null
  if (pageOf(player) !== "report") return null
  const report = dayReportOf(world, state, inBed, config)
  return {
    ...{ ...report, ...namedIn(world, report, config) },
    revealed: ceremonyAt(report.checkedOut, reads, config),
    checkedOut: report.checkedOut.map((each) => ({
      ...{ ...each, room: world.guestRooms[each.room].keySlot.label },
    })),
  }
}

/** What the inn costs on an evening, and what there is to pay it with. */
export type MortgageHud = Readonly<{
  /** For that day, for the inn and for Sally, and what is left from those before it. */
  mortgage: number
  wages: number
  before: number
  /** All of that, how much of it is paid now, and what is left then. */
  due: number
  pays: number
  left: number
  money: number
  canClose: boolean
}>

const mortgageFor = (
  state: GameState,
  player: Player,
  config: Config,
): MortgageHud | null => {
  if (pageOf(player) !== "mortgage") return null
  const day = player.inBed ?? 0
  const mortgage = mortgageOf(state, day, config)
  const wages = wagesOf(state, day, config)
  return {
    ...{ mortgage: mortgage.today, wages: wages.today },
    before: mortgage.before + wages.before,
    due: mortgage.due + wages.due,
    pays: mortgage.pays + wages.pays,
    left: mortgage.left + wages.left,
    ...{ money: moneyOf(state), canClose: player.reads === 0 },
  }
}

/** Something in the shop. */
export type ItemHud = Readonly<{
  id: ItemId
  price: number
  isOwned: boolean
  /** How much more money it takes to buy it. */
  missing: number
  canBuy: boolean
}>

export type ShopHud = Readonly<{
  money: number
  items: readonly ItemHud[]
  canClose: boolean
}>

const shopFor = (
  state: GameState,
  player: Player,
  config: Config,
): ShopHud | null => {
  if (pageOf(player) !== "shop") return null
  const money = moneyOf(state)
  const canClose = player.reads === 0
  const buyable = buyableFor(state, player, config)
  const items = itemsIn(config).map((id): ItemHud => {
    const { price } = config.shop[id]
    const isOwned = hasItem(player, id)
    return {
      ...{ id, price, isOwned },
      missing: isOwned ? 0 : Math.max(0, price - money),
      canBuy: canClose && buyable.includes(id),
    }
  })
  return { money, items, canClose }
}

/**
 * - reading: they have the report on the day open, or what comes after it
 * - waiting: they are in bed, and somebody else isn't
 * - night: everybody is, and it goes by
 */
export type InBedHud = "reading" | "waiting" | "night"

const inBedFor = (
  state: GameState,
  { inBed, reads }: Player,
): InBedHud | null => {
  if (inBed === undefined) return null
  if (reads !== undefined) return "reading"
  return isNight(state) ? "night" : "waiting"
}

/** For how many minutes of the clock they are told that they can go to bed: 9 seconds. */
const TELLS_BEDTIME = 15

/** Whether one could go to bed since just now. */
const isLateNow = (state: GameState, config: Config) => {
  const before = { ...state, step: state.step - stepsIn(TELLS_BEDTIME, config) }
  return (
    state.playFrom !== null &&
    isBedtime(state, config) &&
    !isBedtime(before, config)
  )
}

/** What is shown over the inn in the ending of the first day: nothing but its title. */
export type EndingHud = Readonly<{
  /** How many words of it have come, or null before the cut to black. */
  title: number | null
}>

const endingFor = (state: GameState, config: Config): EndingHud | null => {
  if (!isLookingOn(state, config)) return null
  if (!isCutToBlack(state, config)) return { title: null }
  const now = endingAt(state, 0, config)
  return { title: TITLE.filter(({ part }) => isFrom(now, part)).length }
}

/** Something that E would act on, which is marked where it is. */
export type Mark =
  | Readonly<{ kind: "guest" | "maid"; id: string }>
  /** Who has reserved a room, and where they stand. */
  | Readonly<{ kind: "visitor"; id: string; at: Place }>
  | Readonly<{
      kind:
        | "door"
        | "hook"
        | "litter"
        | "bin"
        | "can"
        | "rail"
        | "phone"
        | Shelf
        | Machine
        | TidiedInto
        | Job["type"]
      id: string
      area: Rect
    }>

const areaOf = ({ x, y, width, height }: Rect): Rect => ({
  x,
  y,
  width,
  height,
})

/**
 * What a tap would act on, if it is anything but what they hold. A guest to say
 * something kind to isn't marked, or a light would come on over all who pass by.
 */
const tapMarkOf = (
  world: World,
  state: GameState,
  player: Player,
  tap: TapTarget,
): Mark | null => {
  const room = roomAt(world, player.place)
  const here = world.rooms[room]
  switch (tap.kind) {
    case "putDown":
    case "greet":
    case "calm":
      return null
    case "putBack":
    case "leaveCoffee":
    case "leaveTowel":
    case "stripBed":
    case "needsLinen": {
      const bed = here.fixtures.find(({ id }) => id === tap.bed)!
      return { kind: "bed", id: bed.id, area: areaOf(bed) }
    }
    case "throwAway":
    case "binFull":
    case "takeOut":
      return {
        ...{ kind: "bin", id: tap.room },
        area: areaOf(world.rooms[tap.room].bin!),
      }
    case "putInCan":
    case "canFull":
    case "emptyCan":
      return { kind: "can", id: room, area: areaOf(here.can!) }
    case "dump":
      return { kind: "bin", id: room, area: areaOf(here.dumpster!) }
    case "tidyAway": {
      const piece = here.furniture.find(({ kind }) => kind === tap.into)!
      return { kind: tap.into, id: room, area: areaOf(piece) }
    }
    case "hangBack":
    case "takeUsedTowels":
    case "hangTowels":
    case "needsTowels":
      return { kind: "rail", id: room, area: areaOf(here.rail!) }
    // The light would shine through what is said.
    case "chat":
      return canChat(state, player, CONFIG) ? SALLY_THERE : null
    case "talk": {
      const at = visitorAt(world, state, CONFIG)?.place
      if (tap.guest === VISITOR) return at ? { ...VISITOR_THERE, at } : null
      return { kind: "guest", id: tap.guest }
    }
    case "hush":
    case "giveTowel":
    case "giveCoffee":
      return { kind: "guest", id: tap.guest }
    case "takeTowel":
    case "returnTowel":
    case "takeLinen":
    case "shelveLinen":
    case "notClean":
    case "noneClean": {
      const isTowels = tap.kind === "takeTowel" || tap.kind === "returnTowel"
      const shelf = "shelf" in tap ? tap.shelf : isTowels ? "towels" : "linens"
      const piece = here.furniture.find(({ kind }) => kind === shelf)!
      return { kind: shelf, id: room, area: areaOf(piece) }
    }
    case "washLinen":
    case "swapWash":
    case "takeWash":
    case "dryLinen":
    case "swapDry":
    case "takeDry": {
      const { machine } = tap
      const piece = here.furniture.find(({ kind }) => kind === machine)!
      return { kind: machine, id: room, area: areaOf(piece) }
    }
    case "pourCoffee":
    case "returnCup": {
      const id = world.coffee!.machine
      const machine = here.fixtures.find((fixture) => fixture.id === id)!
      return { kind: "coffee", id, area: areaOf(machine) }
    }
    case "goToBed": {
      const bed = freeBedIn(world, state, room)!
      return { kind: "bed", id: bed.kind, area: areaOf(bed) }
    }
    case "answerPhone":
      return { kind: "phone", id: "phone", area: areaOf(world.phone!) }
    case "door": {
      const door = here.doors.find(({ id }) => id === tap.door)!
      return { kind: "door", id: door.id, area: door }
    }
    // Where it lies now
    case "pickUp": {
      const lying = litterIn(world, state, room)
      const thing = lying.find(({ id }) => id === tap.id)!
      return { kind: "litter", id: thing.id, area: thing }
    }
    default:
      return {
        kind: "hook",
        id: tap.room,
        area: world.guestRooms[tap.room].keySlot,
      }
  }
}

/**
 * All that is shown over the game for one player, but for where it is and how
 * far jobs are: those change all the time, and this only now and then.
 */
export type Hud = Readonly<{
  /** It is null in the opening scene, which nothing is shown over. */
  clock: Omit<Clock, "night"> | null
  /** All that guests have paid, less what has been spent. */
  money: number
  /** The phone rings, or a guest has just rung the bell of the desk. */
  isBellShaking: boolean
  /** The opening scene, or null once play has begun. */
  scene: SceneHud | null
  /** Whether the manager in bed shouts now, or just has. */
  shout: boolean
  /** What the staff have texted, or null when nothing of it is shown. */
  texts: TextsHud | null
  /** What they are being told, and can answer. */
  told: ToldHud | null
  /** The rooms of those who wait to check out where this player can't see them. */
  checkingOut: readonly string[]
  /** Somebody new waits for a room where this player can't see them. */
  isNewAtDesk: boolean
  /** Who has just checked out, for everybody wherever they are. */
  checkedOut: readonly CheckedOut[]
  /** The report on the day, for who has gone to bed, until they close it. */
  report: ReportHud | null
  /** What the day cost, which comes after it. */
  mortgage: MortgageHud | null
  /** The shop, which comes after that. */
  shop: ShopHud | null
  /** What a tap and a hold would do, for the hint. Null while they work. */
  tap: TapHint | null
  hold: Job["type"] | null
  /** What the tap and the hold would act on. None while they work. */
  marks: readonly Mark[]
  /** The jobs in their room that have been started on, by anyone. */
  jobs: readonly StartedJob[]
  /**
   * What the guests in their room, or in one that an open door joins to it, say
   * to anyone, themselves too, and what is shouted behind a shut one.
   */
  saying: readonly SaidHud[]
  /** Whom the goose has just bitten, for the word that says so. */
  chomped: readonly Person[]
  /** The front door, for the bang as the wind throws it open. */
  banged: Rect | null
  /** Everyone else in their room who is listening to a guest. */
  talking: readonly Person[]
  /** Everyone else in their room whose window is gone. */
  away: readonly Person[]
  /** Everyone else in their room who is in bed. */
  asleep: readonly Person[]
  /** Whether they are in bed themselves: then they see none of the rest but the clock. */
  inBed: InBedHud | null
  /** They are told that it is late enough to go to bed. */
  isLate: boolean
  /** The ending of the first day, from when players only look on until it is over. */
  ending: EndingHud | null
}>

const hintFor = (
  world: World,
  state: GameState,
  player: Player,
  tap: TapTarget,
): TapHint => {
  const named = (room: string) => ({
    room: world.guestRooms[room].keySlot.label,
    isMaster: room === MASTER_BEDROOM,
  })
  switch (tap.kind) {
    case "talk": {
      const isTheirs =
        tap.guest === VISITOR && hasTheirKey(state.keys, player.id)
      const kept = keptRoomOf(world, state)
      const room = isTheirs
        ? MASTER_BEDROOM
        : keyToGive(state, player.id, tap.guest, kept)
      return room === null
        ? { kind: "talk" }
        : { kind: "giveKey", ...named(room) }
    }
    case "door":
      return { kind: tap.opens ? "openDoor" : "closeDoor" }
    case "pickUp": {
      const lying = litterIn(world, state, roomAt(world, player.place))
      const { kind } = lying.find(({ id }) => id === tap.id)!
      return { kind: "pickUp", thing: kind }
    }
    case "putDown":
      return { kind: tap.kind, thing: tap.thing }
    case "putBack":
      return { kind: tap.kind, thing: tap.thing }
    case "tidyAway":
      return { kind: tap.kind, thing: tap.thing }
    case "throwAway":
      return { kind: tap.kind, thing: tap.thing }
    case "binFull":
    case "takeOut":
    case "putInCan":
    case "canFull":
    case "emptyCan":
    case "dump":
    case "hangBack":
    case "answerPhone":
    case "takeTowel":
    case "returnTowel":
    case "giveTowel":
    case "leaveTowel":
    case "pourCoffee":
    case "returnCup":
    case "giveCoffee":
    case "leaveCoffee":
    case "greet":
    case "calm":
    case "chat":
    case "hush":
    case "goToBed":
    case "takeUsedTowels":
    case "hangTowels":
    case "needsTowels":
    case "stripBed":
    case "needsLinen":
    case "washLinen":
    case "swapWash":
    case "takeWash":
    case "dryLinen":
    case "swapDry":
    case "takeDry":
    case "shelveLinen":
    case "takeLinen":
    case "notClean":
    case "noneClean":
      return { kind: tap.kind }
    default:
      return { kind: tap.kind, ...named(tap.room) }
  }
}

/**
 * It is null for someone who isn't in the game. That a guest has rung the bell is up
 * to `createHud`, as one moment doesn't tell.
 */
export const hudOf = (
  world: World,
  { previous, current }: Frame,
  playerId: string,
  config: Config,
): Hud | null => {
  const player = current.players.find(({ id }) => id === playerId)
  if (!player) return null
  const watched = watchedAt(world, current, 0, false, config)
  const map = roomAt(world, watched ?? player.place)
  const { tap, hold } = interactionsOf(world, current, player, config)
  const isWorking = hold !== null && player.workIn === 0
  const { night: _, ...clock } = clockAt(playStepAt(current), config)
  void _
  const before = new Map(
    jobsIn(world, previous, map, config).map(({ id, work }) => [id, work]),
  )
  const scene = sceneFor(current, player)
  const isInBed = player.inBed !== undefined
  // Nothing is said to who sleeps.
  const inView = isInBed ? [] : roomsInView(world, current.doors, map)
  const tapMark = tap && tapMarkOf(world, current, player, tap)
  return {
    clock: scene ? null : clock,
    money: moneyOf(current),
    isBellShaking: current.phone.rings !== undefined,
    scene,
    shout: isShouting(current, config),
    texts: textsFor(current, config),
    told: toldFor(world, current, player, config),
    checkingOut: checkingOutFor(world, current, inView),
    isNewAtDesk: current.guests.some(
      (guest) =>
        isNewAtDesk(guest) &&
        guest.answer !== "given" &&
        !inView.includes(roomAt(world, guest.place)),
    ),
    checkedOut: checkedOutFor(world, current, config),
    report: reportFor(world, current, player, config),
    mortgage: mortgageFor(current, player, config),
    shop: shopFor(current, player, config),
    tap: tap && !isWorking ? hintFor(world, current, player, tap) : null,
    hold: hold && !isWorking ? hold.type : null,
    marks: isWorking
      ? []
      : [
          ...(tapMark ? [tapMark] : []),
          // Once, if the tap is at the same thing
          ...(hold && !(tapMark?.kind === hold.type && tapMark.id === hold.id)
            ? [{ kind: hold.type, id: hold.id, area: areaOf(hold) }]
            : []),
        ],
    jobs: jobsIn(world, current, map, config)
      .filter(({ work }) => work > 0)
      .map(({ work, ...job }) => ({
        ...job,
        isWorkedOn: work > (before.get(job.id) ?? 0),
      })),
    saying: isLookingOn(current, config)
      ? criedIn(world, current, inView, config)
      : [
          ...current.players.flatMap((each) =>
            saidBy(world, current, each, inView, config),
          ),
          ...(isInBed ? [] : current.guests).flatMap((each) =>
            calledBy(world, current, each, player, inView, config),
          ),
          ...grumbledBy(world, current, inView, config),
          ...askedFor(world, current, inView, config),
        ],
    chomped: isInBed ? [] : chompedIn(world, current, inView, config),
    banged: bangedIn(world, current, inView),
    // Over the head of who gives an answer, it is said.
    talking: current.players.flatMap(({ id, place, talk, said }): Person[] =>
      talk && !said && id !== playerId && roomAt(world, place) === map
        ? [{ kind: "player", id }]
        : [],
    ),
    away: current.players.flatMap(({ id, place, away }): Person[] =>
      away && !scene && id !== playerId && roomAt(world, place) === map
        ? [{ kind: "player", id }]
        : [],
    ),
    asleep: current.players.flatMap(({ id, place, away, inBed }): Person[] =>
      inBed !== undefined &&
      !away &&
      id !== playerId &&
      roomAt(world, place) === map
        ? [{ kind: "player", id }]
        : [],
    ),
    inBed: inBedFor(current, player),
    isLate: !isInBed && isLateNow(current, config),
    ending: endingFor(current, config),
  }
}

/** For how long the bell shakes once a guest has rung it. */
const SHAKE_SECONDS = 1.2

/**
 * What to show over the last picture. It is the same object for as long as it
 * says the same, so React has nothing to do for most pictures.
 */
export const createHud = (
  world: World,
  pictures: Pictures,
  playerId: string,
): (() => Hud | null) => {
  let seen: GameState | undefined
  let hud: Hud | null = null
  let rungAt = -Infinity
  const withBell = (hud: Hud, { step }: GameState): Hud => {
    const since = step - rungAt
    const isRung = since >= 0 && since < SHAKE_SECONDS * CONFIG.stepsPerSecond
    return isRung ? { ...hud, isBellShaking: true } : hud
  }
  return () => {
    const frame = pictures.latest()?.frame
    if (frame?.current === seen) return hud
    if (seen && frame && isBellRung(seen, frame.current, CONFIG))
      rungAt = frame.current.step
    seen = frame?.current
    const now = frame && hudOf(world, frame, playerId, CONFIG)
    const next = now ? withBell(now, frame.current) : null
    if (JSON.stringify(next) !== JSON.stringify(hud)) hud = next
    return hud
  }
}
