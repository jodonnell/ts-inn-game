import type { Ground } from "@/src/outside/combat/sim/raid/ground"
import { heardFrom, type Heard } from "@/src/outside/combat/sim/raid/hearing"
import { isHunter } from "@/src/outside/combat/sim/raid/moods"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { sayingIn, type Saying } from "../yard/hud"
import { LINES } from "../yard/yardWords"

/** What somebody says who mutters, or null for whoever only makes a noise. */
export const sayingOf = (
  { seed, foes }: Pick<Yard, "seed" | "foes">,
  { id, sound, says }: Heard,
): Saying | null => {
  const foe = foes[id]
  if (sound !== "mutters" || !foe || isHunter(foe.kind)) return null
  const kind = foe.mind?.mood === "listens" ? "wonders" : foe.kind
  return {
    ...{ id, kind },
    line: chance(seed, `${id} line`, says, LINES.en[kind].length),
  }
}

/** Who says what of those whom a player can hear. All who are about to run shout. */
export const raidSayingIn = (
  ground: Ground,
  yard: Yard,
  now: number,
  playerId: string,
): readonly Saying[] => {
  const shouts = sayingIn(yard, now, playerId).filter(({ kind }) =>
    ["shout", "calls"].includes(kind),
  )
  const ear = yard.fighters[playerId]
  const mutters = heardFrom(ground, yard, now, ear).flatMap((each) => {
    const says = sayingOf(yard, each)
    return says && !shouts.some(({ id }) => id === says.id) ? [says] : []
  })
  return [...shouts, ...mutters]
}
