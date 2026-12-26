import { canGetUp } from "@/src/sim/bedtime"
import { isOnFloor } from "@/src/sim/onTheFloor"
import type { Frame } from "@/src/render/frame"
import { isBellRung, stuckRingOf } from "@/src/sim/bell"
import { hasHadStock, stockOf, type Stock } from "@/src/sim/junk"
import { moneyOf } from "@/src/sim/money"
import { clockAt, playStepAt, type Clock } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { roomsInView } from "@/src/sim/doors"
import { interactionsOf } from "@/src/sim/interaction"
import { jobsIn, type Job } from "@/src/sim/jobs"
import type { GameState, Kitchen, Player } from "@/src/sim/state"
import { isLookingOn } from "@/src/sim/ending"
import { isStockNeeded } from "@/src/sim/repairs"
import { watchedAt } from "@/src/sim/lookingOut"
import { inOneWorld } from "@/src/sim/wings"
import { roomAt, type Place, type Rect, type World } from "@/src/sim/world"
import type { Pictures } from "./pictures"
import type {
  CheckedOut,
  LyleNews,
  Inspected,
  Inspecting,
  TapHint,
} from "./words"
import { areaOf, type Person } from "./hud/places"
import {
  sceneFor,
  isShouting,
  textsFor,
  endingFor,
  type SceneHud,
  type TextsHud,
  type EndingHud,
} from "./hud/scene"
import {
  toldFor,
  saidBy,
  calledBy,
  criedIn,
  grumbledBy,
  saidByValuer,
  calledFromBus,
  askedFor,
  repeatedBy,
  inspectorSays,
  nappersSay,
  type ToldHud,
  type SaidHud,
} from "./hud/saying"
import {
  chompedIn,
  bangedIn,
  woofIn,
  checkedOutFor,
  checkingOutFor,
  luggageDownFor,
  lyleNewsFor,
  isCellarNew,
  isKitchenNew,
  wingNewsFor,
  inspectedFor,
  inspectingFor,
  isClatteringFor,
  haveClocksGoneBackFor,
  bobNews,
  isEatenInKitchen,
  isLobbyWaitedIn,
  isMotherOnFloor,
  type BobNews,
  isMotherWaitedFor,
  isShoeWaitedFor,
  repairedFor,
  skunkInFor,
  stormGotIntoFor,
  taxiWaitsFor,
  weddingNewsFor,
  type WeddingNews,
} from "./hud/news"
import {
  reportFor,
  mortgageFor,
  shopFor,
  inBedFor,
  othersFor,
  type OthersHud,
  isLastCallNow,
  isLateNow,
  type ReportHud,
  type MortgageHud,
  type ShopHud,
  type InBedHud,
} from "./hud/evening"
import {
  cookingFor,
  hasNoTrays,
  foodLeftFor,
  needsBothHands,
  ordersFor,
  trayFor,
  type CookingHud,
  type OrderHud,
} from "./hud/kitchen"
import { tapMarkOf, hintFor, type Mark } from "./hud/taps"
import { isNewAtDesk } from "@/src/sim/standing"

/** A job that has had some work. How much of it changes all the time. */
export type StartedJob = Omit<Job, "work"> &
  Readonly<{
    /** Otherwise the work is slowly being lost. */
    isWorkedOn: boolean
  }>

/**
 * All that is shown over the game for one player, but for where it is and how
 * far jobs are: those change all the time, and this only now and then.
 */
