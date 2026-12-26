/*
 * Counts what the game from day to day comes to: a bot plays whole games by the real rules,
 * and the money of each evening is printed. See count.ts for what it can be asked.
 *
 *   npm run in-turn -- node scripts/count/run.mjs evenings nothing,rooms 1-6
 *   npm run in-turn -- node scripts/count/run.mjs worth basket,doormat 1-6 --with=repair
 *   npm run in-turn -- node scripts/count/run.mjs kitchen none,juice 1-3 --rooms=5
 *   npm run in-turn -- node scripts/count/run.mjs saturday 3
 *
 * A game takes about 9 seconds, and twice that with --until=9, so ask for 40 at most in one go, not to hold up others.
 */
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import process from "node:process"
import { build } from "vite"

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, "..", "..")
/** Has all that counts and plays go by the inn with all its wings built. */
const GROWN = "\0grown-rooms"
const ROOMS = join(root, "src", "sim", "rooms.ts")
const withWings = {
  name: "with-wings",
  enforce: "pre",
  resolveId: (id, from) =>
    id.endsWith("src/sim/rooms") && /scripts.count|test.sim/.test(from ?? "")
      ? GROWN
      : undefined,
  load: (id) =>
    id === GROWN
      ? `import { innWith, innWorld as inn } from ${JSON.stringify(ROOMS)}
         export * from ${JSON.stringify(ROOMS)}
         export const innWorld = innWith(Object.keys(inn.wings ?? {}))`
      : undefined,
}
const outDir = await mkdtemp(join(tmpdir(), "count-"))
try {
  await build({
    ...{ root, configFile: false, logLevel: "warn" },
    resolve: { alias: { "@": root } },
    plugins: process.argv.includes("--wings") ? [withWings] : [],
    build: {
      ...{ ssr: join(here, "count.ts"), outDir, emptyOutDir: true },
      rollupOptions: { output: { entryFileNames: "count.mjs" } },
    },
  })
  const { count } = await import(pathToFileURL(join(outDir, "count.mjs")).href)
  await count(process.argv.slice(2))
} finally {
  await rm(outDir, { recursive: true, force: true })
}
