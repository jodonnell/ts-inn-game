import { ordersIn, type Order } from "./breakfast"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import {
  cookedOn,
  isAnyOn,
  isHot,
  isOnFor,
  panTap,
  isToTurn,
  isVessel,
  cleared,
  stageOf,
  vesselOf,
  placeOfTap,
  trayOf,
  traysLeft,
  type KitchenPiece,
  type KitchenTap,
} from "./cooking"
import type { LineId } from "./dialogue"
import { handle, type HandlingTap } from "./handling"
import { CHEF } from "./hiring"
import type { Task } from "./housework"
import { stepsToPress } from "./kitchen"
import { hasOnMenu } from "./menu"
import { freeOnPass, isOnPass, kitchenPiece, setOnPass } from "./pass"
import { COURSES, coursesOf } from "./recipes"
import { isOrderOn } from "./serving"
import type { Course, GameState, Tray } from "./state"
import { withOneWashed } from "./washingUp"
import { findRoom, middleOf, type Place, type Rect, type World } from "./world"

/*
 * What the chef does next in the kitchen, one task after another: see chef.ts. All of it is
 * worked out from the state on each step, as for who cleans: see housework.ts. So players can
 * cook beside him. Whatever is on the toaster or the cooker is for the first breakfast that
 * lacks it, whoever began it, and what a player has on a tray needn't be made again. What
 * comes of it is what comes of the taps of a player.
 *
 * It goes by the table of recipes, so he makes whatever is for breakfast there: he begins it
 * in time, turns what is to be turned, and has what is made together ready together.
 */

/** What he is at. He chops while he waits for something, and nothing comes of that. */
export type ChefTask = Omit<Task, "kind"> &
  Readonly<{
    /** What he says once it is done, if he has nothing else to say then. */
    says?: LineId
  }>

/** A breakfast that he is to make, */
type Wanted = Readonly<{
  order: Order
  /** when it is best put on its tray, in minutes since the game's first midnight, */
  plates: number
  /** the tray that some of it is on already, if any, and what isn't on it yet. */
  tray?: string
  lacks: readonly Course[]
}>

type Kitchen = Readonly<{
  world: World
  state: GameState
  config: Config
  now: number
  wanted: readonly Wanted[]
  /** The trays with a breakfast on them, or a part of it, that somebody waits for. */
  taken: ReadonlySet<string>
}>

const isBurnt = (tray: Tray) =>
  COURSES.some((course) => tray[course] === "burnt")
const on = (tray: Tray) => COURSES.filter((course) => tray[course])
/** Whether there is nothing on a tray that isn't a part of an order. */
const isPartOf = (tray: Tray, { what }: Order) =>
  on(tray).every((course) => coursesOf(what).includes(course))

/** How long something takes, with all its steps. */
const takesOne = (course: Course, { recipes }: Config): number =>
  recipes[course].steps.reduce((sum, { takes }) => sum + takes, 0)
/** The longest that anything of an order takes. */
const takesOf = (courses: readonly Course[], config: Config): number =>
  Math.max(0, ...courses.map((course) => takesOne(course, config)))

/** Whether it is any of his business: supper is only made once he is home again. */
const isForHim = ({ what }: Order, { recipes }: Config): boolean =>
  coursesOf(what).every((course) => recipes[course].meal === "breakfast")

/**
 * When each is best plated. It is to be hot when it is due, but if there are more after it,
 * it has to be out of their way early enough.
 */
const platedAt = (
  orders: readonly Order[],
  hasLamp: boolean,
  config: Config,
): readonly number[] => {
  const { ready, handling, underLamp, ...before } = config.chef.before
  const earlier = hasLamp ? underLamp : 0
  const plates = before.plates + earlier
  const atEarliest = before.atEarliest + earlier
  let latest = Infinity
  return orders
    .toReversed()
    .map(({ by, what }) => {
      const last = Math.min(by - ready, latest)
      latest = last - takesOf(coursesOf(what), config) - handling
      return Math.max(by - atEarliest, Math.min(by - plates, last))
    })
    .toReversed()
}

/**
 * Which breakfasts he still has to make, and which trays are somebody's: first those that he
 * has made ready or begun, then what players have in hand or have left standing while hot.
 */
