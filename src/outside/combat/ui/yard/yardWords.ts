import type { Blue } from "@/src/outside/combat/sim/yard/state"

/* All that is said and written in the yard. It is kept apart from the words of the inn. */

export type LineKind =
  | ("runner" | "spitter" | "last" | "shout")
  // Only where one goes out
  | ("hider" | "caller" | "wonders" | "calls")

type YardWords = Readonly<{
  wave: (number: number) => string
  lastWave: string
  lastName: string
  lost: string
  won: string
  again: string
  wait: string
  /** By the key or the button that is held for it. */
  help: (key: string) => string
  helped: string
  loading: string
  hearts: (left: number, most: number, blue?: Blue) => string
  rounds: (left: number, most: number) => string
  friend: string
  keys: readonly (readonly [string, string])[]
}>

export const LINES: Readonly<Record<LineKind, readonly string[]>> = {
  runner: [
    "Is breakfast... still on...",
    "I asked for... a late check-out...",
    "My key card... stopped working...",
    "Eleven o'clock... is not... morning...",
    "Where is... the shuttle...",
    "I never touched... the minibar...",
    "One more... night...",
    "Somebody took... my towel...",
  ],
  spitter: [
    "This coffee... is cold...",
    "Two stars... two...",
    "There is a hair... in my...",
    "I'd like to speak... to the manager...",
    "The soup... was sour...",
    "Do you call this... orange juice...",
    "I shall write... a review...",
    "The pillows... too soft...",
  ],
  last: [
    "I have been here... since 1974...",
    "Put it... on my room...",
    "I know... the owner...",
    "What... bill...",
  ],
  shout: ["Excuse me!!", "Hello?!", "Service!!", "HEY!"],
  hider: [
    "Mine... all mine...",
    "Nobody touches... the luggage...",
    "Is there... a porter...",
    "Seven pieces... seven...",
  ],
  caller: [
    "Who is... in charge here...",
    "I want... a name...",
    "This is... unacceptable...",
    "My husband... is a lawyer...",
  ],
  calls: ["MANAGER!!", "I WANT THE MANAGER!!", "OVER HERE!! HERE!!"],
  wonders: ["Hm?", "Is somebody... there?", "Room service?", "Hello...?"],
}

export const YARD_WORDS: YardWords = {
  wave: (number) => `Wave ${number}`,
  lastWave: "The last guest",
  lastName: "Has never checked out",
  lost: "You have been checked out",
  won: "Everybody has checked out",
  again: "Shoot, or press any key, to start again",
  wait: "Somebody can still help you up",
  help: (key) => `Hold ${key} to help them up`,
  helped: "Up you get",
  loading: "Reloading",
  hearts: (left, most, blue) =>
    `${left} of ${most} hearts${blue ? `, ${blue.left} of ${blue.most} blue` : ""}`,
  rounds: (left, most) => `${left} of ${most} rounds`,
  friend: "The other",
  keys: [
    ["WASD", "walk"],
    ["Mouse", "aim and shoot"],
    ["Space / right button", "roll"],
    ["R", "reload"],
  ],
}
