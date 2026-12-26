import { expect, it } from "vitest"
import { Color, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three"
import { nameSign } from "@/src/render/signs"
import { join } from "@/src/shared/render/shapes"
import { createWords } from "@/src/ui/words"
import { LOCALES } from "@/src/shared/ui/locale"

const PLACE = { x: 5, top: 1, z: 2, width: 1.4, rim: 0x2fa8a0 }

/** Looks straight at a sign. Tells its colour at a spot, if it is there. */
const lookAt = (name: string) => {
  const mesh = new Mesh(join(nameSign(name, PLACE)), new MeshBasicMaterial())
  return (x: number, y: number) => {
    const from = new Vector3(x, y, PLACE.z + 5)
    const [hit] = new Raycaster(from, new Vector3(0, 0, -1)).intersectObject(
      mesh,
    )
    if (!hit) return null
    const colors = mesh.geometry.getAttribute("color")
    return new Color().fromBufferAttribute(colors as never, hit.face!.a)
  }
}

/** The sign as rows of "#" for ink and "." for what it is on, from its top. */
const drawn = (name: string) => {
  const at = lookAt(name)
  const rows: string[] = []
  for (let y = PLACE.top + 0.1; y > PLACE.top - 1; y -= 0.01) {
    let row = ""
    for (let x = PLACE.x - 0.8; x <= PLACE.x + 0.8; x += 0.01) {
      const light = at(x, y)?.getHSL({} as never, "srgb").l
      row += light === undefined ? " " : light < 0.35 ? "#" : "."
    }
    if (row.trim()) rows.push(row)
  }
  return rows
}

it("has dark letters on a light sign", () => {
  const all = drawn("I").join("")
  expect(all).toContain("#")
  expect(all).toContain(".")
})

/** The rows of a sign with ink on them, each cut to where there is any. */
const inkOf = (name: string) => {
  const rows = drawn(name).filter((row) => row.includes("#"))
  const from = Math.min(...rows.map((row) => row.indexOf("#")))
  const to = Math.max(...rows.map((row) => row.lastIndexOf("#")))
  return rows.map((row) => row.slice(from, to + 1))
}

/** All that is written on doors, and where a wing is built. */
const names = LOCALES.flatMap((locale) => {
  const { opens, ...cards } = createWords(locale).doorCards()
  return [...Object.values(cards), ...Object.values(opens)]
})

it("has every letter of what is on doors, each with its own shape", () => {
  const letters = [...new Set(names.join("").toUpperCase())].filter(
    (letter) => letter !== " ",
  )
  expect(letters.length).toBeGreaterThan(10)
  const shapes = letters.map((letter) => inkOf(letter).join("\n"))
  expect(new Set(shapes).size).toBe(letters.length)
  expect(shapes).not.toContain("")
  // Small ones are written as capitals, which are easier to read from afar.
  expect(inkOf("m")).toEqual(inkOf("M"))
})

/** How many stretches of ink there are from one side to the other. */
const stretchesIn = (rows: readonly string[]) => {
  const columns = [...rows[0]].map((_, i) => rows.some((row) => row[i] === "#"))
  return columns.filter((ink, i) => ink && !columns[i - 1]).length
}
/** The lines that are written on a sign, each with its rows. */
const linesOf = (name: string) => {
  const lines: string[][] = [[]]
  for (const row of drawn(name)) {
    if (row.includes("#")) lines.at(-1)!.push(row)
    else if (lines.at(-1)!.length > 0) lines.push([])
  }
  return lines.filter(({ length }) => length > 0)
}

it("has a line for each word, its letters side by side", () => {
  const lines = linesOf("Master bedroom")
  expect(lines.map(stretchesIn)).toEqual([6, 7])
})

it.each(names)("leaves room around its words: %s", (words) => {
  const rows = drawn(words)
  const isFree = (row: string) => !row.includes("#")
  for (const edge of [rows.slice(0, 2), rows.slice(-2)])
    expect(edge.every(isFree)).toBe(true)
  for (const row of rows) {
    if (isFree(row)) continue
    const [left, right] = [row.indexOf("#"), row.lastIndexOf("#")]
    expect(left - row.indexOf(".")).toBeGreaterThanOrEqual(6)
    expect(row.lastIndexOf(".") - right).toBeGreaterThanOrEqual(6)
  }
})

it("has a rim, in the colour of the room's key", () => {
  const at = lookAt("I")
  const colorAt = (x: number) => at(x, PLACE.top - 0.2)?.getHex()
  for (const side of [-1, 1]) {
    expect(colorAt(PLACE.x + side * (PLACE.width / 2 - 0.02))).toBe(PLACE.rim)
    expect(colorAt(PLACE.x + side * (PLACE.width / 2 - 0.08))).not.toBe(
      PLACE.rim,
    )
  }
})

it("has no gap like one between words where an A leans away from a letter", () => {
  /** How much is free between two letters, right across the line. */
  const between = (pair: string) => {
    const rows = inkOf(pair)
    return [...rows[0]].filter((_, i) => rows.every((row) => row[i] !== "#"))
      .length
  }
  expect(between("HI")).toBeGreaterThan(0)
  for (const pair of ["TA", "PA"])
    expect(between(pair)).toBeLessThan(0.6 * between("HI"))
})

it("is the right way up, and not as in a mirror", () => {
  const rows = inkOf("L")
  const halfway = Math.floor(rows[0].length / 2)
  const top = rows.slice(0, rows.length / 2)
  // Its stem is on the left, and its foot goes to the right.
  for (const row of top) {
    expect(row.slice(0, halfway)).toContain("#")
    expect(row.slice(halfway)).not.toContain("#")
  }
  expect(rows.at(-3)!.slice(halfway)).toContain("#")
})

it("has its letters stand out enough never to flicker", () => {
  const shape = join(nameSign("L", PLACE))
  const places = shape.getAttribute("position")
  const colors = shape.getAttribute("color")
  const front = { ink: -Infinity, sign: -Infinity }
  for (let i = 0; i < places.count; i += 1) {
    const color = new Color().fromBufferAttribute(colors as never, i)
    const { l } = color.getHSL({} as never, "srgb")
    const part = l < 0.35 ? "ink" : "sign"
    front[part] = Math.max(front[part], places.getZ(i))
  }
  expect(front.ink - front.sign).toBeGreaterThan(0.003)
})