const lookAround = (
  world: World,
  state: GameState,
  config: Config,
): Kitchen => {
  const { step, trays, kitchen } = state
  const now = timeOf(state, config)
  const orders = ordersIn(state).filter((each) => isForHim(each, config))
  const taken = new Map<string, string>()
  const served = new Set<string>()
  const take = (id: string, order: Order | undefined) => {
    if (!order) return
    taken.set(id, order.guest)
    served.add(order.guest)
  }
  const all = Object.entries(trays).filter(
    ([id, tray]) => !isVessel(id) && !tray.used && isAnyOn(tray),
  )
  const isFresh = (tray: Tray, { by }: Order) =>
    isHot(tray, step, config) || now >= by - config.chef.before.again
  for (const [id, tray] of all) {
    const order = orders.find(({ guest }) => guest === tray.for)
    const isTheirs =
      order &&
      !isBurnt(tray) &&
      isFresh(tray, order) &&
      (isPartOf(tray, order) || isOrderOn(order, tray))
    if (isTheirs && !served.has(order.guest)) take(id, order)
  }
  for (const [id, tray] of all) {
    if (taken.has(id) || tray.for !== undefined) continue
    const isInHand = tray.kind === "carried" && tray.by !== CHEF
    if (!isInHand && (!isHot(tray, step, config) || isBurnt(tray))) continue
    const open = orders.filter(({ guest }) => !served.has(guest))
    take(
      id,
      open.find((order) => isOrderOn(order, tray)) ??
        open.find((order) => isPartOf(tray, order)),
    )
  }
  /** Whether he goes on with what is on a tray, which he can only where he gets hold of it. */
  const isHis = (id: string) => {
    const tray = trays[id]
    if (tray.kind === "carried") return tray.by === CHEF
    return tray.for !== undefined && isInKitchen(world, tray, config)
  }
  const isThere = (course: Course) =>
    kitchen?.left?.[course] !== 0 || kitchen[course] !== undefined
  const open = orders.flatMap((order) => {
    const [tray] = [...taken].find(([, guest]) => guest === order.guest) ?? []
    if (tray !== undefined && !isHis(tray)) return []
    const lacks = coursesOf(order.what).filter(
      (course) => tray === undefined || !trays[tray][course],
    )
    return lacks.length > 0 && lacks.every(isThere)
      ? [{ order, lacks, ...(tray !== undefined && { tray }) }]
      : []
  })
  const times = platedAt(
    open.map(({ order }) => order),
    hasOnMenu(kitchen ?? {}, "warmer"),
    config,
  )
  const wanted = open.map((each, i) => ({ ...each, plates: times[i] }))
  return {
    ...{ world, state, config, now, wanted },
    taken: new Set(taken.keys()),
  }
}

/** The steps that are left before something burns that can be done something with, or null if it isn't or never does. */
const burnsIn = (
  { state, config }: Pick<Kitchen, "state" | "config">,
  course: Course,
): number | null => {
  const since = state.kitchen?.[course]
  if (since === undefined || cookedOn(state, course, config) !== "good")
    return null
  const { takes, burnsAfter } =
    config.recipes[course].steps[stageOf(state.kitchen!, course)]
  if (burnsAfter === null) return null
  return since + stepsIn(takes + burnsAfter, config) - state.step
}

/** Whether it is what he began himself: he won't have that burn. */
const isHisOwn = ({ state }: Kitchen, course: Course): boolean => {
  const since = state.kitchen?.[course]
  return since !== undefined && state.chef?.here?.cooks?.[course] === since
}

/** Whether it burns before long, and somebody waits for it. */
const isAboutToBurn = (all: Kitchen, course: Course): boolean => {
  const left = burnsIn(all, course)
  return (
    left !== null &&
    getsOf(all, course) !== undefined &&
    left < stepsIn(all.config.chef.savesBefore, all.config)
  )
}

const taskAt = (
  { world, config }: Kitchen,
  id: string,
  at: Rect,
  done: ChefTask["done"],
  steps = config.chef.tapSteps,
): ChefTask => ({ id, at, room: world.kitchen!, steps, done })

const pieceFor = ({ world }: Kitchen, kind: KitchenPiece | "board"): Rect =>
  kitchenPiece(world, kind)!

/** What comes of a tap of his, as for a player. */
const tapped = (
  { world, config }: Kitchen,
  tap: HandlingTap,
  now: GameState,
  place: Place,
): GameState =>
  handle(
    ...([world, now, tap, { id: CHEF, place }] as const),
    ...([{ ...now, step: now.step - 1 }, config] as const),
  )

