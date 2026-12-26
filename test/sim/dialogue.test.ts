import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { DIALOGUE } from "@/src/sim/dialogue"
import { MESSAGES } from "@/src/sim/messages"

describe("the dialogue", () => {
  it("has no line that nobody says", () => {
    const rules = readdirSync("src/sim", { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".ts"))
      .map((file) => readFileSync(`src/sim/${file}`, "utf8"))
    // Somebody says those that the rules name, or a choice leads to: a type names all there are.
    const named = new Set(
      rules.flatMap((text) =>
        [...text.matchAll(/(?<!\| )"(\w+)"/g)].map(([, name]) => name),
      ),
    )
    const lines = Object.keys(DIALOGUE)
    // Only a save from when the master bedroom was offered may still have these.
    const old = ["willWaitLonger", "choosesMaster"]
    expect(lines.filter((line) => !named.has(line))).toEqual(old)
  })

  it("has each message be told word for word by one answer alone", () => {
    for (const { asks, right, wrong } of MESSAGES) {
      const closer = DIALOGUE[asks].choices.filter(
        ({ next }) => DIALOGUE[next].outcome === "comesCloser",
      )
      expect(closer.map(({ id }) => id)).toEqual([right])
      expect(DIALOGUE[asks].choices.map(({ id }) => id).sort()).toEqual(
        [right, ...wrong].sort(),
      )
    }
  })

  it("tells the choices of a line apart", () => {
    for (const { choices } of Object.values(DIALOGUE)) {
      expect(new Set(choices.map(({ id }) => id)).size).toBe(choices.length)
    }
  })

  it("has a guest who may choose take the master bedroom, the dearest at first", () => {
    const prices = Object.keys(innWorld.guestRooms).map(
      (room) => [room, CONFIG.roomPrices[room]] as const,
    )
    const [[dearest]] = prices.toSorted(([, one], [, other]) => other - one)
    expect(DIALOGUE.choosesMaster.chooses).toBe(dearest)
  })
})
