import { isInSeat, isSleepwalking, isUpset } from "@/src/sim/beds"
import { lootInHand, type Loot } from "@/src/sim/loot"
import { childrenAt } from "@/src/sim/children"
import { playStepAt, timeOf } from "@/src/sim/clock"
import type { CleanerId, Config } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { isQuarrelling } from "@/src/sim/feud"
import { faultsIn } from "@/src/sim/faults"
import { isLooseGoose } from "@/src/sim/goose"
import { chefTaskOf } from "@/src/sim/chefsWork"
import { workerOf } from "@/src/sim/cleaners"
import { CHEF } from "@/src/sim/hiring"
import { COUNTER } from "./kitchen"
import { SALLY, sallyBy, taskOf, type Task } from "@/src/sim/housework"
import { storesOf } from "@/src/sim/cheese"
import { isInSuite, isOutburst } from "@/src/sim/intruding"
import { cutStrikes } from "@/src/sim/lightning"
import { carriedBy, kindOf, type Carried } from "@/src/sim/litter"
import { isFleeing } from "@/src/sim/mice"
import { SIGH, sighOf } from "@/src/sim/morningAfter"
import { moodOf } from "@/src/sim/personalities"
import { toiletWorkedOn } from "@/src/sim/plumbing"
import { isOnPhone } from "@/src/sim/phone"
import { isShoutingAtOthers, rivalsOf } from "@/src/sim/quarrel"
import { isDown } from "@/src/sim/slipping"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { nearnessOf } from "@/src/sim/storm"
import { surpriseOf } from "@/src/sim/surprise"
import { isAtCoffee } from "@/src/sim/pot"
import { isCheering, isHiding } from "@/src/sim/surpriseParty"
import { isAghast } from "@/src/sim/uproar"
import { isWaiting, saidByVisitor } from "@/src/sim/visit"
import { looksAt } from "@/src/sim/weddingParty"
import { visitorAt } from "@/src/sim/visitor"
import { VISITOR } from "@/src/sim/ending"
import { openedAt } from "@/src/sim/wind"
import {
  middleOf,
  roomAt,
  type Place,
  type Point,
  type Rect,
  type World,
} from "@/src/sim/world"
import { sweptAt } from "./cobwebs"
import { FEEDS_FROM, PLUNGES_FROM, SWEEPS_FROM } from "./jobPoses"
import type { PoseName } from "./poses"
import { distance } from "./smoothing"
import type { Side } from "@/src/shared/render/stance"
import { stoveDoorOf } from "./stove"
import { bowlOf } from "./ring"
import {
  AT_BASIN,
  FEEDING,
  jobOf,
  PLUNGING,
  standsAtBoard,
  standsRound,
  stepsNearTo,
  stepsUpTo,
} from "./workSpots"
import { counterOf, isAtFrontDesk, isNewAtDesk } from "@/src/sim/standing"
import { isSaidBy } from "@/src/sim/speech"

/*
 * What people are seen doing, from nothing but the state of the game: so it is
 * the same on every screen.
 */

export type Who = Readonly<{
  kind:
    | "player"
    | "guest"
    | "maid"
    | "handyman"
    | "cleaner"
    | "chef"
    | "valuer"
    | "inspector"
    | "visitor"
    | "rider"
    | "fighter"
  id: string
}>

export type Deed = Readonly<{
  pose: PoseName
  /** What they face while they do it, if it makes any difference. */
  towards: Point | null
  holdsKey: boolean
  /** What they carry besides a key, if anything. */
  holds: Carried | null
  /** The middle of what they work on, and how many tiles up it is if not on the floor. */
  job: (Point & Readonly<{ up?: number }>) | null
  /** Where they are drawn while they do it, if not where they are. */
  from?: Point
  /** The hand that does it, if only one does. */
  hand?: Side
  /** What Sally does with the cup in her hand, while she has one. */
  cup?: "fills" | "sips" | "holds"
  /** How they are with reduced motion in place of a pose that is too sudden. */
  calm?: PoseName
  /** How many seconds ahead of others they are with it, if at all. */
  ahead?: number
}>

