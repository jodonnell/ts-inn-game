import type { Rarity } from "@/src/outside/town/sim/gives"

/** What color something has by how rare it is. */
export const RARITY_COLORS: Readonly<Record<Rarity, string>> = {
  common: "#cfc8bb",
  uncommon: "#7fd08a",
  rare: "#6fb3ff",
  odd: "#ffb84a",
}
