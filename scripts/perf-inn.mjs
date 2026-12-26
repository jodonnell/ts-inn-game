/*
 * Speed test: how long its frames take in Chrome with the real
 * graphics card. It runs headless: no window opens.
 *
 *   node scripts/perf-inn.mjs [address] [seconds] [--open]
 *   e.g. node scripts/perf-inn.mjs http://localhost:5173/ 10
 *
 * With `--open`, every door that can starts open, so the most rooms are seen at once.
 *
 * Needs a dev server, Chrome, and Playwright from the project. Leave the
 * computer alone: anything else that draws sways the figures. To judge a
 * change, run it against a dev server of the code before it as well (a second
 * worktree, `npx vite --port 5180`), right after.
 *
 * It first prints the name of the graphics card, and stops if that is only a
 * program. It draws 1440x900 at twice the pixels, in the lobby, the hallway
 * and room 1 at 5:32 AM and midday, and then two pages of 720x900 at once, which
 * play together. It leaves out the opening scene, and its player walks to and fro
 * all the while. For each it prints:
 *
 * - `work`: how long one frame takes from start to finish, graphics card and
 *   all, when frames are drawn one after another without waiting for the
 *   screen. Compare this one. The middle frame and the 95th percentile, in ms.
 *   Under 16.7 is 60 frames a second. Two pages do this at the same time, so
 *   for each of them too.
 * - `gpu`: the graphics card's own time for a frame, by its timer, in the middle
 *   and the 95th percentile. It sways least when the computer has other work.
 *   With two pages, each has the time it waited for the other in it.
 * - `cpu`: the part of it before the graphics card is waited for, in the middle.
 * - `paced`: the time between frames in normal play. The middle one, the 95th
 *   percentile and the slowest, in ms, and how many were late (over 25 ms).
 *   There is no screen, so a clock in Chrome sets the pace: it shows frames that
 *   can't keep up, but not all that a real screen would. On a battery under
 *   20% Chrome draws only 30 a second, whatever the game does.
 * - The size of the picture during `work`, and at the end. If the last is under
 *   2520x1575 (or 1260x1575 for two), the automatic quality has lowered it.
 */
/* global HTMLCanvasElement, KeyboardEvent */
import process from "node:process"
import { chromium } from "@playwright/test"

const [address, wait] = process.argv.slice(2).filter((arg) => arg !== "--open")
const base = new URL(address ?? "http://localhost:5173/").href
const seconds = Number(wait ?? 10)
const isOpen = process.argv.includes("--open")

/** Runs in the page before the game: lets the script take over its frames. */
const takeOver = () => {
  const perf = { driven: false, waiting: new Map(), gaps: [], last: 0 }
  window.perf = perf
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const context = getContext.call(this, kind, ...rest)
    if (kind === "webgl2" && context) perf.gl = context
    return context
  }
  const onScreen = window.requestAnimationFrame.bind(window)
  let id = 0
  window.requestAnimationFrame = (callback) => {
    perf.waiting.set((id += 1), callback)
    return id
  }
  window.cancelAnimationFrame = (which) => perf.waiting.delete(which)
  perf.run = (now) => {
    const due = [...perf.waiting.values()]
    perf.waiting.clear()
    for (const callback of due) callback(now)
  }
  const loop = (now) => {
    onScreen(loop)
    if (perf.driven) return
    if (perf.last) perf.gaps.push(now - perf.last)
    perf.last = now
    perf.run(now)
  }
  onScreen(loop)
  const keys = ["ArrowRight", "ArrowLeft"]
  let turn = 0
  perf.walk = setInterval(() => {
    const send = (type, code) =>
      window.dispatchEvent(new KeyboardEvent(type, { code }))
    send("keyup", keys[turn % 2])
    turn += 1
    send("keydown", keys[turn % 2])
  }, 700)
}

/**
 * Has the game start at play, without the opening scene, and in another room or at
 * another hour, by changing its code.
 */
const startAt = async (page, { hour, map, marker, second }) => {
  const change = (file, from, to) =>
    page.route(`**/src/${file}*`, async (route) => {
      const response = await route.fetch()
      const code = await response.text()
      if (code.search(from) < 0) throw new Error(`${file} has changed`)
      await route.fulfill({ response, body: code.replace(from, to) })
    })
  // With a seat, and alone
  await change("newGame.ts", /scene: true/g, "scene: false")
  await change("session/menu.ts", /scene: true/g, "scene: false")
  await change(
    "sim/config/clock.ts",
    /startMinute: [^,]+,/,
    `startMinute: ${Math.round(hour * 60)},`,
  )
  // All but those of the kitchen and the cellar: with them open, the game of a new inn can't
  // be sent to a second page.
  if (isOpen)
    await change(
      "sim/doors.ts",
      /\[id, isArch\]/,
      "[id, isArch || !/^(kitchen|cellar)\\//.test(id)]",
    )
  await change(
    "sim/rooms.ts",
    /playerStarts: \[[^\]]+\]/,
    `playerStarts: ${JSON.stringify([marker, second ?? marker].map((each) => ({ room: map, marker: each })))}`,
  )
}

const open = async (context, place, search = "") => {
  const page = await context.newPage()
  await page.addInitScript(takeOver)
  await startAt(page, place)
  await page.goto(`${base}?${search}`)
  // Who plays alone is asked to start first.
  if (!search) await page.click(".start button")
  return page
}

