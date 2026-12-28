import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { TILE, type LootId } from "@/src/outside/town/sim/place"
import { packOf } from "@/src/outside/town/sim/packing"
import { beginRefuge } from "@/src/game/sim/refuge/begin"
import { homeFrom } from "@/src/game/sim/refuge/trip"
import type { PersonId, RefugeState } from "@/src/game/sim/refuge/state"
import { talkOf } from "@/src/game/sim/refuge/talk"
import { tickRefuge } from "@/src/game/sim/refuge/tick"

/* What the tests of the refuge share: somebody who comes home with things, and talks to people. */

export const ID = "p1"
export const begin = (seed = 3) => beginRefuge({ seed, players: [ID] })

export const step = (
  state: RefugeState,
  input: Partial<PlayerInput> = {},
): RefugeState => tickRefuge(state, { [ID]: { ...NO_INPUT, ...input } })

export const wait = (state: RefugeState, steps: number): RefugeState =>
  Array.from({ length: steps }).reduce<RefugeState>((now) => step(now), state)

/** Out of the door, as one is asked there. */
export const goOut = (state: RefugeState) =>
  choose(at(state, REFUGE.inside), "go")

/** Home with this in the backpack, on the evening of the day that it is. */
export const homeWith = (
  state: RefugeState,
  what: readonly LootId[],
  how: "home" | "fell" = "home",
): RefugeState => {
  const out = state.refuge.phase === "out" ? state : goOut(state)
  const { night } = out.town!
  const packs = { [ID]: packOf(what, 24) }
  return homeFrom(
    { ...out, town: { ...out.town!, night: { ...night!, packs } } },
    how,
  )
}

/** The player there, who presses E. */
export const at = (
  state: RefugeState,
  { x, y }: Readonly<{ x: number; y: number }>,
): RefugeState => {
  const { yard } = state
  const own = { ...yard.fighters[ID], x: x * TILE, y: y * TILE }
  return step(
    { ...state, yard: { ...yard, fighters: { [ID]: own } } },
    { interactPressed: true },
  )
}

export const talkTo = (state: RefugeState, who: PersonId) => {
  const { x, y } = state.refuge.people[who]
  return at(state, { x: x / TILE, y: y / TILE })
}

export const choose = (state: RefugeState, choice: string): RefugeState => {
  const talk = talkOf(state.refuge)
  if (!talk?.choices.includes(choice))
    throw new Error(`No ${choice} among ${talk?.choices.join(", ")}`)
  return step(state, { choice })
}

/** Goes to them, says this, and leaves. */
export const tell = (
  state: RefugeState,
  who: PersonId,
  ...choices: readonly string[]
) => {
  const said = choices.reduce(choose, talkTo(state, who))
  return said.refuge.talk ? choose(said, "bye") : said
}

/** Holds E for so many steps, and lets go. */
export const press = (state: RefugeState, steps: number) =>
  step(
    Array.from({ length: steps }).reduce<RefugeState>(
      (now) => step(now, { interactHeld: true }),
      // It was let go since the last time.
      step(state),
    ),
  )

export const sleep = (state: RefugeState) => {
  const isTalking = state.refuge.talk !== undefined
  const free = isTalking ? choose(state, "bye") : state
  return choose(at(free, REFUGE.bed), "sleep")
}
export const wake = (state: RefugeState) => step(state, { choice: "wake" })