export type Hud = Readonly<{
  /** It is null in the opening scene, which nothing is shown over. */
  clock: Omit<Clock, "night"> | null
  /** All that guests have paid, less what has been spent. */
  money: number
  /** What there is of wood and metal, where that is shown: see `stockFor`. */
  stock: Stock | null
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
  /** The rooms of those who ask for their luggage to be brought down. */
  luggageDown: readonly string[]
  /** The room whose guest nobody can find, while their taxi waits, for everybody. */
  taxiWaits: string | null
  /** Somebody new waits for a room where this player can't see them. */
  isNewAtDesk: boolean
  /** Where there is a skunk that this player can't see, if there is one. */
  skunkIn: "street" | "inn" | null
  /** People complain there of a day indoors, where this player can't see them. */
  isFedUpAtDesk: boolean
  /** Whose shoe it is waits out front, where this player can't see them. */
  isShoeWaitedFor: boolean
  /** Somebody waits in the lobby for the box with their mother, where this player can't see them. */
  isMotherWaitedFor: boolean
  /** She lies on a floor, where this player can't see it. */
  isMotherOnFloor: boolean
  /** What is to be known of Bob: he knocks or lies where this player can't see it, or has written. */
  bob: BobNews | null
  /** Somebody eats in the kitchen at night, where this player can't see them. */
  isEatenInKitchen: boolean
  /** Somebody waits in the lobby for somebody in another, where this player can't see them. */
  isLobbyWaitedIn: boolean
  /** Who has just checked out, for everybody wherever they are. */
  checkedOut: readonly CheckedOut[]
  /** The rooms that the storm has just got into, for everybody too. */
  stormGotInto: readonly string[]
  /** What the health inspector has written down until now, and where they look next. */
  inspecting: Inspecting | null
  /** And what came of it, once they have said so. */
  inspected: Inspected | null
  /** Something has just fallen down in the hallway, where this player can't see it. */
  isClattering: boolean
  /** The rooms that are open again since this morning, for as long. */
  repaired: readonly string[]
  /** The kitchen is, for as long too, */
  isKitchenNew: boolean
  /** or a new wing or floor, */
  newWing: "wing" | "floor" | null
  /** or the cellar. */
  isCellarNew: boolean
  /** Who wants what for breakfast, by when it is due. */
  orders: readonly OrderHud[]
  /** What is being made for it, for who is in the kitchen. */
  cooking: readonly CookingHud[]
  /** Whether what they have on a tray in hand is still hot, or null for none. */
  tray: "hot" | "cold" | null
  /** They can take no tray there, as they have a key in hand. */
  needsBothHands: boolean
  /** There is no clean one left there. */
  hasNoTrays: boolean
  /** How much is left for breakfast, if that is too little, for who sees who has ordered. */
  foodLeft: Kitchen["left"] | null
  /** That the handyman is late today, or doesn't come, for a while in the morning. */
  lyle: LyleNews | null
  /** What there is to know of a wedding in the lobby, for everybody. */
  wedding: WeddingNews | null
  /** The clocks went back in the night, for as long too. */
  haveClocksGoneBack: boolean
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
  /** Where the dog barks, for the word for it. */
  woofs: Place | null
  /** Everyone else in their room who is listening to a guest. */
  talking: readonly Person[]
  /** Everyone else in their room whose window is gone. */
  away: readonly Person[]
  /** Everyone else in their room who is in bed. */
  asleep: readonly Person[]
  /** The other players who sleep on the floor. */
  onFloor: readonly Person[]
  /** Whether they are in bed themselves: then they see none of the rest but the clock. */
  inBed: InBedHud | null
  /** What the other player is at, for who is in bed. */
  others: OthersHud | null
  /** They are told that it is late enough to go to bed. */
  isLate: boolean
  /** There is an hour left to go to bed. */
  isLastCall: boolean
  /** They could still get up again, if they are in bed. */
  canGetUp: boolean
  /** They have fallen asleep on the floor, and can be seen there behind what they read. */
  isDim: boolean
  /** The ending of the first day, from when players only look on until it is over. */
  ending: EndingHud | null
}>

/**
 * What there is of wood and metal: always for who is down in the cellar. Elsewhere only once
 * there has been some, and until all is used up and no repair takes any more.
 */
const stockFor = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): Stock | null => {
  const isDown = room === world.cellar
  if (!isDown && !hasHadStock(state)) return null
  const stock = stockOf(world, state, config)
  const isAny = stock.wood + stock.metal > 0
  return isDown || isAny || isStockNeeded(world, state, config) ? stock : null
}

/**
 * It is null for someone who isn't in the game. That a guest has rung the bell is up
 * to `createHud`, as one moment doesn't tell.
 */
