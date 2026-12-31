import { availableParallelism } from "node:os"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { fileURLToPath, URL } from "node:url"
import { directImports } from "./directImports"
import { lockedRules } from "./locked"
import { rulesVersion } from "./rulesVersion"
import { ownTests, sharedTests } from "./sharedTests"

/**
 * Other worktrees run tests and checks meanwhile: with a worker for every core,
 * all of them get slow and time out. Both computers have 8 cores, but memory is
 * short on the Mac. The PC, with WSL, has enough to leave only two cores free.
 * A cloud VM has 4 cores, and nobody else to leave any for.
 */
const MAX_WORKERS =
  process.platform === "darwin" ? 3 : Math.min(6, availableParallelism())

/**
 * Which tests share a copy of the game, and which get their own: see sharedTests.ts. By their
 * names, as an `exclude` here would undo those of `npm run test:outside` and the like.
 */
const testProjects = () => [
  {
    extends: true as const,
    test: { name: "shared", include: sharedTests(), isolate: false },
  },
  { extends: true as const, test: { name: "own", include: ownTests() } },
]

export default defineConfig(({ command }) => ({
  plugins: [react(), directImports(), lockedRules()],
  base: "./",
  define: {
    "import.meta.env.VITE_RULES_VERSION": JSON.stringify(rulesVersion()),
    // The menu says it, to tell whether a deploy has come through.
    ...(command === "build" && {
      "import.meta.env.VITE_BUILT_AT": JSON.stringify(new Date().toISOString()),
    }),
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    ...(process.env.VITEST !== undefined && { projects: testProjects() }),
    environment: "node",
    globals: true,
    clearMocks: true,
    // The heaviest tests take 2 to 3 s alone, and twice that or more when the
    // computer is busy: past 5 s they fail with nothing wrong.
    testTimeout: 20_000,
    maxWorkers: MAX_WORKERS,
  },
}))
