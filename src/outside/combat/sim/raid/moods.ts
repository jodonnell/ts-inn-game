import type { Foe, FoeKind, HunterKind } from "../yard/state"
import type { Mood } from "./state"

const UNAWARE: ReadonlySet<Mood> = new Set<Mood>([
  ...(["dozes", "wanders", "listens", "hunts"] as const),
])

/** Whether they know nothing of anybody yet. */
export const isUnaware = ({ mind }: Pick<Foe, "mind">) =>
  mind !== undefined && UNAWARE.has(mind.mood)

/** Whether they are here to find somebody: see hunting.ts. */
export const isHunter = (kind: FoeKind): kind is HunterKind =>
  kind === "clay" || kind === "glazed"
