import { RESCUED } from "@/src/outside/town/sim/place"
import type { Town } from "./state"

/** The town without the guest who tells of the first who is shut in there, if that one is home already. */
export const stepTeller = (town: Town): Town => {
  if (town.teller === undefined || !town.residents[RESCUED[0]]) return town
  const { teller: _, ...rest } = town
  void _
  return rest
}
