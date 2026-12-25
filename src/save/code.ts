import type { GameState } from "@/src/sim/state"
import { LONGEST_SAVE, readSave, writeSave, type ReadSave } from "./format"

/** Why there is no game in a code. */
export type CodeProblem =
  /** It is something else. */
  | "notACode"
  /** Part of it is missing or wrong. */
  | "damaged"
  /** A newer version of the game made it. */
  | "newer"
  /** An older version of the game made it, which this one can't open. */
  | "older"
  /** The browser is too old to read any. */
  | "unsupported"

export type ReadCode =
  | Extract<ReadSave, { ok: true }>
  | Readonly<{ ok: false; problem: CodeProblem }>

/** Which way to make a code this is. Raise it with any change of that. */
const WAY = 3
/** What every code starts with. */
const START = `INN${WAY}-`
/** The same of any way there was, and any that may come. */
const ANY_START = /^INN([1-9]\d*)-/

/**
 * The names of fields that most lengthen a code, as measured in long games. A code has
 * one character for each: those that JSON never has as they are, of which there are 32.
 * Any other name is packed as it is, so a new field needn't be here. To change this list
 * is another way to make a code.
 */
const NAMES: readonly string[] = [
  "alarm",
  "arrivals",
  "back",
  "busyUntil",
  "calledAt",
  "cameLater",
  "closedRooms",
  "day",
  "decided",
  "fixtures",
  "gooseBit",
  "litter",
  "maid",
  "mortgage",
  "nearWebs",
  "paidUp",
  "payments",
  "phone",
  "playFrom",
  "players",
  "random",
  "sawBrokenFloor",
  "sawCobwebs",
  "sawMouse",
  "shop",
  "sinceMud",
  "spent",
  "takenBefore",
  "unanswered",
  "visit",
  "wages",
]

/** The last of those characters. The one after it says which of the others below it is. */
const MARK = String.fromCharCode(31)
/** The first that comes after it. There are as many as JSON is written with, up to `~`. */
const FIRST = "#".charCodeAt(0)

/**
 * The next names, and what most often is said in long games, such as rooms and what guests
 * are like: two characters for each, and at most 92 of them. The same goes for changing these.
 */
const MORE_NAMES: readonly string[] = [
  ...["awaitsLuggage", "bids", "blocked", "boards", "busy"],
  ...["calls", "coffee-machine", "cups", "does", "due"],
  ...["feudWaits", "from", "goose", "here", "kept", "keys"],
  ...["kind", "lasts", "laundry", "line", "look", "luggageCame"],
  ...["nearBoards", "numbers", "outing", "owner", "power"],
  ...["reopensOn", "reservation", "rings", "rises", "says"],
  ...["seat", "seen", "shift", "shut", "since", "step", "steps"],
  ...["stormHit", "supply-closet", "through", "tips", "troubles"],
  ...["until", "version", "waited", "webs", "wrong"],
]
const WORDS: readonly string[] = [
  ...["both", "busAsks", "carried", "complain", "disturbed"],
  ...["earlyBird", "easygoing", "first", "givesUp", "gone"],
  ...["hallway", "hurried", "inWash", "kids", "late", "lateWish"],
  ...["later", "leave", "lobby", "longWait", "lostWay"],
  ...["luggageLate", "madeUp", "manager-room", "nightOwl"],
  ...["notMadeUp", "ordinary", "partyAnimal", "reading"],
  ...["sawBrokenFloor", "sawCobwebs", "sawLitter", "sawMouse"],
  ...["sheets", "soaked-guest", "strangerIn", "toBed", "toilet"],
  ...["used", "vacation", "wantsLuggageNow", "whatDidIMiss"],
  ...["working"],
]

const SHORTER = [
  ...NAMES.map((name, i) => ({
    ...{ long: `"${name}":`, short: String.fromCharCode(i) },
  })),
  ...[
    ...MORE_NAMES.map((name) => `"${name}":`),
    ...WORDS.map((word) => `"${word}"`),
  ].map((long, i) => ({ long, short: MARK + String.fromCharCode(FIRST + i) })),
]

const shortened = (save: string) =>
  SHORTER.reduce((text, { long, short }) => text.replaceAll(long, short), save)

const lengthened = (text: string) =>
  SHORTER.reduce((save, { long, short }) => save.replaceAll(short, long), text)

/**
 * In characters, without spaces. A real code has less than two thousand. Browsers
 * unpack far ahead of who reads, so this is what bounds the memory it takes: what
 * this many unpack to is some 50 MB at most.
 */
const LONGEST_CODE = 2 ** 16

/** As base64 that an address can hold too, without + or / or = in it. */
const toText = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")

const toBytes = (text: string) =>
  Uint8Array.from(
    atob(text.replaceAll("-", "+").replaceAll("_", "/")),
    (character) => character.charCodeAt(0),
  )

/** It has a checksum, by which a code that isn't whole is known. */
const FORMAT = "deflate"

const through = (
  bytes: Uint8Array<ArrayBuffer>,
  change: CompressionStream | DecompressionStream,
) => new Response(bytes).body!.pipeThrough(change)

/**
 * The text that a stream gives, or null as soon as it is longer than any save: a
 * short code can unpack to a thousand times its length.
 */
const readText = async (stream: ReadableStream<Uint8Array>) => {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let text = ""
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    text += decoder.decode(value, { stream: true })
    if (text.length > LONGEST_SAVE) {
      await reader.cancel()
      return null
    }
  }
}

/**
 * A saved game as a code, to take to another computer. `game` is an id of it, if
 * it has one. Null where the browser is too old to make it.
 */
export const writeSaveCode = async (
  state: GameState,
  game?: string,
): Promise<string | null> => {
  if (typeof CompressionStream === "undefined") return null
  const save = new TextEncoder().encode(shortened(writeSave(state, { game })))
  const packed = through(save, new CompressionStream(FORMAT))
  const bytes = await new Response(packed).arrayBuffer()
  return START + toText(new Uint8Array(bytes))
}

/** The game in a code. */
export const readSaveCode = async (typed: string): Promise<ReadCode> => {
  const notACode = { ok: false, problem: "notACode" } as const
  // Far more than a code with spaces between all its characters
  if (typed.length > LONGEST_SAVE) return notACode
  // With what can't be seen, like a break that a long word may have
  const code = typed.replace(/[\s\p{Cf}]/gu, "")
  const [start, number] = ANY_START.exec(code) ?? []
  if (code.length > LONGEST_CODE || start === undefined) return notACode
  if (start !== START)
    return { ok: false, problem: Number(number) < WAY ? "older" : "newer" }
  if (typeof DecompressionStream === "undefined")
    return { ok: false, problem: "unsupported" }
  const damaged = { ok: false, problem: "damaged" } as const
  try {
    const packed = toBytes(code.slice(START.length))
    const text = await readText(
      through(packed, new DecompressionStream(FORMAT)),
    )
    if (text === null) return damaged
    const save = readSave(lengthened(text))
    if (save.ok) return save
    const { problem } = save
    return problem === "newer" || problem === "older"
      ? { ok: false, problem }
      : damaged
  } catch {
    return damaged
  }
}
