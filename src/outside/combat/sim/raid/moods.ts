import type { Foe } from "../yard/state"

/** Whether they know nothing of anybody yet. */
export const isUnaware = ({ mind }: Pick<Foe, "mind">) =>
  mind !== undefined &&
  (mind.mood === "dozes" || mind.mood === "wanders" || mind.mood === "listens")
