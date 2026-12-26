/*
 * Counts what the game from day to day comes to: a bot plays whole games by the real rules,
 * and the money of each evening is printed. See count.ts for what it can be asked.
 *
 *   npm run in-turn -- node scripts/count/run.mjs evenings nothing,rooms 1-6
 *   npm run in-turn -- node scripts/count/run.mjs worth basket,doormat 1-6 --with=repair
 *   npm run in-turn -- node scripts/count/run.mjs kitchen none,juice 1-3 --rooms=5
 *   npm run in-turn -- node scripts/count/run.mjs chef 2-6 1-4 --wings=1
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
/** With --wings the bot is in an inn that has grown: its files take that for the inn. */
const wings = Number(
  process.argv.find((each) => each.startsWith("--wings="))?.slice(8) ?? 0,
)
const grown = {
  name: "grown-inn",
  transform: (code, id) =>
    wings > 0 && /(scripts\/count|test\/sim)\/\w+\.ts$/.test(id)
      ? code.replace(
          'import { innWorld as inn } from "@/src/sim/rooms"',
          `import { innWith, innWorld } from "@/src/sim/rooms"
const inn = innWith(Object.keys(innWorld.wings).slice(0, ${wings}))`,
        )
      : undefined,
}
const outDir = await mkdtemp(join(tmpdir(), "count-"))
try {
  await build({
    ...{ root, configFile: false, logLevel: "warn" },
    resolve: { alias: { "@": root } },
    plugins: [grown],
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
