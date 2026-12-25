/*
 * Counts the money: plays the inn from Friday to Wednesday many times, by a player who
 * plays by rules, and puts tables of it in docs/money-count.md. See there for what they
 * mean, and test/sim/money/ for how it is played.
 *
 *   npm run in-turn -- node scripts/count-money.mjs [options]
 *
 *   --seeds 20       how many games for each player and variant
 *   --from 1         the first seed
 *   --workers 4      how many play side by side: one for each core if missing
 *   --games <file>   where each game is written as it is done, and read from:
 *                    test-results/money-count.jsonl if missing
 *   --goes-on        leaves out what is in that file already
 *   --only-tables    plays nothing, and makes the tables of what is in that file
 *
 * It takes about 8 minutes of one core for each player and seed.
 */

import { fork } from "node:child_process"
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { availableParallelism, tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { parseArgs } from "node:util"
import { build } from "vite"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const REPORT = join(ROOT, "docs/money-count.md")

/** One of the workers: plays what it is told to, and tells of each game. */
const work = async (built) => {
  const { count } = await import(built)
  process.on("disconnect", () => process.exit())
  process.on("message", ({ level, seed }) => {
    try {
      count(level, seed, (run) => process.send({ run }))
      process.send({ isDone: true })
    } catch (error) {
      // One game that goes wrong is left out, and told of, but doesn't end the count.
      process.send({ isDone: true, failed: String(error) })
    }
  })
  process.send({ isDone: true })
}

const main = async () => {
  const { values } = parseArgs({
    options: {
      seeds: { type: "string", default: "20" },
      from: { type: "string", default: "1" },
      workers: { type: "string", default: String(availableParallelism()) },
      games: {
        type: "string",
        default: join(ROOT, "test-results/money-count.jsonl"),
      },
      "goes-on": { type: "boolean", default: false },
      "only-tables": { type: "boolean", default: false },
    },
  })
  const { games } = values
  const folder = mkdtempSync(join(tmpdir(), "count-money-"))
  try {
    await build({
      root: ROOT,
      configFile: false,
      logLevel: "error",
      resolve: { alias: { "@": ROOT } },
      build: {
        ssr: join(ROOT, "test/sim/money/count.ts"),
        outDir: folder,
        emptyOutDir: true,
        rolldownOptions: { output: { entryFileNames: "count.mjs" } },
      },
    })
    const built = pathToFileURL(join(folder, "count.mjs")).href
    const { LEVELS, tablesOf, withTables } = await import(built)
    const isKept = values["goes-on"] || values["only-tables"]
    mkdirSync(dirname(games), { recursive: true })
    if (!isKept) writeFileSync(games, "")
    const read = () =>
      existsSync(games)
        ? readFileSync(games, "utf8")
            .split("\n")
            .filter(Boolean)
            .map((line) => JSON.parse(line))
        : []
    if (!values["only-tables"]) {
      const kept = read()
      const [from, seeds] = [Number(values.from), Number(values.seeds)]
      const all = Array.from({ length: seeds }, (_, i) =>
        Object.keys(LEVELS).map((level) => ({ level, seed: from + i })),
      ).flat()
      const isPlayed = ({ level, seed }) =>
        kept.some((run) => run.level === level && run.seed === seed)
      await play(
        all.filter((each) => !isPlayed(each)),
        ...[Number(values.workers), built, games],
      )
    }
    const report = readFileSync(REPORT, "utf8")
    writeFileSync(REPORT, withTables(report, tablesOf(read())))
    console.log(`The tables are in ${REPORT}`)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/** Has workers play all of it, and writes down each game as it is done. */
const play = (jobs, workers, built, games) => {
  const left = [...jobs]
  const started = Date.now()
  let done = 0
  const one = () =>
    new Promise((resolve, reject) => {
      const child = fork(fileURLToPath(import.meta.url), ["--worker", built])
      let job
      // Only whole sets are written, so that --goes-on knows what is missing.
      let runs = []
      child.on("message", ({ run, isDone, failed }) => {
        if (run) runs.push(run)
        if (!isDone) return
        if (failed) {
          console.error(`Left out: ${job.level}, seed ${job.seed}: ${failed}`)
          process.exitCode = 1
        } else if (job) {
          appendFileSync(
            games,
            runs.map((each) => `${JSON.stringify(each)}\n`).join(""),
          )
          done += 1
          const minutes = ((Date.now() - started) / 60000).toFixed(1)
          console.log(
            `${done} of ${jobs.length}: ${job.level}, seed ${job.seed}, after ${minutes} minutes`,
          )
        }
        runs = []
        job = left.shift()
        if (job) child.send(job)
        else child.kill()
      })
      child.on("exit", (code) =>
        job ? reject(new Error(`A worker ended with ${code}`)) : resolve(),
      )
    })
  return Promise.all(
    Array.from({ length: Math.min(workers, jobs.length) }, one),
  )
}

if (process.argv[2] === "--worker") await work(process.argv[3])
else await main()
