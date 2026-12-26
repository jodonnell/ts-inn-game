import type { CleanerId, Config, ExtraId } from "./config"
import { daysHeld, holdsOn, turnedOn } from "./extras"
import { seedRandom } from "@/src/shared/sim/random"
import type { GameState } from "./state"
import type { Wing, World } from "./world"

/*
 * Lyle the handyman is hired in the shop by the day, for all players, and let go there. As
 * with what Sally is paid more for (extras.ts), either holds from the next day on, and he
 * costs nothing until the evening of the first day that he is hired for. What he does is in
 * handyman.ts. There is nothing of him in the state until he is hired for the first time.
 *
 * So it is with whoever cleans a wing, from the evening before that opens on: what they do
 * is in cleaners.ts. And so it is with the chef, from the evening on which the inn has a kitchen.
 */

export const LYLE = "lyle" as const

/** The chef. */
export const CHEF = "auguste" as const

/** Everybody who can be hired by the day. */
export type Hand = typeof LYLE | typeof CHEF | CleanerId

/** All who clean a wing, */
export const cleanersIn = ({ cleaners }: Config): readonly CleanerId[] =>
  Object.keys(cleaners) as CleanerId[]

/** and the wing that is theirs, whether the inn has it or not. */
export const wingOf = (
  { wings = {} }: Pick<World, "wings">,
  id: CleanerId,
): Wing | undefined =>
  Object.values(wings).find(({ cleaner }) => cleaner === id)

/** Those whom the inn can hire on the evening of a day: their wing is open the next. */
export const cleanersForHire = (
  world: Pick<World, "wings">,
  { wings = {} }: Pick<GameState, "wings">,
  day: number,
  config: Config,
): readonly CleanerId[] =>
  cleanersIn(config).filter((id) =>
    Object.entries(world.wings ?? {}).some(
      ([name, { cleaner }]) =>
        cleaner === id &&
        Object.hasOwn(wings, name) &&
        wings[name].opensOn <= day + 1,
    ),
  )

/** What is picked in the shop to hire him, and to let him go. */
export type HireId = Hand | `end:${Hand}`
export const letGoIdOf = <T extends Hand>(hand: T): `end:${T}` => `end:${hand}`
export const LETS_GO = letGoIdOf(LYLE)

/** What Sally has an opinion on as it changes: see grumbling.ts. */
export type TellId = ExtraId | typeof LYLE

/** The days as of which such a thing holds, and doesn't any more, by turns. */
export const daysOfTell = (
  { extras, handyman }: Pick<GameState, "extras" | "handyman">,
  id: TellId,
): readonly number[] => (id === LYLE ? handyman?.hired : extras[id]) ?? []

type Hiring = Pick<GameState, "handyman">
type Cleaners = Pick<GameState, "cleaners">

/** Whether one who cleans a wing is hired for a day, as far as it is agreed by now. */
export const isCleanerOn = (
  { cleaners }: Cleaners,
  id: CleanerId,
  day: number,
): boolean => holdsOn(cleaners?.[id]?.hired ?? [], day)

/** All of them once one is hired on the evening of a day, or let go if they were. */
export const changeCleaner = (
  { cleaners }: Cleaners,
  id: CleanerId,
  day: number,
): NonNullable<GameState["cleaners"]> => {
  const { hired, ...her } = cleaners?.[id] ?? { hired: [] }
  return { ...cleaners, [id]: { ...her, hired: turnedOn(hired, day) } }
}

/** What one of them is paid for a day. */
export const cleanerPayOn = (
  state: Cleaners,
  id: CleanerId,
  day: number,
  { cleaners }: Config,
): number => (isCleanerOn(state, id, day) ? cleaners[id].perDay : 0)

type TheChef = Pick<GameState, "chef">

/** Whether the chef is hired for a day, as far as it is agreed by now. */
export const isChefOn = ({ chef }: TheChef, day: number): boolean =>
  holdsOn(chef?.hired ?? [], day)

/** The chef once he is hired on the evening of a day, or let go if he was. */
export const changeChef = (
  { chef = { hired: [] } }: TheChef,
  day: number,
): NonNullable<GameState["chef"]> => ({
  ...chef,
  hired: turnedOn(chef.hired, day),
})

/** What the chef is paid for a day. */
export const chefPayOn = (
  state: TheChef,
  day: number,
  { chef }: Config,
): number => (isChefOn(state, day) ? chef.perDay : 0)

/** Whether he is hired for a day, as far as it is agreed by now. */
export const isHiredOn = ({ handyman }: Hiring, day: number): boolean =>
  holdsOn(handyman?.hired ?? [], day)

/** Whether a day is the first without him, after one or more with him. */
export const isJustLetGo = (state: Hiring, day: number): boolean =>
  (state.handyman?.hired.includes(day) ?? false) && !isHiredOn(state, day)

/** Him once he is hired on the evening of a day, or let go if he was. */
export const changeHire = (
  { handyman, maid }: Pick<GameState, "handyman" | "maid">,
  day: number,
): NonNullable<GameState["handyman"]> => {
  // Any seed will do that isn't Sally's, so that nothing else is drawn in another way.
  const him = handyman ?? {
    ...{ hired: [], random: seedRandom(~maid.random - 1), day },
  }
  return { ...him, hired: turnedOn(him.hired, day) }
}

/** What he costs on a day on which he is hired and paid. */
export const hireCostOn = (
  { handyman }: Hiring,
  day: number,
  { handyman: { perDay }, stories: { sally } }: Config,
): number => perDay + (day >= (handyman?.raised ?? Infinity) ? sally.raise : 0)

/** What he is paid for a day. */
export const hirePayOn = (
  state: Hiring,
  day: number,
  config: Config,
): number =>
  isHiredOn(state, day) && !state.handyman?.unpaid?.includes(day)
    ? hireCostOn(state, day, config)
    : 0

/** And for all days until this one, and with it. */
export const hirePayUntil = (
  state: Hiring,
  day: number,
  { handyman, stories: { sally } }: Config,
): number => {
  const { hired = [], unpaid = [], raised } = state.handyman ?? {}
  const without = unpaid.filter((each) => each <= day).length
  const withMore =
    raised === undefined || raised > day
      ? 0
      : daysHeld(hired, day) - daysHeld(hired, raised - 1)
  return (
    handyman.perDay * (daysHeld(hired, day) - without) + sally.raise * withMore
  )
}

/** What all who are hired by the day are paid for one, */
export const staffPayOn = (
  state: Hiring & Cleaners & TheChef,
  day: number,
  config: Config,
): number =>
  cleanersIn(config).reduce(
    (sum, id) => sum + cleanerPayOn(state, id, day, config),
    hirePayOn(state, day, config) + chefPayOn(state, day, config),
  )

/** and for all days until this one, and with it. */
export const staffPayUntil = (
  state: Hiring & Cleaners & TheChef,
  day: number,
  config: Config,
): number =>
  cleanersIn(config).reduce(
    (sum, id) =>
      sum +
      config.cleaners[id].perDay *
        daysHeld(state.cleaners?.[id]?.hired ?? [], day),
    hirePayUntil(state, day, config) +
      config.chef.perDay * daysHeld(state.chef?.hired ?? [], day),
  )
