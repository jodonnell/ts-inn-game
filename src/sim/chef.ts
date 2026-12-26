import { ordersIn } from "./breakfast"
import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import { chefTaskOf, type ChefTask } from "./chefsWork"
import type { Config } from "./config"
import { traysLeft, trayIdsOf } from "./cooking"
import { holdsOn } from "./extras"
import { isAtTask, spotFor } from "./housework"
import { isKitchenOpen } from "./kitchen"
import { kitchenPiece } from "./pass"
import type { Chef, GameState } from "./state"
import { walkTowards, walkToGoal } from "./strolling"
import { middleOf, type Place, type World } from "./world"

/*
 * Auguste, the chef: hired by the day in the shop, see hiring.ts, once there is a kitchen. He
 * comes in before the first breakfast is due, and is never anywhere but in the kitchen or on
 * his way there or home. With nothing to do he sits down on his stool, has a coffee, and goes
 * home early.
 */

type Here = NonNullable<Chef["here"]>

const withHim = (state: GameState, here: Here | undefined): GameState => {
  const { here: _, ...chef } = state.chef!
  void _
  return { ...state, chef: here ? { ...chef, here } : chef }
}

const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

const paceOf = (config: Config): Config => ({
  ...config,
  guestSpeed: config.chef.speed,
})

/** Where he sits, and where he stands before he does and after. */
const seatOf = (world: World, config: Config) => {
  const stool = kitchenPiece(world, "stool")!
  return {
    on: middleOf(stool),
    beside: spotFor(world, { at: stool, room: world.kitchen! }, config),
  }
}

/** The state after a step of the way to a place, through any doors, or there. */
const walk = (
  world: World,
  state: GameState,
  { busy: _, ...here }: Here,
  goal: Place,
  config: Config,
): GameState => {
  void _
  const pace = paceOf(config)
  if (here.sits) {
    // Off the stool first
    const { beside } = seatOf(world, config)
    const place = walkTowards(here.place, beside, pace).end
    const { sits: __, ...up } = here
    void __
    return withHim(state, { ...(isAt(place, beside) ? up : here), place })
  }
  const { through: _through, ...rest } = here
  void _through
  const walked = walkToGoal(world, state, here, goal, pace)
  const { place, through, doors } = walked
  return {
    ...withHim(state, { ...rest, place, ...(through && { through }) }),
    doors,
  }
}

/** The state after a step of a task, or of the way to it. */
const work = (
  world: World,
  state: GameState,
  here: Here,
  task: ChefTask,
  config: Config,
): GameState => {
  if (here.through || here.sits || !isAtTask(world, here.place, task, config))
    return walk(world, state, here, spotFor(world, task, config), config)
  const { busy, ...rest } = here
  const steps = (busy?.id === task.id ? busy.steps : 0) + 1
  return steps < task.steps
    ? withHim(state, { ...rest, busy: { id: task.id, steps } })
    : task.done(withHim(state, rest), here.place)
}

/** The state after a step of his on the stool, or of the way to it. */
const sit = (
  world: World,
  state: GameState,
  here: Here,
  isDone: boolean,
  config: Config,
): GameState => {
  const { on, beside } = seatOf(world, config)
  if (!here.sits && (here.through || !isAt(here.place, beside)))
    return walk(world, state, here, beside, config)
  const { busy: _, ...rest } = here
  void _
  if (!isAt(here.place, on)) {
    const place = walkTowards(here.place, on, paceOf(config)).end
    return withHim(state, { ...rest, place, sits: true })
  }
  const { coffee = 0 } = here
  // The coffee is for afterwards, and one is enough.
  const had = isDone ? Math.min(coffee + 1, config.chef.coffeeSteps) : coffee
  return withHim(state, { ...rest, ...(had > 0 && { coffee: had }) })
}

/** The state after a step of his on the way home. */
const goHome = (
  world: World,
  state: GameState,
  here: Here,
  day: number,
  config: Config,
): GameState => {
  const wayOut = world.wayOut!
  if (here.through || here.sits || !isAt(here.place, wayOut))
    return walk(world, state, here, wayOut, config)
  const gone = withHim(state, undefined)
  return { ...gone, chef: { ...gone.chef!, wentOn: day } }
}

/** Whether all trays are on their shelf, so that none will come back to be washed up. */
const areTraysBack = (state: GameState, config: Config): boolean =>
  traysLeft(state, config) === trayIdsOf(config).length

/** The state after a step of his, if there is anybody hired. */
export const stepChef = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { chef } = state
  if (!chef || !world.wayOut || !isKitchenOpen(state, config)) return state
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  const minute = now - day * MINUTES_PER_DAY
  const { comes, goes, coffeeSteps } = config.chef
  const isDue = holdsOn(chef.hired, day) && minute >= comes && minute < goes
  const { here } = chef
  if (!here)
    return isDue && chef.wentOn !== day
      ? withHim(state, { place: world.wayOut })
      : state
  const { task, isMoreToCome } = chefTaskOf(world, state, isDue, config)
  if (task) return work(world, state, here, task, config)
  const isDone = !isMoreToCome && ordersIn(state).length === 0
  const isOver = isDone && (here.coffee ?? 0) >= coffeeSteps
  return isDue && !(isOver && areTraysBack(state, config))
    ? sit(world, state, here, isDone, config)
    : goHome(world, state, here, day, config)
}
