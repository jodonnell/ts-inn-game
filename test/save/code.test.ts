import { randomBytes } from "node:crypto"
import { expect, it, vi } from "vitest"
import { readSaveCode, writeSaveCode } from "@/src/save/code"
import { LONGEST_SAVE, SAVE_VERSION, writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { en } from "@/src/ui/words/en"
import { es } from "@/src/ui/words/es"
import { DAY, minutesOf } from "../sim/saturday"
import { neglectedGame } from "./neglected"
import { playAlone, playTogether } from "./stories"

/** An id of a game, as it is made up for one. */
const G1 = "G".repeat(24)

const game = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
const writeCode = async (...save: Parameters<typeof writeSaveCode>) =>
  (await writeSaveCode(...save))!

it("gives back the game that a code was made of", async () => {
  const code = await writeCode(game)
  expect(await readSaveCode(code)).toEqual({ ok: true, state: game })
})

it("is made of nothing that a chat app or an address would change", async () => {
  expect(await writeCode(game)).toMatch(/^INN2-[\w-]+$/)
})

it.each([
  ["alone", playAlone],
  ["with a friend", playTogether],
])("is short enough for a message, all through a game %s", async (_, play) => {
  const { history } = play()
  const most = history.reduce((before, state) =>
    state.mud.length > before.mud.length ? state : before,
  )
  // A chat app takes a few times as much.
  for (const state of [history[0], most, history.at(-1)!])
    expect((await writeCode(state)).length).toBeLessThan(1800)
})

it("is so after two days on which nobody cleans or makes up a room", async () => {
  // Of 30 such games, in which nobody gets a room either, the one with the longest code
  let state = createGame(innWorld, { seed: 103, players: ["p1", "p2"] })
  const lengths: number[] = []
  let mostLying = 0
  while (minutesOf(state) < 2 * DAY) {
    state = tick(innWorld, state, {})
    if (state.step % (30 * CONFIG.stepsPerSecond) !== 0) continue
    lengths.push((await writeCode(state)).length)
    const lying = Object.values(state.litter).filter(
      ({ kind }) => kind === "floor",
    )
    mostLying = Math.max(mostLying, lying.length)
  }
  // More than Room 5 alone has
  const atFirst = Object.values(game.litter).filter(
    ({ kind }) => kind === "floor",
  )
  expect(mostLying).toBeGreaterThan(atFirst.length)
  expect(Math.max(...lengths)).toBeLessThan(1800)
})

it("is so in a full inn too, with mud that nobody mops up", async () => {
  // Of 30 such games, the one with the longest code
  const lengths: number[] = []
  let [mostGuests, mostMud] = [0, 0]
  for (const state of neglectedGame(105)) {
    if (minutesOf(state) >= 2 * DAY) break
    if (state.step % (30 * CONFIG.stepsPerSecond) !== 0) continue
    lengths.push((await writeCode(state)).length)
    mostGuests = Math.max(mostGuests, state.guests.length)
    mostMud = Math.max(mostMud, state.mud.length)
  }
  expect(mostGuests).toBeGreaterThan(Object.keys(innWorld.guestRooms).length)
  // More than two guests leave, though none lies over another
  expect(mostMud).toBeGreaterThan(2 * CONFIG.mudPatches)
  // With what the wind has blown in, see firstDay.ts, and those who come on the second
  // day. A chat message takes 2000, which only a game as neglected as this is over.
  expect(Math.max(...lengths)).toBeLessThan(2200)
})

it("says which game it is", async () => {
  const code = await writeCode(game, G1)
  expect(await readSaveCode(code)).toEqual({
    ...{ ok: true, state: game, game: G1 },
  })
})

it("doesn't mind the spaces and line breaks of a chat app", async () => {
  const code = await writeCode(game)
  // The last two are there, but can't be seen.
  for (const gap of [" ", "\r\n", "\t", "\u00a0", "\u200b", "\u00ad"]) {
    const broken = gap + code.replace(/.{30}/g, `$&${gap}`) + gap
    expect(await readSaveCode(broken)).toEqual({ ok: true, state: game })
  }
})

it.each(["", "Hello!", "ABC234", "https://inn.example/#room=ABC234", "INN"])(
  "takes %j for no code",
  async (typed) =>
    expect(await readSaveCode(typed)).toEqual({
      ...{ ok: false, problem: "notACode" },
    }),
)

it("doesn't even look at a text that is longer than any code", async () => {
  const longest = (await writeCode(game)).padEnd(LONGEST_SAVE)
  expect(await readSaveCode(longest)).toMatchObject({ ok: true })
  expect(await readSaveCode(`${longest} `)).toEqual({
    ...{ ok: false, problem: "notACode" },
  })
})

it("says that a code is damaged when some of it is missing or wrong", async () => {
  const code = await writeCode(game)
  const half = Math.floor(code.length / 2)
  const wrong = code[half] === "A" ? "B" : "A"
  const cut = [5, 6, 7, 8, half, -4, -3, -2, -1].map((end) =>
    code.slice(0, end),
  )
  for (const typed of [
    ...cut,
    code.slice(0, half) + code.slice(half + 1),
    code.slice(0, half) + wrong + code.slice(half + 1),
    `${code}AAAA`,
    `${code.slice(0, half)}ñ${code.slice(half)}`,
  ])
    expect(await readSaveCode(typed), typed).toEqual({
      ...{ ok: false, problem: "damaged" },
    })
})

it("tells a code that an older version of the game made in another way", async () => {
  expect(await readSaveCode("INN1-abc")).toEqual({
    ...{ ok: false, problem: "older" },
  })
})

it("tells a code that a newer version of the game made in another way", async () => {
  for (const typed of ["INN3-abc", "INN12-?", "INN4-"])
    expect(await readSaveCode(typed)).toEqual({
      ...{ ok: false, problem: "newer" },
    })
  expect(await readSaveCode("INN0-abc")).toMatchObject({ problem: "notACode" })
})

/** A code that holds any text. */
const codeOf = async (text: string) => {
  const packed = new Blob([text])
    .stream()
    .pipeThrough(new CompressionStream("deflate"))
  const bytes = await new Response(packed).arrayBuffer()
  return `INN2-${Buffer.from(bytes).toString("base64url")}`
}

it("is shorter than the save alone would make it, and has the same in it", async () => {
  const [state] = playTogether().history.slice(-1)
  const code = await writeCode(state)
  const plain = await codeOf(writeSave(state))
  expect(code.length).toBeLessThan(0.95 * plain.length)
  for (const each of [code, plain])
    expect(await readSaveCode(each)).toEqual({ ok: true, state })
})

it("takes whatever a player is called, also what it has a short word for", async () => {
  const ids = ['"alarm":', "\0\x01\x1f", "\n\t"]
  const state = createGame(innWorld, { seed: 1, players: ids })
  expect(await readSaveCode(await writeCode(state))).toEqual({
    ...{ ok: true, state },
  })
})

it("starts as the menu says it does", async () => {
  const [start] = (await writeCode(game)).split("-")
  for (const { codeProblem } of [en, es])
    expect(codeProblem.notACode).toContain(` ${start}`)
})

it("says what is wrong with the save in a code, as far as that helps", async () => {
  const newer = await codeOf(JSON.stringify({ version: 999, state: {} }))
  expect(await readSaveCode(newer)).toMatchObject({ problem: "newer" })
  const older = await codeOf(JSON.stringify({ version: 1, state: {} }))
  expect(await readSaveCode(older)).toMatchObject({ problem: "older" })
  const version = `{"version":${SAVE_VERSION},"state":{}}`
  for (const text of ["", "Hello!", version, "\0\xff"])
    expect(await readSaveCode(await codeOf(text))).toEqual({
      ...{ ok: false, problem: "damaged" },
    })
})

it("stops unpacking once there is more than any save can have", async () => {
  // Spaces at the end of JSON mean nothing.
  const longest = await codeOf(writeSave(game).padEnd(LONGEST_SAVE))
  expect(await readSaveCode(longest)).toEqual({ ok: true, state: game })

  let unpacked = 0
  const cancel = vi.fn()
  const endless = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (unpacked > 4 * LONGEST_SAVE) return controller.close()
      unpacked += 2 ** 16
      controller.enqueue(new Uint8Array(2 ** 16))
    },
    cancel,
  })
  class Bomb {
    readable = endless
    writable = new WritableStream()
  }
  vi.stubGlobal("DecompressionStream", Bomb)
  const read = await readSaveCode(await writeCode(game))
  vi.unstubAllGlobals()
  expect(read).toEqual({ ok: false, problem: "damaged" })
  expect(cancel).toHaveBeenCalledOnce()
  expect(unpacked).toBeLessThan(1.5 * LONGEST_SAVE)
})

