import { THROWS } from "@/src/game/sim/spotter/smoke"
import type { StreetControls } from "@/src/outside/town/session/streetControls"

type Walks = Pick<StreetControls, "update" | "takeInput" | "release">

/** What one does on foot, and G throws down some smoke. */
export const createThrowing = (
  walks: Walks,
  page: EventTarget = window,
): Walks & Readonly<{ dispose: () => void }> => {
  let isThrowing = false
  const onKey = (event: Event) => {
    const { code, repeat } = event as KeyboardEvent
    if (code === "KeyG" && !repeat) isThrowing = true
  }
  page.addEventListener("keydown", onKey)
  return {
    update: walks.update,
    takeInput(told) {
      const input = walks.takeInput(told)
      const throws = isThrowing && input.choice === null
      isThrowing = false
      return throws ? { ...input, choice: THROWS } : input
    },
    release() {
      isThrowing = false
      walks.release()
    },
    dispose: () => page.removeEventListener("keydown", onKey),
  }
}
