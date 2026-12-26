import { writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { expect } from "@playwright/test"
import { readFile } from "node:fs/promises"
import { press, test } from "./helpers/friends"
import { getState, hasStarted } from "./helpers/newGame"

const ALONE = "inn-game/save/alone"
const BRING = "Bring in a game from another computer"

/** Two hours into play, without its scene. */
const saved = {
  ...createGame(innWorld, { seed: 1, players: ["p1"] }),
  step: CONFIG.stepsPerDay / 12,
}

test("moves a game to another browser as a file, chosen or dropped", async ({
  openPage,
  openElsewhere,
}, testInfo) => {
  const here = await openPage()
  await here.evaluate(([key, text]) => localStorage.setItem(key, text), [
    ALONE,
    writeSave(saved),
  ] as const)
  await here.reload()
  await press(here, "Take your game to another computer")
  const downloading = here.waitForEvent("download")
  // It takes a moment to make the code: until then keys are for the menu before.
  await expect(
    here.getByRole("button", { name: "Copy the code" }),
  ).toBeFocused()
  // By the keys of the game alone
  await here.keyboard.press("ArrowDown")
  await expect(
    here.getByRole("button", { name: "Download as a file" }),
  ).toBeFocused()
  await here.keyboard.press("e")
  const download = await downloading
  expect(download.suggestedFilename()).toBe("Innsane, Friday, Spring 13.txt")
  await expect(here.getByText(/^Look for the file/)).toBeVisible()
  // The browser may be on another computer, or in Windows: see docs/windows-browser.md.
  const path = testInfo.outputPath("game.txt")
  await download.saveAs(path)

  const there = await openElsewhere()
  await press(there, BRING)
  const choosing = there.waitForEvent("filechooser")
  for (const next of ["Bring it in", "Choose a file"]) {
    await there.keyboard.press("Tab")
    await expect(there.getByRole("button", { name: next })).toBeFocused()
  }
  await there.keyboard.press("e")
  const chooser = await choosing
  await chooser.setFiles({
    ...{ name: "cat.txt", mimeType: "text/plain" },
    buffer: Buffer.from("Meow"),
  })
  await expect(there.getByRole("alert")).toContainText("no file of a saved")
  await chooser.setFiles(path)
  await expect(
    there.getByRole("button", { name: "Continue Friday, Spring 13 07:32" }),
  ).toBeFocused()

  // Dropped beside everything, now that a game is saved there
  await press(there, BRING)
  const text = await readFile(path, "utf8")
  const files = await there.evaluateHandle((text) => {
    const files = new DataTransfer()
    files.items.add(new File([text], "game.txt", { type: "text/plain" }))
    return files
  }, text)
  await there.dispatchEvent("body", "dragover", { dataTransfer: files })
  await there.dispatchEvent("body", "drop", { dataTransfer: files })
  await expect(there.getByText(/^In the file: .* 07:32$/)).toBeVisible()
  await press(there, "Bring it in")
  await there.keyboard.press("e")
  await hasStarted(there)
  expect((await getState(there)).players).toEqual(saved.players)
})
