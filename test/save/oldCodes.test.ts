import { expect, it } from "vitest"
import { readSaveCode } from "@/src/save/code"
import { readSave, writeSave } from "@/src/save/format"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import OLD from "./old/4cba9f4d.json"

/*
 * Codes that the game made as it was deployed at 4cba9f4d, and that players may have, each with
 * the save that it was made of. They are from long games, and never made anew: should one not
 * open any more, neither do the saved games of players.
 */

it.each(OLD)("opens an old code of $about, and goes on", async (old) => {
  const save = readSave(JSON.stringify(old.save))
  if (!save.ok) throw new Error(`Its save can't be opened: ${save.problem}`)
  expect(await readSaveCode(old.code)).toStrictEqual(save)
  let { state } = save
  for (let i = 0; i < stepsIn(30, CONFIG); i += 1)
    state = tick(innWorld, state, {})
  expect(readSave(writeSave(state))).toStrictEqual({ ok: true, state })
})
