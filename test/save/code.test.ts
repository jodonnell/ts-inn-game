import { randomBytes } from "node:crypto"
import { expect, it, vi } from "vitest"
import { LONGEST_CODE, readSaveCode, writeSaveCode } from "@/src/save/code"
import { LONGEST_SAVE, SAVE_VERSION, writeSave } from "@/src/save/format"
import type { LineId } from "@/src/sim/dialogue"
import { innWorld } from "@/src/sim/rooms"

import { en } from "@/src/ui/words/en"
import { es } from "@/src/ui/words/es"
import { playAlone, playTogether } from "./stories"
import { busyMorning } from "../sim/busyMorning"

/** An id of a game, as it is made up for one. */
const G1 = "G".repeat(24)

const game = busyMorning(innWorld, { seed: 1, players: ["p1", "p2"] })
const writeCode = async (...save: Parameters<typeof writeSaveCode>) =>
  (await writeSaveCode(...save))!

it("gives back the game that a code was made of", async () => {
  const code = await writeCode(game)
  expect(await readSaveCode(code)).toEqual({ ok: true, state: game })
})

it("is made of nothing that a chat app or an address would change", async () => {
  expect(await writeCode(game)).toMatch(/^INN4-[\w-]+$/)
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

it("opens a code of INN3 too, which had fewer short words, but the same ones", async () => {
  // It has none of those that came since.
  const packed = (await codeOf(writeSave(game))).replace("INN4-", "INN3-")
  expect(await readSaveCode(packed)).toEqual({ ok: true, state: game })
})

it("tells a code that an older version of the game made in another way", async () => {
  for (const typed of ["INN1-abc", "INN2-abc"])
    expect(await readSaveCode(typed)).toEqual({
      ...{ ok: false, problem: "older" },
    })
})

it("tells a code that a newer version of the game made in another way", async () => {
  for (const typed of ["INN5-abc", "INN12-?", "INN6-"])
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
  return `INN4-${Buffer.from(bytes).toString("base64url")}`
}

it("is shorter than the save alone would make it, and has the same in it", async () => {
  const [state] = playTogether().history.slice(-1)
  const code = await writeCode(state)
  const plain = await codeOf(writeSave(state))
  expect(code.length).toBeLessThan(0.9 * plain.length)
  for (const each of [code, plain])
    expect(await readSaveCode(each)).toEqual({ ok: true, state })
})

it("takes whatever a player is called, also what it has a short word for", async () => {
  const ids = [
    ...['"alarm":', '"lobby"', '"since":', "\0\x01\x1f", "\x1f#"],
    ...["\n\t", "lobby", "Zo\u00eb \u0080\u07ff"],
  ]
  const state = busyMorning(innWorld, { seed: 1, players: ids })
  expect(await readSaveCode(await writeCode(state))).toEqual({
    ...{ ok: true, state },
  })
})

it("has as few characters for a long line that is said as for a short one", async () => {
  const [guest, ...others] = game.guests
  const saying = async (line: LineId) => {
    const guests = [{ ...guest, says: { line, since: 1 } }, ...others]
    return (await writeCode({ ...game, guests })).length
  }
  const short = await saying("getOut")
  expect(await saying("needsRoomImpatient")).toBeLessThan(short + 5)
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

it("unpacks a long code bit by bit, so that one to choke on stops soon", async () => {
  const given: number[] = []
  // As much as anything packed can hold: a thousand times its length
  class Bomb extends TransformStream<Uint8Array, Uint8Array> {
    constructor() {
      super({
        transform(chunk, controller) {
          given.push(chunk.length)
          controller.enqueue(new Uint8Array(1000 * chunk.length))
        },
      })
    }
  }
  vi.stubGlobal("DecompressionStream", Bomb)
  const read = await readSaveCode(`INN4-${"A".repeat(2 ** 16 - 5)}`)
  vi.unstubAllGlobals()
  expect(read).toEqual({ ok: false, problem: "damaged" })
  const all = given.reduce((sum, each) => sum + each, 0)
  expect(1000 * all).toBeLessThan(16 * LONGEST_SAVE)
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

/** A code that can't be packed any smaller, with some more in it that nobody asks for. */
const codeWith = (length: number) => {
  const about = JSON.parse(writeSave(game)) as object
  const more = randomBytes(Math.ceil((length * 3) / 4)).toString("base64")
  return codeOf(JSON.stringify({ ...about, more }))
}

it("reads the code of an inn with 1000 rooms, even one three times as full", async () => {
  const { guestRooms } = innWorld
  const times = 3 * (1000 / Object.keys(guestRooms).length)
  const [state] = playTogether().history.slice(-1)
  const save = writeSave(state).length * times
  const length = (await writeCode(state)).length * times
  const long = await codeWith(length)
  expect(long.length).toBeGreaterThan(length)
  expect(await readSaveCode(long)).toEqual({ ok: true, state: game })
  const full = await codeOf(writeSave(game).padEnd(save))
  expect(await readSaveCode(full)).toEqual({ ok: true, state: game })
})

it("doesn't unpack a code that is far longer than any", async () => {
  const tooLong = await codeWith(LONGEST_CODE)
  expect(tooLong.length).toBeLessThan(2 * LONGEST_CODE)
  expect(tooLong.length).toBeLessThan(LONGEST_SAVE)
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
  for (const code of codes) expect(code).toMatch(/^INN4-[\w-]+$/)
})
