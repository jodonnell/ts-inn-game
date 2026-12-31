import { GOOD_FOR } from "@/src/game/sim/refuge/numbers"
import { countedOf } from "@/src/game/ui/refuge/words"
import { isArm } from "@/src/outside/town/sim/arming"
import { FOUND, ROUNDS } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"
import { townWordsOf, type TripWords } from "@/src/outside/town/ui/townWords"

/* What who walks reads out there, where nobody has any use for money. */

const { uses } = townWordsOf("en")

const useOf = (what: LootId): string => {
  if (what === "bandage")
    return "gives you your hearts back. Out of this window, press F, and neither run nor shoot for three seconds"
  if (isArm(what) || Object.hasOwn(ROUNDS, what)) return uses[what]
  const good = GOOD_FOR[what]
  // As it is called in there
  return good
    ? `in the diner: ${countedOf({ [good[0]]: good[1] })}`
    : "nobody in the diner has any use for it"
}

export const TRIP: TripWords = {
  uses: Object.fromEntries(
    (Object.keys(FOUND) as readonly LootId[]).map((what) => [
      what,
      useOf(what),
    ]),
  ) as TripWords["uses"],
  toCome: (many) => `Still looking: ${many} more to come`,
  tips: {
    walk: [
      { keys: "WASD", pad: "L", does: "walk" },
      { keys: "Shift", pad: "LS", does: "run" },
      { keys: "Mouse", pad: "R", does: "look" },
    ],
    shoot: [
      { keys: "Left button", pad: "RT", does: "shoot" },
      { keys: "Space", pad: "B", does: "roll" },
    ],
  },
}
