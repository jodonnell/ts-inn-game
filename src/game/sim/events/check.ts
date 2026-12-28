import { ownField } from "@/src/shared/sim/input"
import { NEW_EVENTS } from "./list"

/* Whether data from a friend's window is right in what the events of a town have to do with. */

const isNew = (id: unknown): boolean => NEW_EVENTS.some((one) => one.id === id)

/**
 * A state as the inn by itself can check it: without the names of events in it that only a
 * game with a town has. Whatever else is wrong stays so.
 */
export const withInnsOwn = <T extends object>(data: T): T => {
  const troubles = ownField(data, "troubles")
  const [due, seen] = [ownField(troubles, "due"), ownField(troubles, "seen")]
  if (!Array.isArray(due) || !Array.isArray(seen)) return data
  const own = {
    due: due.filter((each) => !isNew(ownField(each, "id"))),
    seen: seen.filter((id) => !isNew(id)),
  }
  return { ...data, troubles: { ...(troubles as object), ...own } }
}