/** A tap of his at a piece of the kitchen, and what else comes of it. */
const tapAt = (
  all: Kitchen,
  tap: KitchenTap,
  after: (now: GameState) => GameState = (now) => now,
): ChefTask => {
  const course = "course" in tap ? `-${tap.course}` : ""
  const at = pieceFor(all, placeOfTap(tap, all.config))
  return taskAt(all, `${tap.kind}${course}`, at, (now, place) =>
    after(tapped(all, tap, now, place)),
  )
}

const withTray = (
  state: GameState,
  id: string,
  change: (tray: Tray) => Tray,
): GameState =>
  Object.hasOwn(state.trays, id)
    ? { ...state, trays: { ...state.trays, [id]: change(state.trays[id]) } }
    : state

/** With him keeping in mind that something that is on is his. */
const asHis = (now: GameState, course: Course): GameState => {
  const { chef, kitchen } = now
  if (!chef?.here || kitchen?.[course] === undefined) return now
  const cooks = { ...chef.here.cooks, [course]: kitchen[course] }
  return { ...now, chef: { ...chef, here: { ...chef.here, cooks } } }
}

/** Has him begin something: with a tap, or with as much work as it takes a player. */
const cook = (all: Kitchen, course: Course): ChefTask => {
  const { madeOn, begins } = all.config.recipes[course]
  if (begins === "tap")
    return tapAt(all, { kind: "cook", course }, (now) => asHis(now, course))
  const steps = stepsToPress(all.config)
  const pour = (now: GameState): GameState => {
    if (!now.kitchen || now.kitchen[course] !== undefined) return now
    const { pressed: _, ...kitchen } = now.kitchen
    void _
    return asHis(
      { ...now, kitchen: { ...kitchen, [course]: now.step } },
      course,
    )
  }
  return taskAt(all, `press-${course}`, pieceFor(all, madeOn), pour, steps)
}

/** Has him begin the next step of something, whoever began it. */
const turn = (all: Kitchen, course: Course): ChefTask => {
  const isHis = isHisOwn(all, course)
  return tapAt(all, { kind: "turn", course }, (now) =>
    isHis ? asHis(now, course) : now,
  )
}

/** Has him put something on the tray in his hands, for somebody if anybody lacks it. */
const plate = (
  all: Kitchen,
  tray: string,
  course: Course,
  guest: string | undefined,
): ChefTask =>
  tapAt(all, { kind: "plate", course }, (now) =>
    guest === undefined || !now.trays[tray]?.[course]
      ? now
      : withTray(now, tray, (it) => ({ ...it, for: guest })),
  )

/** Has him set the tray in his hands down where it is seen whose it is, or wait for room there. */
const setReady = (all: Kitchen, id: string, guest: string): ChefTask => {
  const { world, state, config } = all
  const spot = freeOnPass(world, state, config)
  if (!spot)
    return taskAt(all, "waits", pieceFor(all, "pass"), (after) => after)
  const at = { ...spot, ...config.breakfast.traySize }
  const { trays, chef } = all.state
  const isPraised = chef?.here?.says?.line === "chefPraisesEggs"
  const says = trays[id].eggs && !isPraised ? "chefPraisesEggs" : "chefCalls"
  const task = taskAt(all, `ready-${id}`, at, (now) =>
    withTray(now, id, (tray) => ({
      ...setOnPass(
        spot,
        Object.fromEntries(on(tray).map((course) => [course, tray[course]])),
        now,
        now.step - 1,
      ),
      for: guest,
      ...(tray.since !== undefined && { since: tray.since }),
    })),
  )
  return { ...task, says }
}

/** Which of the breakfasts to make gets what is on each piece, or ready there: the first that lacks it. */
const getsOf = ({ wanted }: Kitchen, course: Course) =>
  wanted.find(({ lacks }) => lacks.includes(course))

const isReady = ({ state, config }: Kitchen, course: Course): boolean =>
  cookedOn(state, course, config) === "good"

/** Whether all that a breakfast still lacks is ready, and it is time to put it on a tray. */
const isToPlate = (all: Kitchen, each: Wanted): boolean =>
  all.now >= each.plates &&
  each.lacks.every(
    (course) => isReady(all, course) && getsOf(all, course) === each,
  )