/** The point of something that is nearest, unless one stands on it. */
const edgeOf = ({ x, y, width, height }: Rect, from: Point): Point | null => {
  const point = {
    x: Math.min(Math.max(from.x, x), x + width),
    y: Math.min(Math.max(from.y, y), y + height),
  }
  return point.x === from.x && point.y === from.y ? null : point
}

/** The door of a stove, on the floor. */
const doorOf = (stove: Rect, { unitsPerTile }: Config): Point => {
  const { x, y, width, height } = stove
  const [west, north, wide, deep] = [x, y, width, height].map(
    (each) => each / unitsPerTile,
  )
  const door = stoveDoorOf({ x: west, z: north, width: wide, depth: deep })
  return { x: door.x * unitsPerTile, y: door.z * unitsPerTile }
}

/** How many tiles up the pipe of a stove one gets at its flue. */
const FLUE_HEIGHT = 1.45

/** How far over the edge of junk a blow lands, and how high up, in tiles. */
const SMASHES_PAST = 0.2
const SMASHES_AT = 0.42

/** A point so far from one towards another, but not past that. */
const stepTowards = (from: Point, to: Point, far: number): Point => {
  const share = Math.min(1, far / Math.max(1, distance(from, to)))
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
  }
}

type Doing = Omit<Deed, "holdsKey" | "holds">
const STANDING: Doing = { pose: "stand", towards: null, job: null }

/** Somebody at a place who sweeps the web of this id, if there is one in their room. */
const sweeping = (
  world: World,
  state: GameState,
  place: Place,
  id: string,
  config: Config,
): Doing | null => {
  const { webs = [] } = world.rooms[roomAt(world, place)]
  const web = webs.find((each) => each.id === id)
  if (!web) return null
  const at = sweptAt(web, config)
  const from = stepsNearTo(
    ...([at, SWEEPS_FROM, world, state, { place }, config] as const),
  )
  return { pose: "sweep", towards: at, job: at, from }
}

/** How the drinks of the bar are made, and its glasses washed. */
const AT_BAR: Readonly<Record<string, PoseName | undefined>> = {
  ...{ whiskey: "pourDrink", beer: "pullTap", cocktail: "shake" },
  glasses: "refill",
}

const doneByPlayer = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): Doing => {
  const { talk, place, bitten } = player
  if (bitten) return { ...STANDING, pose: "yowch" }
  if (talk && world.phone && isOnPhone(player)) {
    return { ...STANDING, pose: "onPhone", towards: middleOf(world.phone) }
  }
  const job = jobOf(world, state, player, config)
  if (talk && !job) {
    const guest =
      talk.guest === VISITOR
        ? visitorAt(world, state, config)
        : state.guests.find((each) => each.id === talk.guest)
    return { ...STANDING, pose: "talk", towards: guest?.place ?? null }
  }
  if (!job) {
    const isPuffing = player.puffs !== undefined
    return isPuffing ? { ...STANDING, pose: "puff" } : STANDING
  }
  const edge = edgeOf(job, place)
  const middle = middleOf(job)
  if (job.type === "bed") {
    return { pose: "makeBed", towards: edge, job: middle }
  }
  const atBar = AT_BAR[job.type]
  if (atBar) {
    // Who pours or shakes turns round to the guests, who like to see that.
    const guests = { x: place.x, y: place.y + config.unitsPerTile }
    const isShow = atBar === "pourDrink" || atBar === "shake"
    return { pose: atBar, towards: isShow ? guests : edge, job: middle }
  }
  const toRefill = [
    "juice",
    "coffee",
    "fuses",
    "looseFuses",
    "washer",
    "dishes",
    "bell",
  ]
  if (toRefill.includes(job.type)) {
    return { pose: "refill", towards: edge, job: middle }
  }
  if (job.type === "toilet") {
    const at = stepsUpTo(
      standsRound(middle, PLUNGES_FROM, PLUNGING, config),
      ...([world, state, player, job, config] as const),
    )
    return { pose: "plunge", towards: middle, job: middle, ...at }
  }
  if (job.type === "ring") {
    const bowl = bowlOf(job, config)
    const at = stepsUpTo(
      standsRound(bowl, PLUNGES_FROM, AT_BASIN, config),
      ...([world, state, player, job, config] as const),
    )
    return { pose: "plungeBasin", towards: bowl, job: bowl, ...at }
  }
  if (job.type === "fire" || job.type === "douse") {
    const door = doorOf(job, config)
    const at = stepsUpTo(
      standsRound(door, FEEDS_FROM, FEEDING, config),
      ...([world, state, player, job, config] as const),
    )
    return { pose: "feedFire", towards: door, job: door, ...at }
  }
  if (job.type === "flue") {
    // Up the pipe over it, with the duster for cobwebs
    const at = { ...middle, up: FLUE_HEIGHT }
    const from = stepsNearTo(
      ...([at, SWEEPS_FROM, world, state, player, config] as const),
    )
    return { pose: "sweep", towards: at, job: at, from }
  }
  if (job.type === "web") {
    const sweeps = sweeping(world, state, place, job.id, config)
    if (sweeps) return sweeps
  }
  if (job.type === "board") {
    const stand = stepsUpTo(
      standsAtBoard(job, world, state, config),
      ...([world, state, player, job, config] as const),
    )
    const { nail = middle, ...at } = stand ?? {}
    return { pose: "repair", towards: nail, job: nail, ...at }
  }
  if (job.type === "junk") {
    // A little past its edge, where it is nearest
    const aim = edge
      ? stepTowards(edge, middle, SMASHES_PAST * config.unitsPerTile)
      : middle
    return { pose: "smash", towards: aim, job: { ...aim, up: SMASHES_AT } }
  }
  return { pose: "scrub", towards: edge && middle, job: middle }
}

