import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { fileURLToPath, URL } from "node:url"

export default defineConfig({
  plugins: [react()],
  base: "./",
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    include: ["test/**/*.test.{ts,tsx}"],
    environment: "node",
    globals: true,
    clearMocks: true,
    // The heaviest tests take 2 to 3 s alone, and twice that or more when the
    // computer is busy: past 5 s they fail with nothing wrong.
    testTimeout: 20_000,
    // Other worktrees run tests and checks meanwhile, and memory is short: with
    // a worker for nearly every core, all of them get slow and time out.
    maxWorkers: 3,
  },
})