/** What he does with a tray in his hands. */
const withTrayInHand = (
  all: Kitchen,
  [id, tray]: readonly [string, Tray],
): ChefTask => {
  const { state, wanted, taken } = all
  if (tray.used) return tapAt(all, { kind: "toWash" })
  const hasFood = isAnyOn(tray)
  if (hasFood && !taken.has(id)) return tapAt(all, { kind: "tipTray" })
  const own = hasFood
    ? wanted.find((each) => each.tray === id)
    : wanted.find((each) => each.tray === undefined && isToPlate(all, each))
  if (own) {
    const next = own.lacks.find(
      (course) => isReady(all, course) && getsOf(all, course) === own,
    )
    if (next) return plate(all, id, next, own.order.guest)
  }
  if (hasFood) {
    const guest = own?.order.guest ?? whoseIs(state, tray)
    return setReady(all, id, guest)
  }
  const saved = COURSES.find((course) => isAboutToBurn(all, course))
  if (saved) return plate(all, id, saved, getsOf(all, saved)?.order.guest)
  return tapAt(all, { kind: "returnTray" })
}

/** Who gets a tray with a whole breakfast on it. */
const whoseIs = (state: GameState, tray: Tray): string => {
  const orders = ordersIn(state)
  const isTaken = (guest: string) =>
    Object.values(state.trays).some(
      (each) => each !== tray && each.for === guest,
    )
  const own = orders.find(({ guest }) => guest === tray.for)
  const fits = orders.filter((order) => isOrderOn(order, tray))
  return (own ?? fits.find(({ guest }) => !isTaken(guest)) ?? fits[0]).guest
}

/** How he gets hold of a clean tray, if there is one. */
const getTray = (all: Kitchen): ChefTask | undefined => {
  const { state, config } = all
  if (traysLeft(state, config) > 0) return tapAt(all, { kind: "takeTray" })
  return state.kitchen?.rack ? tapAt(all, { kind: "takeWashed" }) : undefined
}

/** Has him pick something up from the floor or the pass. */
const pickUp = (all: Kitchen, id: string): ChefTask => {
  const { state, config } = all
  const { x, y } = state.trays[id] as Readonly<{ x: number; y: number }>
  const at = { x, y, ...config.breakfast.traySize }
  return taskAt(all, `pickUp-${id}`, at, (now, place) =>
    tapped(all, { kind: "pickUp", id }, now, place),
  )
}

/** What he puts on next, if it is time for anything. */
const cookNext = (all: Kitchen): ChefTask | undefined => {
  const { state, config, wanted, now } = all
  const { recipes, chef } = config
  const isAnyTray = getTray(all) !== undefined
  const isBusy = (course: Course) => state.kitchen?.[course] !== undefined
  const isAway = (course: Course) => {
    const { vessel } = recipes[course]
    return vessel !== null && Object.hasOwn(state.trays, vessel)
  }
  /** What goes in beside something else does so late enough for both to be ready at once. */
  const isTimeBeside = (course: Course) => {
    const { goesWith } = recipes[course]
    if (!goesWith) return true
    const both = takesOne(goesWith.course, config) - takesOne(course, config)
    const after = Math.max(goesWith.after, both)
    return isOnFor(state, { course: goesWith.course, after }, config)
  }
  for (const each of wanted) {
    const { lacks, plates } = each
    const begins = plates - takesOf(lacks, config) - chef.before.handling
    if (now < begins) continue
    const next = lacks.find(
      (course) =>
        !isBusy(course) &&
        !isAway(course) &&
        isTimeBeside(course) &&
        getsOf(all, course) === each &&
        // What burns waits until there is something to put it on.
        (recipes[course].steps[0].burnsAfter === null || isAnyTray),
    )
    if (next) return cook(all, next)
    // With nothing on for it to go in beside, he begins that once more.
    const alone = lacks.find((course) => {
      const beside = recipes[course].goesWith?.course
      return beside && !isBusy(course) && !isBusy(beside) && !isAway(beside)
    })
    if (alone && isAnyTray) return cook(all, recipes[alone].goesWith!.course)
  }
  return undefined
}

/** Whether a tray lies on the floor of the kitchen, or on the pass. */
const isInKitchen = (world: World, tray: Tray, config: Config): boolean =>
  tray.kind === "floor" &&
  findRoom(world, middleOf({ ...tray, ...config.breakfast.traySize })) ===
    world.kitchen