/** How guests take what is said, if it is more than talk. */
const TAKEN: Partial<Record<LineId, PoseName>> = {
  turnedAway: "slump",
  assigned: "relief",
  reassigned: "relief",
  complaint: "cross",
  needsRoomImpatient: "cross",
  needsRoomAngry: "cross",
  willWaitUntilReady: "cross",
  isBetter: "relief",
  settledIn: "relief",
  ...{ turnedAwayToday: "slump", assignedToday: "relief" },
  ...{ neilArrives: "cross", carlaArrives: "cross" },
  ...{ neilTurnedAway: "slump", carlaTurnedAway: "cross" },
  ...{ neilLeavesCross: "cross", carlaLeavesCross: "cross" },
  ...{ neilLeaves: "relief", carlaLeaves: "relief" },
  turnedAwayFull: "slump",
  ...{ reassignedToday: "relief", isBetterToday: "relief" },
  settledInToday: "relief",
  goodbyeHappy: "relief",
  goodbyeUnhappy: "cross",
  ...{ getsClaim: "relief", concedes: "slump" },
  ...{ sitsDown: "sitIn", sitsIn: "sitIn" },
  runsToTrain: "cross",
  ...{ isInsulted: "cross", isCaught: "slump" },
}

/** Where the nearest of some people is, but for players whose window is gone. */
const nearestTo = (
  from: Point,
  people: readonly (Player | Guest)[],
): Point | null => {
  const [nearest] = people
    .filter((each) => !("away" in each && each.away))
    .map(({ place }) => ({ place, far: distance(place, from) }))
    .toSorted((one, other) => one.far - other.far)
  return nearest?.place ?? null
}

/** For how many seconds someone is startled who is walked in on. */
export const STARTLED_SECONDS = 0.65
/** People are startled by strikes at least this near. */
const STARTLES = 0.75

/** How somebody who walked in on a guest has made them angry. */
export type Outrage = Readonly<{
  /** Who of those there is nearest. */
  towards: Point | null
  /** How many seconds ago they last shouted. */
  since: number
  /** That was as somebody came in, which startles them. */
  isStart: boolean
}>

/** How many seconds ago something made people there jump, if anything did. */
const jumpedAt = (
  world: World,
  state: GameState,
  place: Place,
  config: Config,
): number => {
  const opened = openedAt(state)
  const isByDoor = roomAt(world, place) === roomAt(world, world.desk)
  const wind = opened !== null && isByDoor ? state.step - opened : Infinity
  const last =
    state.power === null ? undefined : cutStrikes(state, config).at(-1)
  const isNear = last && nearnessOf(last, config) >= STARTLES
  const strike = isNear ? playStepAt(state) - last.step : Infinity
  return Math.min(wind, strike) / config.stepsPerSecond
}

