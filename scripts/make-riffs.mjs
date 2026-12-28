/*
 * Makes music for the inn out of pieces that everybody knows, each with a dozen layers or
 * more: see scripts/riffs, where each has a file.
 *
 *   node scripts/make-riffs.mjs folder             all of them
 *   node scripts/make-riffs.mjs folder canon       only this one
 *   node scripts/make-riffs.mjs folder canon flute only this layer of it
 *   node scripts/make-riffs.mjs --game             those that the game plays
 *   node scripts/make-riffs.mjs --game cellar lake only these of them
 *   node scripts/make-riffs.mjs --street           what is heard outside
 *   node scripts/make-riffs.mjs --keys             the piano keys that the game plays there itself
 *
 * The game's go to assets/music, and end instead of going round. How long they are, in
 * seconds, goes to records.json there. What is heard outside is in stems, a loop each,
 * which go to assets/music/street, with how long the loops of each piece are in stems.json. The others are written only where that is asked for. Each
 * is a loop, the same every time: an MP3, which goes on into its start again for a moment, and a JSON file that says which layers are heard
 * when. It needs ffmpeg with LAME: FFMPEG says where it is, if it isn't in the PATH.
 */
import { execFile, spawnSync } from "node:child_process"
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"
import { SR } from "./band.mjs"
import { hallOf, loudnessOf, perform, warm } from "./orchestra.mjs"
import { strike } from "./riffs/doppelganger.mjs"

const [folder, wanted, ...only] = process.argv.slice(2)
if (!folder) {
  console.error("Say which folder: node scripts/make-riffs.mjs folder")
  process.exit(1)
}

/** What the game plays, by src/session/records.ts, and how long each rings at its end */
const RECORDS = [
  ...["longwinter", "rainrecord", "cellar", "corridor"],
  ...["nocturne", "funeral", "dustsheets", "lake", "remember", "caprice"],
  ...["folly", "serenade", "stairs", "laundry", "everybody", "bucket"],
  ...["latecheckout", "wayhome", "lullaby", "disturb"],
]
const RINGS = 4
const MUSIC = new URL("../assets/music/", import.meta.url)
/** Makes one of them, and says how long it is. */
const makeRecord = async (name) => {
  const { default: piece } = await import(`./riffs/${name}.mjs`)
  const { mix, seconds } = perform(piece, undefined, RINGS)
  write(fileURLToPath(new URL(`${name}.mp3`, MUSIC)), mix, 0)
  console.log(seconds.toFixed(3))
}
/** So many are made at once, each by a program of its own. */
const AT_ONCE = 3
const makeAll = async (names, known, how, file) => {
  const strange = names.find((name) => !known.includes(name))
  if (strange) throw new Error(`The game doesn't play ${strange}`)
  const lengths = JSON.parse(readFileSync(file, "utf8"))
  const left = [...names]
  const work = async () => {
    for (let name = left.shift(); name; name = left.shift()) {
      const { stdout } = await promisify(execFile)(process.execPath, [
        ...[fileURLToPath(import.meta.url), how, name],
      ])
      lengths[name] = Number(stdout)
      console.log(`${name}: ${lengths[name]} seconds`)
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  const all = known.filter((name) => name in lengths)
  const sorted = Object.fromEntries(all.map((name) => [name, lengths[name]]))
  writeFileSync(file, `${JSON.stringify(sorted)}\n`)
}

/** A little of the start comes again at the end, as an MP3 isn't cut off to the sample. */
const AGAIN = 0.3
const EVEN = ["-b:a", "160k"]
/** For what is mostly silence, which takes hardly any room then */
const BY_NEED = ["-q:a", "3"]
const write = (path, stereo, again = AGAIN, size = EVEN) => {
  const more = Math.round(again * SR)
  const [left, right] = stereo.map((x) => [...x, ...x.subarray(0, more)])
  const samples = new Float32Array(2 * left.length)
  left.forEach((v, i) => samples.set([v, right[i]], 2 * i))
  const { status, error, stderr } = spawnSync(
    process.env.FFMPEG ?? "ffmpeg",
    [
      ...["-y", "-loglevel", "error", "-f", "f32le", "-ar", SR, "-ac", 2],
      ...["-i", "-", "-c:a", "libmp3lame", ...size, "-bitexact", path],
    ].map(String),
    { input: Buffer.from(samples.buffer) },
  )
  if (error) throw error
  if (status !== 0) throw new Error(String(stderr))
}

if (folder === "--record") {
  await makeRecord(wanted)
  process.exit(0)
}
if (folder === "--game") {
  const names = wanted ? [wanted, ...only] : RECORDS
  await makeAll(names, RECORDS, "--record", new URL("records.json", MUSIC))
  process.exit(0)
}
/** What is heard outside, in turns */
const SPARSE = ["maiden", "catacombs", "midnight", "miserere", "nature"]
const STREET = ["erlking", "lacrimosa", "doppelganger", ...SPARSE]
/** Each stem is as loud as the others: src/outside/town/ui/streetMusic.ts mixes them. */
const makeStreet = async (name) => {
  const { default: piece } = await import(`./riffs/${name}.mjs`)
  const left = new Set(Object.values(piece.stems).flat())
  mkdirSync(new URL(`street/${name}/`, MUSIC), { recursive: true })
  let length = 0
  for (const [stem, layers] of Object.entries(piece.stems)) {
    const { mix, score, seconds } = perform(piece, layers)
    if (score.length !== layers.length) throw new Error(`Not all of ${stem}`)
    score.forEach((layer) => left.delete(layer.name))
    write(
      fileURLToPath(new URL(`street/${name}/${stem}.mp3`, MUSIC)),
      mix,
      AGAIN,
      SPARSE.includes(name) ? BY_NEED : EVEN,
    )
    length = seconds
  }
  if (left.size > 0) throw new Error(`In no stem: ${[...left]}`)
  console.log(length)
}
if (folder === "--stems") {
  await makeStreet(wanted)
  process.exit(0)
}
if (folder === "--street") {
  const names = wanted ? [wanted, ...only] : STREET
  await makeAll(names, STREET, "--stems", new URL("street/stems.json", MUSIC))
  process.exit(0)
}

/** Each key with its hall, by its MIDI number: how long it rings in seconds, and how hard it is hit */
const KEYS = {
  ...{ 59: [9, 0.7], 58: [9, 0.7], 62: [9, 0.7], 61: [9, 0.7] },
  ...{ 35: [9, 1], 34: [9, 1], 73: [2.5, 0.8], 74: [2.5, 0.8] },
}
const PEAK = 0.8
const makeKey = (m, [seconds, hard]) => {
  const dry = new Float64Array(Math.round((seconds + 3) * SR))
  dry.set(strike(m, seconds, hard))
  const hall = hallOf(
    dry.map((v) => v * 0.5),
    5,
  )
  const sides = hall.map((side) =>
    side.map((v, i) => (dry[i] + v) * Math.min(1, (dry.length - i) / SR)),
  )
  sides.forEach(warm)
  const most = sides.reduce(
    (peak, side) => side.reduce((max, v) => Math.max(max, Math.abs(v)), peak),
    0,
  )
  return sides.map((side) => side.map((v) => (v * PEAK) / most))
}
if (folder === "--keys") {
  mkdirSync(new URL("street/keys/", MUSIC), { recursive: true })
  for (const [m, how] of Object.entries(KEYS))
    write(
      fileURLToPath(new URL(`street/keys/${m}.mp3`, MUSIC)),
      makeKey(Number(m), how),
      0,
    )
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