it("makes no code where the browser can't, and says so", async () => {
  vi.stubGlobal("CompressionStream", undefined)
  const code = await writeSaveCode(game)
  vi.unstubAllGlobals()
  expect(code).toBeNull()
})

it("says so too where the browser can't read one", async () => {
  const code = await writeCode(game)
  vi.stubGlobal("DecompressionStream", undefined)
  const read = await readSaveCode(code)
  vi.unstubAllGlobals()
  expect(read).toEqual({ ok: false, problem: "unsupported" })
})

it("doesn't unpack a code that is far longer than any", async () => {
  const about = JSON.parse(writeSave(game)) as object
  // It can't be packed any smaller, and a save with more in it can be read.
  const codeWith = (bytes: number) =>
    codeOf(
      JSON.stringify({ ...about, more: randomBytes(bytes).toString("base64") }),
    )
  const long = await codeWith(40_000)
  expect(long.length).toBeLessThan(2 ** 16)
  expect(await readSaveCode(long)).toEqual({ ok: true, state: game })
  const tooLong = await codeWith(50_000)
  expect(tooLong.length).toBeLessThan(2 ** 17)
  expect(await readSaveCode(tooLong)).toEqual({
    ...{ ok: false, problem: "notACode" },
  })
})

it("leaves out what only fills up the end, whatever its length", async () => {
  const { history } = playAlone()
  const codes = await Promise.all(
    history
      .slice(0, 600)
      .filter((_, i) => i % 25 === 0)
      .map((state) => writeCode(state)),
  )
  // Of bytes that don't come out even in threes, two lengths need filling up.
  const rests = new Set(codes.map((code) => (code.length - 5) % 4))
  expect(rests).toEqual(new Set([0, 2, 3]))
  for (const code of codes) expect(code).toMatch(/^INN2-[\w-]+$/)
})
