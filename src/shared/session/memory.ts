import { readName } from "@/src/shared/net/messages"
import { createToken, isToken } from "@/src/shared/net/rooms"

const NAME = "inn-game/name"
const ROOM = "inn-game/room"
const HOSTED = "inn-game/hosted"
const MUSIC = "inn-game/music"

/** How loud the player wants the music, the first being what it is until they say. */
export const MUSIC_SETTINGS = ["on", "quiet", "off"] as const
export type MusicSetting = (typeof MUSIC_SETTINGS)[number]
/** As shares of its usual loudness */
export const MUSIC_VOLUMES = {
  ...{ on: 1, quiet: 0.4, off: 0 },
} as const satisfies Record<MusicSetting, number>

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

/** The token that a store has for a room, if any. */
const readToken = (text: string, code: string): string | null => {
  try {
    const kept = JSON.parse(text) as Partial<{ code: string; token: unknown }>
    return kept?.code === code && isToken(kept.token) ? kept.token : null
  } catch {
    return null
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
    music: (): MusicSetting =>
      MUSIC_SETTINGS.find((each) => each === browser.get(MUSIC)) ??
      MUSIC_SETTINGS[0],
    keepMusic: (setting: MusicSetting) => browser.set(MUSIC, setting),
    /** The code of the last room that a window of this browser has opened. */
    keepHosted: (code: string) => browser.set(HOSTED, code),
    isHostedHere: (code: string) => browser.get(HOSTED) === code,
    /**
     * What this window says to get its place in a room, and to get it back. If
     * it is new, it takes over the place of one that was closed.
     * Never show or log it.
     */
    tokenFor(code: string): string {
      const token =
        readToken(thisWindow.get(ROOM), code) ??
        readToken(browser.get(ROOM), code) ??
        createToken()
      browser.set(ROOM, "")
      thisWindow.set(ROOM, JSON.stringify({ code, token }))
      return token
    },
    /**
     * Forgets this window's token, as it has no place in the room. The next one
     * may be handed on by the window that has.
     */
    dropToken: () => thisWindow.set(ROOM, ""),
    /**
     * Leaves this window's token for the next, as it closes. While both are open
     * they are two players, so it isn't shared before.
     */
    handOn() {
      const token = thisWindow.get(ROOM)
      if (token) browser.set(ROOM, token)
    },
  }
}
export type Memory = ReturnType<typeof createMemory>
