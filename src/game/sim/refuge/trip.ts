import { roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isArm } from "@/src/outside/town/sim/arming"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { whatIn } from "@/src/outside/town/sim/packing"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { atHome } from "./begin"
import { placesWith } from "./making"
import { GOOD_FOR, OUTDOORS } from "./numbers"
import { POSTS } from "./people"
import type { Bag, Person, PersonId, Refuge, RefugeState } from "./state"

/* Out of the diner, and back into it. */

export const goOutside = <S extends RefugeState>(state: S): S => {
  const { refuge, step, players, town } = state
  const { talk: _, fell: __, ...rest } = refuge
  void [_, __]
  const { map, seed } = state.yard
  const { yard, night } = beginStreet(mapOf(map), {
    ...{ step, owns: [], places: placesWith(refuge) },
    seed: chance(seed, "trip", refuge.day, 2 ** 32),
    players: players.map(({ id }) => ({
      ...{ id, meals: [], pack: refuge.pack },
      ...(refuge.ate && { blue: { left: 1, most: 1 } }),
      ...(refuge.rounds && {
        kept: {
          arms: whatIn(refuge.pack).filter(isArm),
          rounds: refuge.rounds,
        },
      }),
    })),
  })
  const long = refuge.machine === "dead" ? OUTDOORS.bad : OUTDOORS.clean
  const outdoors = Object.fromEntries(players.map(({ id }) => [id, long]))
  return {
    ...state,
    yard: { ...yard, map, seed },
    town: { ...town!, nights: refuge.day, night: { ...night, outdoors } },
    refuge: { ...rest, phase: "out", since: step },
  }
}

/** It stays with one: it is for out there. */
const isKept = (what: Parameters<typeof isArm>[0]) =>
  isArm(what) || what === "bandage"

/** At home again: through the door with what one has, or carried in without any of it. */
export const homeFrom = <S extends RefugeState>(
  state: S,
  how: "home" | "fell",
): S => {
  const { refuge, step, players, town, yard } = state
  const [{ id }] = players
  const { night, ...rest } = town!
  const pack = how === "home" ? night!.packs[id] : []
  const bag: Record<keyof Bag, number> = { ...refuge.bag }
  for (const each of whatIn(pack)) {
    const [what, many] = GOOD_FOR[each] ?? []
    if (what) bag[what] += many!
  }
  const isUp = how === "home"
  const people = Object.fromEntries(
    Object.entries(refuge.people).map(([who, person]: [string, Person]) => [
      who,
      person.alive && POSTS[who as PersonId].meets
        ? { ...person, met: step }
        : person,
    ]),
  ) as Refuge["people"]
  const { rounds: _, ...others } = refuge
  void _
  // Where one goes out for longer, what it ran on is used up by now.
  const isStill = refuge.wishes !== undefined && refuge.machine === "tonight"
  return {
    ...state,
    yard: atHome(
      ...([yard.map, yard.seed, players.map((each) => each.id), step] as const),
      isUp ? REFUGE.inside : REFUGE.beside,
    ),
    town: rest,
    refuge: {
      ...{ ...others, phase: "evening", since: step, bag, people, ate: false },
      ...(isStill && { machine: "dead" as const }),
      pack: pack.filter(({ what }) => isKept(what)),
      ...(isUp ? { rounds: roundsOf(yard.fighters[id]) } : { fell: true }),
    },
  }
}
