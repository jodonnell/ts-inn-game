import { fileURLToPath } from "node:url"
import { defineConfig, type UserConfig } from "vite"
import base from "../vite.config"

export default defineConfig((env) => {
  const own = (base as (e: typeof env) => UserConfig & { test: object })(env)
  return {
    ...own,
    root: fileURLToPath(new URL("..", import.meta.url)),
    test: { ...own.test, include: ["golden/*.test.ts"], testTimeout: 900_000, maxWorkers: 4 },
  } as UserConfig
})
