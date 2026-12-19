import { readName } from "@/src/net/messages"
import { createToken, isToken } from "@/src/net/rooms"

const NAME = "inn-game/name"
const ROOM = "inn-game/room"

/** Keeps texts in the browser, or only in this page where that isn't allowed. */
const createStore = (open: () => Storage) => {
  const own = new Map<string, string>()
  return {
    get(key: string) {
      try {
        return open().getItem(key) ?? own.get(key) ?? ""
      } catch {
        return own.get(key) ?? ""
      }
    },
    set(key: string, text: string) {
      own.set(key, text)
      try {
        if (text) open().setItem(key, text)
        else open().removeItem(key)
      } catch {
        // It is in this page.
      }
    },
  }
}

const readRoom = (text: string): Partial<{ code: string; token: unknown }> => {
  try {
    return (JSON.parse(text) as object | null) ?? {}
  } catch {
    return {}
  }
}

/** What is remembered of the player, in this browser and nowhere else. */
export const createMemory = () => {
  const browser = createStore(() => window.localStorage)
  /** It outlasts a reload, and goes with the window. */
  const thisWindow = createStore(() => window.sessionStorage)
  return {
    name: () => readName(browser.get(NAME)),
    keepName: (typed: string) => browser.set(NAME, readName(typed)),
    /**
     * What this window says to get its place in a room, and to get it back.
     * Never show or log it.
     */
    tokenFor(code: string): string {
      const kept = readRoom(thisWindow.get(ROOM))
      if (kept.code === code && isToken(kept.token)) return kept.token
      const token = createToken()
      thisWindow.set(ROOM, JSON.stringify({ code, token }))
      return token
    },
  }
}
export type Memory = ReturnType<typeof createMemory>