const at = (list, share) =>
  list.length === 0
    ? NaN
    : list.toSorted((a, b) => a - b)[
        Math.min(list.length - 1, Math.floor(list.length * share))
      ]

/** Runs in the page: draws frames one after another, as fast as they go. */
const work = async () => {
  const { perf } = window
  const timer = perf.gl.getExtension("EXT_disjoint_timer_query_webgl2")
  const queries = []
  const { width, height } = perf.gl.canvas
  perf.driven = true
  const pixel = new Uint8Array(4)
  const whole = []
  const cpu = []
  for (let i = 0; i < 270; i += 1) {
    const query = timer && perf.gl.createQuery()
    const start = performance.now()
    if (query) perf.gl.beginQuery(timer.TIME_ELAPSED_EXT, query)
    perf.run(perf.last + (i * 1000) / 60)
    if (query) perf.gl.endQuery(timer.TIME_ELAPSED_EXT)
    if (query && i >= 30) queries.push(query)
    if (i >= 30) cpu.push(performance.now() - start)
    // Waits until the graphics card has finished.
    perf.gl.bindFramebuffer(perf.gl.FRAMEBUFFER, null)
    perf.gl.readPixels(0, 0, 1, 1, 6408, 5121, pixel)
    if (i >= 30) whole.push(performance.now() - start)
  }
  // The card's timer says what it has only after a while.
  await new Promise((resolve) => setTimeout(resolve, 300))
  const gpu = queries
    .filter((q) => perf.gl.getQueryParameter(q, perf.gl.QUERY_RESULT_AVAILABLE))
    .map((q) => perf.gl.getQueryParameter(q, perf.gl.QUERY_RESULT) / 1e6)
  perf.driven = false
  return { whole, cpu, gpu, drawn: `${width}x${height}` }
}

const measure = async (pages) => {
  for (const page of pages) await page.waitForFunction(() => window.perf.gl)
  await pages[0].waitForTimeout(1000)
  // All at the same time, so that they share the graphics card as in play.
  const worked = await Promise.all(pages.map((page) => page.evaluate(work)))
  // Only then do they play: the time they were busy for is no gap.
  await pages[0].waitForTimeout(300)
  for (const page of pages) {
    await page.evaluate(() => {
      window.perf.gaps = []
      window.perf.last = 0
    })
  }
  await pages[0].waitForTimeout(seconds * 1000)
  const played = await Promise.all(
    pages.map((page) =>
      page.evaluate(() => {
        const { width, height } = window.perf.gl.canvas
        return { gaps: window.perf.gaps, pixels: `${width}x${height}` }
      }),
    ),
  )
  return worked.map((each, i) => ({ ...each, ...played[i] }))
}

const report = (name, { gaps, whole, cpu, gpu, drawn, pixels }) => {
  const ms = (value) => value.toFixed(1)
  const late = gaps.filter((gap) => gap > 25).length
  console.log(
    `${name.padEnd(24)} work ${ms(at(whole, 0.5))} / ${ms(at(whole, 0.95))}` +
      `   gpu ${ms(at(gpu, 0.5))} / ${ms(at(gpu, 0.95))}` +
      `   cpu ${ms(at(cpu, 0.5))}   paced ${ms(at(gaps, 0.5))} / ${ms(at(gaps, 0.95))} / ` +
      `${ms(at(gaps, 1))}, ${late} of ${gaps.length} late   ${drawn} then ${pixels}`,
  )
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=metal"],
})
const blank = await browser.newPage()
const card = await blank.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2")
  const names = gl.getExtension("WEBGL_debug_renderer_info")
  return gl.getParameter(names.UNMASKED_RENDERER_WEBGL)
})
await blank.close()
console.log(card)
if (/swiftshader|software|llvmpipe/i.test(card)) {
  await browser.close()
  throw new Error("This isn't a real graphics card, so the times mean nothing")
}
for (const [name, place] of [
  ["lobby, 5:32", { hour: 5.534, map: "lobby", marker: "manager-room-door" }],
  ["hallway, 5:32", { hour: 5.534, map: "hallway", marker: "lobby-door" }],
  ["lobby, midday", { hour: 12.5, map: "lobby", marker: "manager-room-door" }],
  ["hallway, midday", { hour: 12.5, map: "hallway", marker: "lobby-door" }],
  ["room 1, 5:32", { hour: 5.534, map: "room-1", marker: "guest-spot" }],
  ["room 1, midday", { hour: 12.5, map: "room-1", marker: "guest-spot" }],
]) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  })
  const page = await open(context, place)
  const [result] = await measure([page])
  report(name, result)
  await context.close()
}

// Two pages of one browser, as they talk to each other through it.
const context = await browser.newContext({
  viewport: { width: 720, height: 900 },
  deviceScaleFactor: 2,
})
const place = {
  ...{ hour: 5.534, map: "hallway" },
  ...{ marker: "lobby-door", second: "room-1-door" },
}
const one = await open(context, place, "&seat=1")
const two = await open(context, place, "&seat=2")
const results = await measure([one, two])
results.forEach((result, i) => report(`two at once, seat ${i + 1}`, result))
await browser.close()
