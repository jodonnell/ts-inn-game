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

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  // Test browsers draw 3D without a graphics card, each with all the processor
  // it can get. More at once only makes every page slow, and time out.
  workers: 2,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? url,
    headless: true,
  },
  // The longest test first, so that the others run beside it and not after it
  projects: [
    { name: "longest", testMatch: "story.spec.ts" },
    // Reading signs at every hour takes 25 s alone, and more on a busy
    // computer: so it gets twice as long as the others.
    { name: "slow", testMatch: "clear.spec.ts", timeout: 60_000 },
    { name: "others", testIgnore: ["story.spec.ts", "clear.spec.ts"] },
  ],
  webServer: {
    // Fails if the port is taken, and doesn't use what is there: that could be
    // another copy of the game.
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url,
    reuseExistingServer: false,
  },
})
