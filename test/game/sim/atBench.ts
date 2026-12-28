import { packOf } from "@/src/outside/town/sim/packing"
import type { WholeState } from "@/src/game/sim/state"
import { wayToDesk } from "@/src/sim/beds"
import { innWorld } from "@/src/sim/rooms"
import { atTime, begun, livingHere, withAt, withTown } from "./days"

/** One afternoon with the armorer at his work, everybody beside him, and that much metal in the chest. */
export const besideArmorer = (
  players: readonly string[] = ["ann"],
  metal = 0,
  money = 1000,
): WholeState => {
  const lives = livingHere(atTime(begun(players), 14 * 60), {
    armorer: { thanked: players },
  })
  const room = Object.keys(lives.livedIn!)[0]
  const place = wayToDesk(innWorld, room)!.down
  const armorer = { ...lives.town!.residents.armorer!, place }
  const { people } = lives.town!
  const at = withTown(lives, {
    residents: { armorer },
    heard: ["armorer", "baker", "villa"],
    people: Object.fromEntries(
      Object.entries(people).map(([id, each]) => [id, { ...each, blue: 1 }]),
    ),
    chest: packOf(
      Array.from({ length: metal }, () => "metal" as const),
      { columns: 8, rows: 5 },
    ),
  })
  const near = withAt(at, wayToDesk(innWorld, room)!.beside)
  return { ...near, takenBefore: near.takenBefore + money }
}
