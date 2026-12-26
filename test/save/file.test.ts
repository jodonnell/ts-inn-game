import { expect, it, vi } from "vitest"
import { writeSaveCode } from "@/src/save/code"
import { readSaveFile } from "@/src/save/file"
import { LONGEST_SAVE } from "@/src/save/format"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

const game = createGame(innWorld, { seed: 1, players: ["p1"] })
const code = (await writeSaveCode(game))!

it("gives back the game whose code is in a file", async () => {
  // Also as an editor may have saved it again
  for (const text of [code, `\ufeff${code}\r\n`])
    expect(await readSaveFile(new Blob([text]))).toEqual({
      ...{ ok: true, state: game },
    })
})

it.each([
  ["nothing", "", "notACode"],
  ["something else", "\x89PNG\r\n\x1a\n\0", "notACode"],
  ["a part of it", code.slice(0, -9), "damaged"],
  ["what a newer version made", "INN99-abc", "newer"],
  ["what an older version made", "INN1-abc", "older"],
])("says what is wrong with one that has %s in it", async (_, text, problem) =>
  expect(await readSaveFile(new Blob([text]))).toEqual({ ok: false, problem }),
)

it("doesn't even open one that is longer than any", async () => {
  const text = vi.fn(async () => code)
  const size = LONGEST_SAVE + 1
  expect(await readSaveFile({ size, text })).toEqual({
    ...{ ok: false, problem: "notACode" },
  })
  expect(text).not.toHaveBeenCalled()
})

it("takes what can't be opened, such as a folder, for no saved game", async () => {
  const text = () => Promise.reject(new DOMException("No", "NotFoundError"))
  expect(await readSaveFile({ size: 4096, text })).toEqual({
    ...{ ok: false, problem: "notACode" },
  })
})
