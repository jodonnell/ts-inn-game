import { onPlan } from "@/src/game/sim/refuge/places"
import { stepPeople } from "@/src/game/sim/refuge/people"
import { sleepOver, wakeUp } from "@/src/game/sim/refuge/night"
import { stepOwn } from "@/src/game/sim/refuge/tick"
import { inputOf, type Inputs } from "@/src/shared/sim/input"
import { asOne, ofBoth, silent } from "./seats"
import type { SpotterState } from "./state"
import { atDesk, goOutThere } from "./trip"

/* Both of them in the diner: each walks about and talks as in the refuge, at the same time. */

/** Nobody goes on with the needle once there is no more medicine, or no need of it. */
const withoutIdle = (state: SpotterState): SpotterState => {
  const { refuge, own } = state
  const isOver = refuge.dosed || refuge.bag.medicine <= 0
  if (!isOver || !Object.values(own).some(({ shot }) => shot)) return state
  return {
    ...state,
    own: Object.fromEntries(
      Object.entries(own).map(([id, { shot, talk, ate }]) => [
        ...[id, { ate, ...(talk && !shot && { talk }) }],
      ]),
    ),
  }
}

const sleeps = (state: SpotterState, id: string): SpotterState => {
  const night = sleepOver(asOne(state, id))
  return atDesk(
    { ...night, players: state.players, own: silent(state.own) },
    ...state.players.flatMap((each) => (each.id === id ? [] : [each.id])),
  )
}

export const stepIndoors = (
  before: SpotterState,
  inputs: Inputs,
): SpotterState => {
  const { players, refuge, yard, own } = before
  const now = before.step + 1
  if (refuge.phase === "morning" || refuge.phase === "over") {
    const next = { ...before, step: now }
    const isUp =
      refuge.phase === "morning" &&
      players.some(({ id }) => inputOf(inputs, id).choice === "wake")
    return isUp ? wakeUp(next) : next
  }
  const people = stepPeople(
    refuge.people,
    players.map(({ id }) => ({
      at: onPlan(yard.map, yard.fighters[id]),
      with: own[id]?.talk?.with,
    })),
    now,
  )
  let state: SpotterState = {
    ...{ ...before, step: now, refuge: { ...refuge, people } },
  }
  for (const { id } of players) {
    let isAsleep = false
    /** Who goes out now, if anybody. */
    let gone: string | undefined
    const friend = players.find((each) => each.id !== id)?.id
    const one = stepOwn(asOne(state, id), inputs, {
      goOut: (each) => ((gone = id), each),
      fly: (each) => ((gone = friend), each),
      sleep: (each) => ((isAsleep = true), each),
    })
    if (gone !== undefined) return goOutThere(state, gone)
    if (isAsleep) return sleeps(state, id)
    state = ofBoth(one, state)
  }
  return withoutIdle(state)
}
