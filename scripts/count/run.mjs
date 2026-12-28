/*
 * Counts what the game from day to day comes to: bots play whole games by the real rules,
 * and the money of each evening is printed. See count.ts for what it can be asked.
 *
 *   npm run in-turn -- node scripts/count/run.mjs evenings nothing,rooms 1-6
 *   npm run in-turn -- node scripts/count/run.mjs worth basket,doormat 1-6 --with=repair
 *   npm run in-turn -- node scripts/count/run.mjs events mouse,dog 1-4 --players=2
 *   npm run in-turn -- node scripts/count/run.mjs kitchen none,juice 1-3 --rooms=5
 *   npm run in-turn -- node scripts/count/run.mjs chef 2-6 1-4 --wings=1
 *   npm run in-turn -- node scripts/count/run.mjs first 4 1-4 --at-once=2
 *   npm run in-turn -- node scripts/count/run.mjs saturday 3
 *
 * A day takes some 4 seconds, so ask for 200 at most in one go, not to hold up others. On a
 * computer of its own, --at-once=4 plays four games side by side.
 */
import { fork } from "node:child_process"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import process from "node:process"
import { build } from "vite"

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, "..", "..")

/** Plays the games in so many processes, each of which gets the next one as it is done. */
const playIn = (atOnce, built) => (kind, specs) => {
  const games = []
  let next = 0
  const work = () =>
    new Promise((resolve, reject) => {
      const worker = fork(join(here, "worker.mjs"), [built])
      const give = () => {
        const at = next
        next += 1
        if (at < specs.length) worker.send({ at, kind, spec: specs[at] })
        else worker.disconnect()
      }
      worker.on("message", ({ at, game }) => {
        games[at] = game
        give()
      })
      worker.on("exit", (code) =>
        code === 0 ? resolve() : reject(new Error("A game has failed")),
      )
      give()
    })
  const workers = Array.from({ length: Math.min(atOnce, specs.length) }, work)
  return Promise.all(workers).then(() => games)
}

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
  const built = pathToFileURL(join(outDir, "count.mjs")).href
  const { count, PLAYS } = await import(built)
  const args = process.argv.slice(2)
  const flag = args.find((each) => each.startsWith("--at-once="))
  const atOnce = Number(flag?.split("=")[1] ?? 1)
  const playHere = async (kind, specs) => specs.map((spec) => PLAYS[kind](spec))
  await count(args, atOnce > 1 ? playIn(atOnce, built) : playHere)
} finally {
  await rm(outDir, { recursive: true, force: true })
}
