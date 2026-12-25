import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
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
 * one character for each: those that JSON never has as they are, of which there are 32,
 * and take a byte.
 */
const SHORTEST = [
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
  "waited",
]
/**
 * And those that do so next, with those of the events of later days. Theirs take two bytes,
 * from U+0080 on: no id or anything else in a save of ours has any of these.
 */
const SHORT = [
  "asked",
  "awaitsLuggage",
  "began",
  "bins",
  "boards",
  "busy",
  "calls",
  "came",
  "checkOutAt",
  "cups",
  "does",
  "doing",
  "done",
  "door",
  "doors",
  "due",
  "earned",
  "fedUp",
  "fire",
  "foam",
  "from",
  "geyser",
  "goose",
  "guest",
  "guests",
  "here",
  "hourOff",
  "keepsakes",
  "kept",
  "keys",
  "kind",
  "laundry",
  "leaks",
  "left",
  "line",
  "linen",
  "luggage",
  "luggageCame",
  "mice",
  "nearBoards",
  "place",
  "pottersTo",
  "power",
  "priscilla",
  "reopensOn",
  "ring",
  "rings",
  "room",
  "says",
  "seance",
  "seat",
  "seen",
  "sheets",
  "shift",
  "shoe",
  "since",
  "smoke",
  "snowFight",
  "spots",
  "state",
  "step",
  "steps",
  "stolen",
  "stormHit",
  "stormIn",
  "thief",
  "toddler",
  "took",
  "towels",
  "trainAt",
  "troubles",
  "until",
  "version",
  "walker",
  "wants",
  "washer",
  "webs",
  "what",
  "wind",
  "wrong",
]
/** What is said most in fields, after those: plans, rooms and what guests are like. */
const WORDS = [
  "bringKey",
  "checkOut",
  "complain",
  "earlyBird",
  "easygoing",
  "first",
  "getCoffee",
  "getOut",
  "goOut",
  "goSit",
  "gone",
  "hallway",
  "hurried",
  "inWash",
  "late",
  "later",
  "leave",
  "lobby",
  "manager-room",
  "nightOwl",
  "ordinary",
  "out",
  "outside",
  "party",
  "partyAnimal",
  "potter",
  "reading",
  "rest",
  "sitting",
  "sleeping",
  "soaked-guest",
  "stay",
  "street",
  "supply-closet",
  "toBed",
  "used",
  "vacation",
  "wait",
  "work",
  "working",
]

/**
 * And what guests say or mind, of which there is more with each event. They come last, so
 * that a code tells its version whatever they are, and a new one takes a new version of
 * saves anyway.
 */
const OF_GAME = [
  ...Object.keys(CONFIG.stars).sort(),
  ...Object.keys(DIALOGUE).sort(),
]

/**
 * Any other name or word is packed as it is, so a new one needn't be here. To change these
 * lists is another way to make a code.
 */
const NAMES = [
  ...SHORTEST.map((name, i) => [`"${name}":`, i] as const),
  ...SHORT.map((name, i) => [`"${name}":`, 0x80 + i] as const),
  ...[...new Set([...WORDS, ...OF_GAME])].map(
    (word, i) => [`"${word}"`, 0x80 + SHORT.length + i] as const,
  ),
].map(([long, at]) => ({ long, short: String.fromCharCode(at) }))

/** What stands before a place that has its room and its numbers alone. JSON leaves it as it is. */
const PLACE = "\x7f"

/** The same JSON, with none of these characters in what players are called. */
const escaped = (save: string) =>
  save.replace(
    /[\x7f-\uffff]/g,
    (each) => `\\u${each.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )

const shortened = (save: string) =>
  NAMES.reduce(
    (text, { long, short }) => text.replaceAll(long, short),
    escaped(save).replace(
      /\{"room":("[\w-]+"),"x":(-?\d+),"y":(-?\d+)\}/g,
      `${PLACE}$1,$2,$3`,
    ),
  )

const lengthened = (text: string) =>
  NAMES.reduce(
    (save, { long, short }) => save.replaceAll(short, long),
    text,
  ).replace(/\x7f("[\w-]+"),(-?\d+),(-?\d+)/g, '{"room":$1,"x":$2,"y":$3}')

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