/**
 * Who only stands about jumps as the wind throws the front door open beside them, and
 * at lightning right outside while the power is out.
 */
const startled = (
  world: World,
  doing: Doing,
  state: GameState,
  place: Place,
  config: Config,
): Doing =>
  doing.pose === "stand" &&
  jumpedAt(world, state, place, config) < STARTLED_SECONDS
    ? { ...doing, pose: "jolt", calm: "stand" }
    : doing

/**
 * A guest who is surprised jumps, and then gapes at it with their hands in the air: at
 * once if they sit. They only breathe again as the lights go on.
 */
const surprised = (
  world: World,
  doing: Doing,
  state: GameState,
  guest: Guest,
  config: Config,
): Doing => {
  const surprise = surpriseOf(world, state, guest, config)
  if (!surprise) return startled(world, doing, state, guest.place, config)
  const { kind, since, at } = surprise
  if (kind === "light") return { ...STANDING, pose: "relief" }
  const gone = (state.step - since) / config.stepsPerSecond
  const isJumping = gone < STARTLED_SECONDS && !isInSeat(guest)
  return {
    ...{ ...STANDING, pose: isJumping ? "jolt" : "aghast", calm: "aghast" },
    towards: at,
    // Not all as one
    ahead: 0.23 * state.guests.findIndex(({ id }) => id === guest.id),
  }
}

/** Players who only stand about once the children have left let out a sigh. */
const sighing = (
  world: World,
  state: GameState,
  doing: Doing,
  config: Config,
): Doing => {
  const sigh = doing.pose === "stand" ? sighOf(world, state, config) : null
  if (!sigh) return doing
  const gone = (state.step - sigh.since) / config.stepsPerSecond
  if (gone >= SIGH.lasts) return doing
  return { ...doing, pose: gone < SIGH.lets ? "breatheIn" : "letGo" }
}

/** What a guest is angry about now, but not one who was woken: see guestBed.ts. */
export const outrageOf = (
  world: World,
  { step, players }: Pick<GameState, "step" | "players">,
  { doing, room, place, says }: Guest,
  { stepsPerSecond }: Config,
): Outrage | null => {
  if (!isUpset(doing) || !doing.then || room === null) return null
  const there = players.filter((player) => isInSuite(world, room, player.place))
  return {
    towards: nearestTo(place, there),
    since: says ? (step - says.since) / stepsPerSecond : Infinity,
    isStart: says !== undefined && isOutburst(says.line),
  }
}

/** From this near, guests who wait look at nothing but the goose, in tiles. */
const FEARS_GOOSE_WITHIN = 7

/** The goose, if it is near somebody, and in the same room. */
const gooseNear = (
  world: World,
  { goose }: GameState,
  place: Place,
  { unitsPerTile }: Config,
): Point | null =>
  isLooseGoose(goose) &&
  roomAt(world, goose.place) === roomAt(world, place) &&
  distance(goose.place, place) < FEARS_GOOSE_WITHIN * unitsPerTile
    ? goose.place
    : null

