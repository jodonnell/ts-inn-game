import { defineConfig } from "@playwright/test"
import { createHash } from "node:crypto"
import { fileURLToPath } from "node:url"

/**
 * Each copy of the game (each worktree) has a port of its own, so that its
 * tests never reach the server of another, which has other code. It is the
 * same every time, and for every worker.
 */
const ownPort = () => {
  const folder = fileURLToPath(new URL(".", import.meta.url))
  const hash = createHash("sha256").update(folder).digest().readUInt16BE(0)
  return 5200 + (hash % 700)
}
const port = Number(process.env.E2E_PORT ?? ownPort())
const url = `http://127.0.0.1:${port}`

/**
 * Browsers without a window draw 3D with the processor, unless told otherwise:
 * that takes all of it, and then every test is slow and some time out. On a Mac
 * they can draw with the graphics card, as they do for players.
 */
const GRAPHICS_CARD = process.platform === "darwin" ? ["--use-angle=metal"] : []

/** Two pages of a test link directly, on this computer. */
const LOOPBACK = ["--allow-loopback-in-peer-connection"]

/**
 * On a PC with WSL, the folder of a browser in Windows, which can draw with the
 * graphics card: Linux there can't do it well. See docs/windows-browser.md.
 */
const WINDOWS_BROWSER = process.env.E2E_WINDOWS_BROWSER
const bridgePort = port + 1000

export default defineConfig({
  testDir: "e2e",
  // Long, for when other worktrees keep the computer busy. A test that passes
  // takes no longer for it.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // The tests of a file run side by side too, as some files take far longer.
  fullyParallel: true,
  workers: 4,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? url,
    headless: true,
    launchOptions: { args: [...GRAPHICS_CARD, ...LOOPBACK] },
    ...(WINDOWS_BROWSER && {
      connectOptions: { wsEndpoint: `ws://127.0.0.1:${bridgePort}/inn` },
    }),
  },
  // Whose tests they are: see docs/areas.md. All run, unless some are asked for.
  projects: [
    { name: "inn", testIgnore: ["outside/**", "game/**"] },
    { name: "outside", testMatch: "outside/**/*.spec.ts" },
    { name: "game", testMatch: "game/**/*.spec.ts" },
  ],
  webServer: [
    {
      // Fails if the port is taken, and doesn't use what is there: that could be
      // another copy of the game.
      command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
      url,
      reuseExistingServer: false,
    },
    ...(WINDOWS_BROWSER
      ? [
          {
            command: `node scripts/windows-browser/bridge.mjs ${bridgePort} "${WINDOWS_BROWSER}" ${LOOPBACK.join(" ")}`,
            port: bridgePort,
            reuseExistingServer: false,
          },
        ]
      : []),
  ],
})