export const hudOf = (
  inn: World,
  picture: Frame,
  playerId: string,
  config: Config,
): Hud | null => {
  const { world, frame } = inOneWorld(inn, picture)
  const { previous, current } = frame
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
  const isSeen = (place: Place) => inView.includes(roomAt(world, place))
  const othersHere = (does: (other: Player) => boolean): Person[] =>
    current.players
      .filter(
        ({ id, place }) => id !== playerId && roomAt(world, place) === map,
      )
      .filter(does)
      .map(({ id }) => ({ kind: "player", id }))
  const tapMark = tap && tapMarkOf(world, current, player, tap, config)
  return {
    clock: scene ? null : clock,
    money: moneyOf(current),
    stock: isInBed ? null : stockFor(world, current, map, config),
    isBellShaking: current.phone.rings !== undefined,
    scene,
    shout: isShouting(current, config),
    texts: textsFor(current, config),
    told: toldFor(world, current, player, config),
    taxiWaits: taxiWaitsFor(world, current),
    checkingOut: checkingOutFor(world, current, isSeen),
    luggageDown: luggageDownFor(world, current),
    isNewAtDesk: current.guests.some(
      (guest) =>
        isNewAtDesk(guest) && guest.answer !== "given" && !isSeen(guest.place),
    ),
    skunkIn: skunkInFor(world, current, isSeen),
    isFedUpAtDesk: current.guests.some(
      ({ plan, place }) => plan === "protest" && !isSeen(place),
    ),
    isShoeWaitedFor: isShoeWaitedFor(world, current, isSeen, config),
    isMotherWaitedFor: isMotherWaitedFor(world, current, isSeen, config),
    isLobbyWaitedIn: isLobbyWaitedIn(world, current, isSeen, config),
    bob: bobNews(current, isSeen, config),
    isEatenInKitchen: isEatenInKitchen(current, isSeen),
    isMotherOnFloor: isMotherOnFloor(world, current, isSeen, config),
    checkedOut: checkedOutFor(world, current, config),
    stormGotInto: stormGotIntoFor(world, current, config),
    inspecting: inspectingFor(world, current, config),
    inspected: inspectedFor(current, config),
    isClattering: isClatteringFor(world, current, isSeen, config),
    repaired: repairedFor(world, current, config),
    lyle: lyleNewsFor(current, config),
    isKitchenNew: isKitchenNew(current, config),
    newWing: wingNewsFor(world, current, config),
    isCellarNew: isCellarNew(world, current, config),
    orders: ordersFor(world, current, player, config),
    cooking: cookingFor(world, current, player, config),
    tray: trayFor(current, player, config),
    needsBothHands: needsBothHands(world, current, player),
    foodLeft: foodLeftFor(world, current, player, config),
    hasNoTrays: hasNoTrays(world, current, player, config),
    wedding: weddingNewsFor(world, current, config),
    haveClocksGoneBack: haveClocksGoneBackFor(current, config),
    report: reportFor(world, current, player, config),
    mortgage: mortgageFor(current, player, config),
    shop: shopFor(world, current, player, config),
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
      ? criedIn(world, current, isSeen, config)
      : [
          ...current.players.flatMap((each) =>
            saidBy(world, current, each, isSeen, config),
          ),
          ...(isInBed ? [] : current.guests).flatMap((each) =>
            calledBy(world, current, each, player, isSeen, config),
          ),
          ...(isInBed
            ? []
            : calledFromBus(world, current, player, isSeen, config)),
          ...grumbledBy(current, isSeen, config),
          ...(isInBed
            ? []
            : saidByValuer(world, current, player, isSeen, config)),
          ...(isInBed ? [] : inspectorSays(current, isSeen, config)),
          ...askedFor(world, current, isSeen, config),
          ...repeatedBy(world, current, isSeen, config),
          ...(isInBed ? [] : nappersSay(world, current, isSeen, config)),
        ],
    chomped: isInBed ? [] : chompedIn(current, isSeen, config),
    banged: bangedIn(world, current, isSeen),
    woofs: isInBed ? null : woofIn(current, isSeen, config),
    // Over the head of who gives an answer, it is said.
    talking: othersHere(({ talk, said }) => Boolean(talk && !said)),
    away: othersHere(({ away }) => Boolean(away && !scene)),
    asleep: othersHere(
      (other) =>
        other.inBed !== undefined &&
        !other.away &&
        !isOnFloor(world, other, config),
    ),
    onFloor: othersHere(
      (other) => !other.away && isOnFloor(world, other, config),
    ),
    inBed: inBedFor(current, player),
    others: isInBed ? othersFor(current, playerId) : null,
    isLate: !isInBed && isLateNow(current, config),
    isLastCall: !isInBed && isLastCallNow(current, config),
    canGetUp: canGetUp(current, config),
    isDim: player.reads !== undefined && isOnFloor(world, player, config),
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
    if (
      seen &&
      frame &&
      (isBellRung(seen, frame.current, CONFIG) ||
        stuckRingOf(seen, frame.current, CONFIG) > 0)
    )
      rungAt = frame.current.step
    seen = frame?.current
    const now = frame && hudOf(world, frame, playerId, CONFIG)
    const next = now ? withBell(now, frame.current) : null
    if (JSON.stringify(next) !== JSON.stringify(hud)) hud = next
    return hud
  }
}