const doneByGuest = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): Doing => {
  const { players } = state
  const { id, plan, room, wet, looked, place, doing, says } = guest
  if (guest.bitten || isDown(guest, state.step, config))
    return { ...STANDING, pose: "yowch" }
  if (isHiding(state, id)) return { ...STANDING, pose: "hide" }
  if (isCheering(state, id)) return { ...STANDING, pose: "cheer" }
  // Who calls on the phone goes on with what they do.
  const host = players.find(
    (player) => player.talk?.guest === id && !isOnPhone(player),
  )
  if (host?.talk) {
    const pose = TAKEN[host.talk.line] ?? "talk"
    return { ...STANDING, pose, towards: host.place }
  }
  const outrage = outrageOf(world, state, guest, config)
  if (outrage) {
    const { since, isStart, towards } = outrage
    const isShouting = says && !isSaidBy(says, state.step, config)
    const scolds = isShouting ? "scold" : "cross"
    const pose = isStart && since < STARTLED_SECONDS ? "jolt" : scolds
    return { ...STANDING, pose, towards }
  }
  if (plan === "onPhone" && world.phone) {
    // He tells whoever is there what he has promised.
    if (says?.room !== undefined && !isSaidBy(says, state.step, config))
      return { ...STANDING, pose: "talk", towards: nearestTo(place, players) }
    const pose = guest.onCall ? "onPhone" : "stand"
    return { ...STANDING, pose, towards: middleOf(world.phone) }
  }
  if (plan === "plumb") {
    const toilet = toiletWorkedOn(world, guest)
    if (!toilet) return STANDING
    const at = middleOf(toilet)
    const [stand] = standsRound(at, PLUNGES_FROM, PLUNGING, config)
    return { pose: "plunge", towards: at, job: at, from: stand.from }
  }
  if (plan === "atMachine") {
    const machine = world.rooms[roomAt(world, place)].fixtures.find(
      (fixture) => fixture.id === world.coffee?.machine,
    )
    const pose = guest.cup === undefined ? "cross" : "fillCup"
    return {
      ...STANDING,
      pose,
      towards: machine ? edgeOf(machine, place) : null,
    }
  }
  const goose = gooseNear(world, state, place, config)
  if (goose && isAtFrontDesk(guest))
    return { ...STANDING, pose: "shiver", towards: goose }
  if (guest.claims?.sitsIn) {
    const isShouting = says && !isSaidBy(says, state.step, config)
    const host = nearestTo(place, players)
    return {
      ...{ ...STANDING, pose: isShouting ? "chant" : "sitIn" },
      towards: host,
    }
  }
  const rivals = isNewAtDesk(guest) ? rivalsOf(world, state.guests, guest) : []
  if (rivals.length > 0) {
    const isLoud = isShoutingAtOthers(guest, state.step, config)
    return {
      ...{ ...STANDING, pose: isLoud ? "scold" : "cross" },
      towards: nearestTo(place, rivals),
    }
  }
  if (plan === "protest") {
    const isLoud = says && !isSaidBy(says, state.step, config)
    const { counter } = world
    return {
      ...{ ...STANDING, pose: isLoud ? "scold" : "cross" },
      towards: counter ? edgeOf(counter.behind, place) : null,
    }
  }
  if (isAtFrontDesk(guest)) {
    const isCross = plan === "complain" || moodOf(guest, config) !== "calm"
    const pose = isCross ? "cross" : wet ? "shiver" : "stand"
    const counter = counterOf(world, guest)
    const towards = counter && edgeOf(counter.behind, place)
    return { ...STANDING, pose, towards }
  }
  if (plan === "inspect" && looked > 0 && room !== null) {
    const [fault] = faultsIn(world, state, room)
    return {
      ...{ ...STANDING, pose: "dismay" },
      towards: fault ? middleOf(fault) : null,
    }
  }
  if (doing === "panics" || doing === "trembles" || isFleeing(doing)) {
    const pose = doing === "trembles" ? "shiver" : "panic"
    return { ...STANDING, pose, towards: nearestTo(place, players) }
  }
  if (plan === "toGripe" || plan === "gripes") {
    const isLoud = says && !isSaidBy(says, state.step, config)
    const pose = isLoud ? "scold" : "shiver"
    return { ...STANDING, pose, towards: nearestTo(place, players) }
  }
  if (isSleepwalking(doing)) {
    if (doing.sleepwalks !== "wakes") return { ...STANDING, pose: "sleepwalk" }
    const isJumping = doing.steps < STARTLED_SECONDS * config.stepsPerSecond
    const pose = isJumping ? "jolt" : "aghast"
    return { ...STANDING, pose, towards: nearestTo(place, players) }
  }
  if (doing === "calmsDown") return { ...STANDING, pose: "relief" }
  if (guest.cheese?.does === "eats") {
    const stores = storesOf(world)
    return { ...STANDING, towards: stores ? middleOf(stores) : null }
  }
  return STANDING
}

