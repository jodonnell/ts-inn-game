import { drawnTo } from "./hunters"
import { HUNT } from "./numbers"
import { GADGETS, gadgetAt, KINDS } from "./places"
import type { SpotterState, TwistedYard } from "./state"

/* What the pilot sets off from the drone, for who hunts to go and see. */

/** How many steps it still rests for. */
export const restsFor = (
  { hunt: { rang }, step }: Pick<SpotterState, "hunt" | "step">,
  { id, kind }: (typeof GADGETS)[number],
) =>
  rang[id] === undefined ? 0 : Math.max(0, rang[id] + KINDS[kind].rests - step)

/** The numbers of those that sound now. */
export const soundsIn = ({
  hunt: { rang },
  step,
}: Pick<SpotterState, "hunt" | "step">): readonly number[] =>
  GADGETS.flatMap(({ id, kind }, i) =>
    rang[id] !== undefined && step < rang[id] + KINDS[kind].lasts ? [i] : [],
  )

/** What was set off when, with what the pilot asks for in this step, if anything. */
export const rangWith = (
  state: SpotterState,
  asked: string | undefined,
): SpotterState["hunt"]["rang"] => {
  const { hunt, step } = state
  const gadget = GADGETS.find(({ id }) => id === asked)
  return gadget && restsFor(state, gadget) === 0
    ? { ...hunt.rang, [gadget.id]: step + 1 }
    : hunt.rang
}

/** Has those who hunt go to what sounds, if they have the sense for it: at once as it begins, and then if they have nobody to go after. */
export const lured = (
  yard: TwistedYard,
  rang: SpotterState["hunt"]["rang"],
  now: number,
): TwistedYard =>
  GADGETS.reduce((before, { id, kind }, i) => {
    const since = now - (rang[id] ?? -Infinity)
    const { lasts, heard } = KINDS[kind]
    if (since >= lasts || since % HUNT.calls !== 0) return before
    return drawnTo(before, gadgetAt(yard.map, i), now, {
      ...{ heard, isFirst: since === 0, senses: KINDS[kind].for },
    })
  }, yard)
