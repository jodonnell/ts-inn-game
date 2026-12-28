import { inputOf, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { stepFighter } from "@/src/outside/combat/sim/yard/fighters"
import { fightingOf } from "@/src/outside/combat/sim/yard/input"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { isInDoor, stepLeaving } from "@/src/outside/town/sim/leaving"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { sleepOver, wakeUp } from "./night"
import { SHOT } from "./numbers"
import { stepPeople } from "./people"
import type { RefugeState } from "./state"
import { answered, nearOf, startTalk, stepShot } from "./talk"
import { goOutside, homeFrom } from "./trip"

/* A step of the game in the diner. */

let shut: Arena | null = null
/** The town with that door shut, as nobody leaves by mistake. */
const indoors = (): Arena => {
  if (shut) return shut
  const map = mapOf("refuge")
  const { ways } = arenasOf(map)
  const { door } = map.home
  return (shut = { ...ways, things: [...ways.things, door] })
}

const stepOut = (state: RefugeState, inputs: Inputs): RefugeState => {
  const { step, yard: before, town } = state
  const map = mapOf("refuge")
  const { yard, night } = stepStreet(
    map,
    { yard: before, night: town!.night! },
    step,
    inputs,
  )
  const now = step + 1
  const leaving = stepLeaving(map, { yard, night })
  const next: RefugeState = {
    ...{ ...state, step: now, yard },
    town: { ...town!, night: { ...night, ...leaving.night } },
  }
  if (yard.phase.kind === "lost")
    return now - yard.phase.since >= NIGHT.lost ? homeFrom(next, "fell") : next
  // Whoever runs is through the door before they count as in it.
  const [{ id }] = state.players
  const { area } = map.buildings.find((each) => each.id === "diner")!
  const isIn = isInDoor({ ...map.home, door: area }, yard.fighters[id])
  return leaving.goIn.length > 0 || isIn ? homeFrom(next, "home") : next
}

/** The player walks about in there, and looks where they go. */
const walked = (
  { yard }: RefugeState,
  id: string,
  inputs: Inputs,
  now: number,
): RefugeState["yard"] => {
  const { moveX, moveY, interactPressed, interactHeld, choice, fight } =
    fightingOf(inputs, id)
  const before = yard.fighters[id]
  const { fighter } = stepFighter(
    ...([indoors(), yard.seed, id, before] as const),
    {
      ...{ moveX, moveY, interactPressed, interactHeld, choice },
      fight: {
        aim: before.way,
        ...(fight?.way !== undefined && { way: fight.way }),
      },
    },
    ...([now, RAID_YARD] as const),
  )
  return { ...yard, fighters: { ...yard.fighters, [id]: fighter } }
}

const stepHome = (
  state: RefugeState,
  id: string,
  input: PlayerInput,
  inputs: Inputs,
): RefugeState => {
  const now = state.step + 1
  const { refuge } = state
  if (refuge.shot)
    return {
      ...{ ...state, step: now },
      refuge: stepShot(refuge, input.interactHeld, SHOT),
    }
  const people = stepPeople(refuge, state.yard.fighters[id], now)
  if (refuge.talk) {
    const next = { ...state, step: now, refuge: { ...refuge, people } }
    if (input.choice === null) return next
    if (refuge.talk.with === "door" && input.choice === "go")
      return refuge.phase === "leaving" ? goOutside(next) : next
    if (refuge.talk.with === "bed" && input.choice === "sleep")
      return refuge.phase === "evening" ? sleepOver(next) : next
    return { ...next, refuge: answered(next.refuge, input.choice) }
  }
  const yard = walked(state, id, inputs, now)
  const next = { ...state, step: now, yard, refuge: { ...refuge, people } }
  const near = input.interactPressed ? nearOf(next) : null
  return near ? { ...next, refuge: startTalk(next.refuge, near) } : next
}

export const tickRefuge = (state: RefugeState, inputs: Inputs): RefugeState => {
  const [{ id }] = state.players
  const input = inputOf(inputs, id)
  switch (state.refuge.phase) {
    case "out":
      return stepOut(state, inputs)
    case "leaving":
    case "evening":
      return stepHome(state, id, input, inputs)
    case "morning":
    case "over": {
      const next = { ...state, step: state.step + 1 }
      const isUp = state.refuge.phase === "morning" && input.choice === "wake"
      return isUp ? wakeUp(next) : next
    }
  }
}