const POSE_FOR: Readonly<Record<Task["kind"], PoseName>> = {
  ...{ makeBed: "makeBed", mop: "scrub", pickUp: "stoop", seeTo: "refill" },
}

/** Sally at the coffee machine: with a cup, cross as there is none, or waiting. */
const atCoffeeMachine = (
  world: World,
  state: GameState,
  here: NonNullable<GameState["maid"]["here"]>,
  config: Config,
): Doing => {
  const { place, busy, coffee } = here
  const machine = world.rooms[roomAt(world, place)].fixtures.find(
    ({ id }) => id === busy?.id,
  )
  const at = {
    ...STANDING,
    towards: machine ? edgeOf(machine, place) : null,
  }
  const now = timeOf(state, config)
  if (!coffee || now >= coffee.until) return at
  if (!coffee.had) return { ...at, pose: "cross" }
  const { drinkSteps } = config.maid.extras.coffeeBreaks
  return (busy?.steps ?? 0) < drinkSteps / 2
    ? { ...at, pose: "fillCup", cup: "fills" }
    : { ...at, cup: "sips" }
}

/** Sally or Lyle as they have words: they scold by turns, and are cross while the other does. */
const quarrelling = (
  { step }: GameState,
  here: GameState["maid"]["here"],
  other: GameState["maid"]["here"],
  config: Config,
): Doing | null => {
  if (!isQuarrelling(here?.says, step, config)) return null
  const pose = step >= here!.says!.since ? "scold" : "cross"
  return { ...STANDING, pose, towards: other?.place ?? null }
}

const doneByMaid = (world: World, state: GameState, config: Config): Doing => {
  const { here } = state.maid
  const words = quarrelling(state, here, state.handyman?.here, config)
  if (words) return words
  if (typeof here?.smokes === "number") return { ...STANDING, pose: "smoke" }
  if (here && isAtCoffee(world, here))
    return atCoffeeMachine(world, state, here, config)
  const task =
    here?.busy && taskOf(world, state, here.room, sallyBy(config), config)
  if (!task) return STANDING
  const pose = POSE_FOR[task.kind]
  return {
    ...{ pose, job: middleOf(task.at) },
    towards: edgeOf(task.at, here.place),
  }
}

/** Who cleans a wing, at what they do in it. */
const doneByCleaner = (
  world: World,
  state: GameState,
  id: CleanerId,
  config: Config,
): Doing => {
  const { here } = state.cleaners?.[id] ?? {}
  if (!here?.busy) return STANDING
  const who = workerOf(world, id, config)
  const task = taskOf(world, state, here.room, who, config)
  return task
    ? {
        ...{ pose: POSE_FOR[task.kind], job: middleOf(task.at) },
        towards: edgeOf(task.at, here.place),
      }
    : STANDING
}

/** How the chef does each thing, by how its id begins: anything else he does as he stands. */
const CHEFS_POSES = {
  chop: "chop",
  cook: "fry",
  turn: "fry",
  press: "refill",
  plate: "fry",
  eat: "fry",
  wash: "refill",
} as const satisfies Record<string, PoseName>

/** The chef in the kitchen: on his stool with a coffee once he is done, or at his work. */
const doneByChef = (world: World, state: GameState, config: Config): Doing => {
  const { here } = state.chef ?? {}
  if (!here) return STANDING
  const { place, sits, coffee, busy } = here
  if (sits) {
    // To the cooker, with the hand that has the cup to the front, where it is seen from
    const towards = { x: place.x + config.unitsPerTile, y: place.y }
    const { task, isMoreToCome } = chefTaskOf(world, state, true, config)
    const isDone = coffee !== undefined && !task && !isMoreToCome
    return {
      ...{ ...STANDING, pose: "onStool", towards },
      ...(isDone && { cup: "holds" }),
    }
  }
  if (!busy) return STANDING
  const { task } = chefTaskOf(world, state, true, config)
  if (!task) return STANDING
  const [kind] = busy.id.split("-")
  const pose = Object.hasOwn(CHEFS_POSES, kind)
    ? CHEFS_POSES[kind as keyof typeof CHEFS_POSES]
    : "stand"
  return {
    ...{ pose, towards: edgeOf(task.at, place) },
    job: { ...middleOf(task.at), up: COUNTER },
  }
}

