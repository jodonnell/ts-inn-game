/*
 * Makes music for the inn out of pieces that everybody knows, each with a dozen layers or
 * more: see scripts/riffs, where each has a file.
 *
 *   node scripts/make-riffs.mjs folder             all of them
 *   node scripts/make-riffs.mjs folder canon       only this one
 *   node scripts/make-riffs.mjs folder canon flute only this layer of it
 *   node scripts/make-riffs.mjs --game             those that the game plays
 *
 * The game's go to assets/music, and end instead of going round. How long they are, in
 * seconds, goes to records.json there. The others are written only where that is asked for. Each
 * is a loop, the same every time: an MP3, which goes on into its start again for a moment, and a JSON file that says which layers are heard
 * when. It needs ffmpeg with LAME: FFMPEG says where it is, if it isn't in the PATH.
 */
/* global console, process, Buffer */
import { spawnSync } from "node:child_process"
import { mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { SR } from "./band.mjs"
import { loudnessOf, perform } from "./orchestra.mjs"

const [folder, wanted, ...only] = process.argv.slice(2)
if (!folder) {
  console.error("Say which folder: node scripts/make-riffs.mjs folder")
  process.exit(1)
}

/** What the game plays, by src/session/records.ts, and how long each rings at its end */
const RECORDS = ["longwinter", "rainrecord", "cellar", "corridor"]
const RINGS = 4
const makeRecords = async () => {
  const into = new URL("../assets/music/", import.meta.url)
  const lengths = {}
  for (const name of RECORDS) {
    const { default: piece } = await import(`./riffs/${name}.mjs`)
    const { mix, seconds } = perform(piece, undefined, RINGS)
    write(new URL(`${name}.mp3`, into).pathname, mix, 0)
    lengths[name] = Number(seconds.toFixed(3))
  }
  writeFileSync(new URL("records.json", into), `${JSON.stringify(lengths)}\n`)
  console.log(lengths)
}

/** A little of the start comes again at the end, as an MP3 isn't cut off to the sample. */
const AGAIN = 0.3
const write = (path, stereo, again = AGAIN) => {
  const more = Math.round(again * SR)
  const [left, right] = stereo.map((x) => [...x, ...x.subarray(0, more)])
  const samples = new Float32Array(2 * left.length)
  left.forEach((v, i) => samples.set([v, right[i]], 2 * i))
  const { status, error, stderr } = spawnSync(
    process.env.FFMPEG ?? "ffmpeg",
    [
      ...["-y", "-loglevel", "error", "-f", "f32le", "-ar", SR, "-ac", 2],
      ...["-i", "-", "-c:a", "libmp3lame", "-b:a", "160k", "-bitexact", path],
    ].map(String),
    { input: Buffer.from(samples.buffer) },
  )
  if (error) throw error
  if (status !== 0) throw new Error(String(stderr))
}

if (folder === "--game") {
  await makeRecords()
  process.exit(0)
}
mkdirSync(folder, { recursive: true })
const names = readdirSync(new URL("riffs/", import.meta.url))
  .map((file) => file.replace(/\.mjs$/, ""))
  .filter((name) => !wanted || name === wanted)
if (names.length === 0) throw new Error(`No such piece: ${wanted}`)
for (const name of names) {
  const { default: piece } = await import(`./riffs/${name}.mjs`)
  const { mix, score, seconds } = perform(piece, only.length ? only : undefined)
  const file = [name, ...only].join("-")
  write(join(folder, `${file}.mp3`), mix)
  const { title, after, about, phrase, steps } = piece
  const phrases = steps / phrase
  writeFileSync(
    join(folder, `${file}.json`),
    JSON.stringify({ title, after, about, seconds, phrases, layers: score }),
  )
  console.log(
    `${file}: ${seconds.toFixed(0)} seconds, ${score.length} layers, ` +
      `${loudnessOf(mix).toFixed(1)} LUFS`,
  )
}
