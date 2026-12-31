import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { atHome } from "./begin"
import { overnight, TRIPS, wishesFor } from "./wishes"
import { PEOPLE, type Person, type Refuge, type RefugeState } from "./state"

/* What becomes of everybody until the morning. */

/** What they were asked and given is over. */
const slept = (person: Person): Person => {
  const { met: _, ...rest } = person
  void _
  return { ...rest, asked: [], got: [] }
}

export const sleepOver = <S extends RefugeState>(state: S): S => {
  const { refuge, step, yard, players } = state
  const { talk: _, dosed: __, ...rest } = refuge
  void [_, __]
  const { people, ...night } = overnight(refuge)
  return {
    ...state,
    yard: atHome(
      ...([yard.map, yard.seed, players.map(({ id }) => id), step] as const),
      REFUGE.beside,
    ),
    refuge: {
      ...{ ...rest, ...night, phase: "morning", since: step },
      people: Object.fromEntries(
        PEOPLE.map((who) => [who, slept(people[who])]),
      ) as Refuge["people"],
    },
  }
}

/** Up again, on the next day, or at the end of it all. */
export const wakeUp = <S extends RefugeState>(state: S): S => {
  const { refuge, step, yard } = state
  const { wishes, people } = refuge
  const isOver =
    refuge.day >= TRIPS || PEOPLE.every((who) => !people[who].alive)
  if (isOver)
    return { ...state, refuge: { ...refuge, phase: "over", since: step } }
  return {
    ...state,
    refuge: {
      ...refuge,
      ...{ day: refuge.day + 1, phase: "leaving", since: step },
      wishes: wishesFor(refuge, yard.seed, refuge.day + 1, wishes),
    },
  }
}