/** Lyle at a cobweb or a board, as a player would be. */
const doneByHandyman = (
  world: World,
  state: GameState,
  config: Config,
): Doing => {
  const { here } = state.handyman ?? {}
  const words = quarrelling(state, here, state.maid.here, config)
  if (words) return words
  const { place, busy } = here ?? {}
  if (!place || !busy || busy.steps === 0) return STANDING
  const sweeps = sweeping(world, state, place, busy.id, config)
  if (sweeps) return sweeps
  const { boards = [] } = world.rooms[roomAt(world, place)]
  const board = boards.find(({ id }) => id === busy.id)
  if (!board) return STANDING
  const [nearest] = standsAtBoard(board, world, state, config).toSorted(
    (one, other) => distance(one.from, place) - distance(other.from, place),
  )
  const { nail = middleOf(board), ...at } = nearest ?? {}
  return { pose: "repair", towards: nail, job: nail, ...at }
}

/** The bank's valuer: who shows him round he looks at, and else what he may put on his list. */
const doneByValuer = (
  world: World,
  { valuer, players, step }: GameState,
  config: Config,
): Doing => {
  const { stop, looks, shown, says } = valuer?.here ?? {}
  const guide = players.find(({ id }) => id === shown?.by)
  const good =
    looks === undefined || stop === undefined ? null : world.goods?.[stop]
  const isTalking = says !== undefined && !isSaidBy(says, step, config)
  return {
    ...{ ...STANDING, pose: isTalking ? "talk" : "stand" },
    towards: guide?.place ?? good ?? null,
  }
}

/** The health inspector: writing, held up by somebody, or saying what they think. */
const doneByInspector = (state: GameState, config: Config): Doing => {
  const { stalled, writes, says } = state.inspector ?? {}
  if (stalled?.by === "coffee") return { ...STANDING, cup: "sips" }
  const isTalking = says !== undefined && !isSaidBy(says, state.step, config)
  if (writes !== undefined) return { ...STANDING, pose: "scold" }
  return stalled || isTalking ? { ...STANDING, pose: "talk" } : STANDING
}

/** Someone who stares at the nearest of the children, but not all as one. */
const appalledBy = (
  world: World,
  state: GameState,
  { id, place }: Player | Guest,
  config: Config,
): Doing => {
  const [nearest] = childrenAt(world, state, 0, config).toSorted(
    (one, other) => distance(one.place, place) - distance(other.place, place),
  )
  const all = [...state.guests, ...state.players].map((each) => each.id)
  return {
    ...{ ...STANDING, pose: "aghast", towards: nearest?.place ?? null },
    ahead: 0.23 * all.indexOf(id),
  }
}

const STOLEN = {
  ...{ towel: "towel", sheets: "cleanLinen", mug: "cup" },
} as const satisfies Record<Loot, Carried>

/** What a guest has in hand who is a thief, or eats in the kitchen at night. */
const takenBy = (guest: Guest): Carried | null => {
  if (guest.cheese?.does === "eats") return "breakfastTray"
  const loot = lootInHand(guest)
  return loot ? STOLEN[loot] : null
}

/** What someone has in hand besides a key, if anything. */
const heldBy = (world: World, state: GameState, id: string) => {
  const held = carriedBy(state, id)
  return held === undefined ? null : kindOf(world, state, held)
}

const holdsKeyOf = ({ keys }: GameState, kind: Who["kind"], id: string) =>
  Object.values(keys).some(
    (holder) => holder !== "rack" && holder.kind === kind && holder.id === id,
  )

/** For how many steps one who has thrown a snowball is seen to. */
const THROWS_FOR = 8

/** One of those in a snowball fight, who swing at whom they throw at. */
const doneByFighter = ({ snowFight, step }: GameState, id: string): Doing => {
  const ball = snowFight?.balls.find(({ by }) => by === id)
  return ball && step - ball.since < THROWS_FOR
    ? { ...STANDING, pose: "scold", towards: ball.to }
    : STANDING
}