/** What lies about in the kitchen that he takes up: what is ready, used, cold or of no use. */
const lyingNext = (all: Kitchen): ChefTask | undefined => {
  const { world, state, config, taken } = all
  const found = Object.entries(state.trays).find(([id, tray]) => {
    if (!isInKitchen(world, tray, config)) return false
    if (isVessel(id)) return true
    if (!taken.has(id)) return true
    const isWhole = ordersIn(state).some((order) => isOrderOn(order, tray))
    return isWhole && !isOnPass(world, tray, config)
  })
  return found && pickUp(all, found[0])
}

/** Has him wash up one more of what is in the sink. */
const wash = (all: Kitchen): ChefTask => ({
  ...taskAt(
    ...([all, "wash", pieceFor(all, "sink")] as const),
    (now) =>
      now.kitchen?.sink ? { ...now, kitchen: withOneWashed(now.kitchen) } : now,
    all.config.breakfast.washing.workSteps,
  ),
  // Of the last one, as he has seen them all by then
  ...(all.state.kitchen?.sink === 1 && { says: "chefInsulted" }),
})

/** Has him eat what nobody wants any more, or what would burn as there is no tray for it. */
const eat = (all: Kitchen, course: Course): ChefTask => {
  const { madeOn } = all.config.recipes[course]
  const task = taskAt(all, `eat-${course}`, pieceFor(all, madeOn), (now) => ({
    ...now,
    kitchen: now.kitchen && cleared(now.kitchen, [course]),
  }))
  return { ...task, says: "chefEatsIt" }
}

const withEmptyHands = (all: Kitchen): ChefTask | undefined => {
  const { state, config, wanted } = all
  const toTurn = COURSES.find(
    (course) =>
      isToTurn(state, course, config) &&
      (isHisOwn(all, course) || getsOf(all, course) !== undefined),
  )
  if (toTurn) return turn(all, toTurn)
  const saved = COURSES.find((course) => isAboutToBurn(all, course))
  if (saved) return getTray(all) ?? eat(all, saved)
  const unwanted = COURSES.find(
    (course) =>
      isHisOwn(all, course) && isReady(all, course) && !getsOf(all, course),
  )
  if (unwanted) return eat(all, unwanted)
  const next = wanted.find((each) => isToPlate(all, each))
  if (next) {
    const { tray } = next
    const task = tray === undefined ? getTray(all) : pickUp(all, tray)
    if (task) return task
  }
  const burnt = COURSES.find(
    (course) =>
      config.recipes[course].vessel !== null &&
      config.recipes[course].meal === "breakfast" &&
      cookedOn(state, course, config) === "burnt",
  )
  if (burnt) {
    const vessel = config.recipes[burnt].vessel!
    const lift = tapAt(all, panTap("liftPan", vessel))
    return { ...lift, says: "chefFindsBurnt" }
  }
  const { sink = 0, rack = 0 } = state.kitchen ?? {}
  return (
    cookNext(all) ??
    lyingNext(all) ??
    (sink > 0 ? wash(all) : undefined) ??
    (rack > 0 ? tapAt(all, { kind: "takeWashed" }) : undefined)
  )
}

/**
 * What there is to do for him now, if anything, and whether there will be more. Once it is time
 * to go he only puts away what he has in hand.
 */
export const chefTaskOf = (
  world: World,
  state: GameState,
  isDue: boolean,
  config: Config,
): Readonly<{ task?: ChefTask; isMoreToCome: boolean }> => {
  const all = lookAround(world, state, config)
  const pan = vesselOf(state, CHEF)
  const tray = trayOf(state, CHEF)
  const task = pan
    ? tapAt(all, panTap(isAnyOn(pan[1]) ? "tipPan" : "returnPan", pan[0]))
    : tray
      ? withTrayInHand(all, tray)
      : isDue && withEmptyHands(all)
  if (task) return { task, isMoreToCome: true }
  const { wanted, now } = all
  const isSoon =
    isDue &&
    wanted.some(
      ({ plates, lacks }) =>
        now >= plates - takesOf(lacks, config) - config.chef.before.chops,
    )
  const board = pieceFor(all, "board")
  const chop = taskAt(all, "chop", board, (after) => after)
  return {
    ...(isSoon && { task: chop }),
    isMoreToCome:
      wanted.length > 0 || COURSES.some((course) => isHisOwn(all, course)),
  }
}