export const deedOf = (
  world: World,
  state: GameState,
  { kind, id }: Who,
  config: Config,
): Deed => {
  if (kind === "rider") {
    const does = state.bus?.riders.find((rider) => rider.id === id)?.does
    // From one foot to the other
    const pose = does === "waits" ? "shiver" : "stand"
    return { ...STANDING, pose, holdsKey: false, holds: null }
  }
  if (kind === "visitor") {
    const { place } = visitorAt(world, state, config) ?? {}
    // Over the desk, to whoever is behind it
    const towards = place && { x: place.x, y: place.y - config.unitsPerTile }
    const host = state.players.find(({ talk }) => talk?.guest === id)
    const says = saidByVisitor(world, state, config)
    const isTalking =
      host !== undefined ||
      (says !== null && !isSaidBy(says, state.step, config))
    const isAtDesk = isTalking || isWaiting(state, config)
    return {
      ...{ ...STANDING, pose: isTalking ? "talk" : "stand" },
      towards: host?.place ?? (isAtDesk ? (towards ?? null) : null),
      ...{ holdsKey: holdsKeyOf(state, "guest", id), holds: null },
    }
  }
  if (kind === "fighter")
    return { ...doneByFighter(state, id), holdsKey: false, holds: null }
  const isInUproar = isAghast(world, state, { kind, id }, config)
  const holdsKey = holdsKeyOf(state, kind, id)
  if (kind === "inspector")
    return { ...doneByInspector(state, config), holdsKey: false, holds: null }
  if (kind === "maid") {
    const holds = heldBy(world, state, SALLY)
    return { ...doneByMaid(world, state, config), holdsKey, holds }
  }
  if (kind === "cleaner") {
    const holds = heldBy(world, state, id)
    const does = doneByCleaner(world, state, id as CleanerId, config)
    return { ...does, holdsKey, holds }
  }
  if (kind === "chef") {
    const holds = heldBy(world, state, CHEF)
    return { ...doneByChef(world, state, config), holdsKey, holds }
  }
  if (kind === "handyman")
    return { ...doneByHandyman(world, state, config), holdsKey, holds: null }
  if (kind === "valuer")
    return { ...doneByValuer(world, state, config), holdsKey, holds: null }
  if (kind === "guest") {
    const guest = state.guests.find((each) => each.id === id)
    if (guest && isInUproar)
      return {
        ...appalledBy(world, state, guest, config),
        holdsKey,
        holds: null,
      }
    const looks = state.wedding ? looksAt(world, id, config) : null
    if (guest && looks) {
      const pose = guest.says ? "talk" : "stand"
      return { ...STANDING, pose, towards: looks, holdsKey, holds: null }
    }
    const doing = guest
      ? surprised(
          world,
          doneByGuest(world, state, guest, config),
          state,
          guest,
          config,
        )
      : STANDING
    // Their own luggage, on their way in or out, or what a thief has
    const holds = heldBy(world, state, id) ?? (guest ? takenBy(guest) : null)
    return { ...doing, holdsKey, holds }
  }
  const player = state.players.find((each) => each.id === id)
  if (player && isInUproar) {
    const holds = heldBy(world, state, id)
    return { ...appalledBy(world, state, player, config), holdsKey, holds }
  }
  const doing = player
    ? startled(
        world,
        sighing(
          world,
          state,
          doneByPlayer(world, state, player, config),
          config,
        ),
        state,
        player.place,
        config,
      )
    : STANDING
  return { ...doing, holdsKey, holds: heldBy(world, state, id) }
}

/** How much it counts which hand is further from the wall behind, if at all. */
const OFF_THE_WALL = 0.2

/**
 * The hand to hold a key in for someone who faces this way: the one nearer to
 * the camera, which looks from the south-east, or their body could hide it. If
 * neither is, it is the one to the south-west, as all that stands by a wall is
 * at the back of rooms.
 */
export const carryingSide = (heading: number): Side => {
  const left = { x: Math.cos(heading), z: -Math.sin(heading) }
  return left.x + left.z + OFF_THE_WALL * (left.z - left.x) > 0
    ? "left"
    : "right"
}
