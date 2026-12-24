import { createHash } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { expect, it } from "vitest"
import { BufferGeometry, Light, Material, Matrix4, Mesh, Points, ShaderLib, ShaderMaterial, SkinnedMesh, Sprite, type Object3D } from "three"
import { createInnScene } from "@/src/render/innScene"
import { readSave, writeSave } from "@/src/save/format"
import { createEars } from "@/src/session/sounds"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { hudOf } from "@/src/ui/hud"
import { quietInn } from "../test/quietInn"

/*
 * Plays recorded inputs again and compares all that comes of them with what came of them
 * before the refactoring: the states, what is shown over them, what is heard and drawn.
 * GOLDEN=write writes what is so now as what is right. Only for changes that are meant.
 */
type Sums = Record<string, string[]>
const sorted = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(sorted)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)]))
    : value
const hash = (text: string | NodeJS.ArrayBufferView) => createHash("sha1").update(text).digest("hex").slice(0, 10)
const sum = (value: unknown) => hash(JSON.stringify(sorted(value)) ?? "none")

const shapes = new WeakMap<BufferGeometry, string>()
const shapeOf = (g: BufferGeometry) => {
  const known = shapes.get(g)
  if (known) return known
  const all = Object.entries(g.attributes).sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([n, a]) => n + hash(a.array as Float32Array)).join()
  const made = hash(all + (g.index ? hash(g.index.array as Uint16Array) : ""))
  shapes.set(g, made)
  return made
}
const round = (n: number) => (Math.abs(n) < 5e-5 ? 0 : Number(n.toFixed(4)))
const kindOf = (m: Material) => {
  const lib = { MeshStandardMaterial: ShaderLib.standard, MeshPhysicalMaterial: ShaderLib.physical, MeshLambertMaterial: ShaderLib.lambert, MeshBasicMaterial: ShaderLib.basic, MeshDepthMaterial: ShaderLib.depth, MeshDistanceMaterial: ShaderLib.distance }[m.type]
  let code = ""
  if (m instanceof ShaderMaterial) code = m.vertexShader + m.fragmentShader
  else if (lib) {
    const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, defines: {} }
    m.onBeforeCompile(shader as never, null as never)
    code = shader.vertexShader + shader.fragmentShader + Object.keys(shader.uniforms).sort()
  }
  const { color, emissive, opacity, transparent, side, depthWrite, visible, toneMapped, roughness, metalness, vertexColors, blending } = m as never as Record<string, never>
  const hex = (c?: { getHex(): number }) => c?.getHex()
  return [m.type, hash(code), hex(color), hex(emissive), opacity, transparent, side, depthWrite, visible, toneMapped, roughness, metalness, vertexColors, blending].join()
}
const drawnIn = (scene: Object3D): string[] => {
  scene.updateMatrixWorld(true)
  const lines: string[] = []
  const kinds = new Map<Material, string>()
  const kind = (m: Material) => { if (!kinds.has(m)) kinds.set(m, kindOf(m)); return kinds.get(m)! }
  const inverse = new Matrix4()
  scene.traverseVisible((o) => {
    const at = o.matrixWorld.elements.map(round).join()
    if (o instanceof Light) lines.push(`light ${o.name} ${o.type} ${round(o.intensity)} ${o.color.getHex()} ${at} ${o.castShadow}`)
    if (!(o instanceof Mesh || o instanceof Points || o instanceof Sprite)) return
    const materials = [o.material].flat() as Material[]
    const bones = o instanceof SkinnedMesh
      ? o.skeleton.bones.map((b) => inverse.copy(b.matrixWorld).elements.map(round).join()).join(";") : ""
    lines.push(`${o.name} ${shapeOf(o.geometry)} ${at} ${o.renderOrder} ${o.castShadow} ${o.receiveShadow} ${o.frustumCulled} ${o.layers.mask} ${materials.map(kind).join("|")} ${bones && hash(bones)}`)
  })
  return lines.sort()
}

const earsOf = (world: typeof innWorld, playerId: string) => {
  const heard: unknown[] = []
  const last: Record<string, number> = {}
  const goesOn = (name: string) => (loud: number) => {
    if (last[name] !== loud) heard.push([name, loud])
    last[name] = loud
  }
  const ears = createEars({
    world, playerId,
    play: (sound, how) => heard.push([sound, how ?? null]),
    ...{ rain: goesOn("rain"), ring: goesOn("ring"), mop: goesOn("mop"), spark: goesOn("spark") },
    ...{ flood: goesOn("flood"), air: goesOn("air"), crickets: goesOn("crickets") },
    hush: () => heard.push("hush"),
  })
  return { ears, heard }
}

export const check = (name: string, { draws = true } = {}) =>
  it(`${name} goes as it did`, () => {
    const { isInn, start, inputs } = JSON.parse(gunzipSync(readFileSync(`golden/data/${name}.json.gz`)).toString()) as { isInn: boolean; start: GameState; inputs: Inputs[] }
    const world = isInn ? innWorld : quietInn
    const sums: Sums = { states: [], shared: [], saves: [], huds: [], heard: [], drawn: [], can: [] }
    const ids = start.players.map(({ id }) => id)
    const ears = ids.map((id) => earsOf(world, id))
    const inn = draws ? createInnScene(world) : undefined
    const pictures: string[][] = []
    const every = Math.floor(inputs.length / 60)
    let before = start
    let state = start
    const parts = new Map<string, string>()
    const same = new Map<string, unknown>()
    let kept = 0
    inputs.forEach((input, i) => {
      before = state
      state = tick(world, state, input)
      for (const key of Object.keys(state)) if (state[key as "keys"] === before[key as "keys"]) kept += 1
      if (i % 20 === 0 || i % every < 3) {
        for (const [key, value] of Object.entries(state)) {
          if (same.get(key) !== value) parts.set(key, sum(value))
          same.set(key, value)
        }
        sums.states.push(`${state.step} ${[...parts].filter(([k]) => k in state).sort().map(([k, v]) => `${k}:${v.slice(0, 5)}`).join(" ")}`)
      }
      if (i % 3 === 0) ears.forEach(({ ears }) => (ears as (s: GameState) => void)(state))
      if (i % 25 === 0)
        sums.huds.push(`${state.step} ${sum(ids.map((id) => hudOf(world, { previous: before, current: state, alpha: 0.5 }, id, CONFIG)))}`)
      if (i % 25 === 0)
        sums.can.push(sum(state.players.map((p) => interactionsOf(world, state, p, CONFIG))))
      if (i % 1000 === 0) {
        sums.shared.push(`${state.step} ${kept}`)
        const text = writeSave(state)
        sums.saves.push(hash(text))
        if (isInn) expect(readSave(text).ok).toBe(true)
        expect(stateOf(state, world)).toBe(state)
      }
      if (inn && i % every < 3) {
        const viewer = ids[Math.floor(i / every) % ids.length]
        inn.show({ previous: before, current: state, alpha: 0.4 }, viewer, i % 7 === 0)
        const lines = drawnIn(inn.scene)
        sums.drawn.push(`${state.step} ${hash(lines.join("\n"))}`)
        if (process.env.GOLDEN_LINES) pictures.push([`# ${state.step}`, ...lines])
      }
    })
    ears.forEach(({ heard }, i) => sums.heard.push(`${ids[i]} ${heard.length} ${sum(heard)}`))
    inn?.dispose()
    if (process.env.GOLDEN_LINES) writeFileSync(`golden/data/${name}.lines-${process.env.GOLDEN_LINES}.txt`, pictures.flat().join("\n"))
    const file = `golden/data/${name}.sums.json`
    if (process.env.GOLDEN === "write" || !existsSync(file)) writeFileSync(file, JSON.stringify(sums, null, 1))
    const right = JSON.parse(readFileSync(file, "utf8")) as Sums
    for (const key of Object.keys(right)) expect({ [key]: sums[key] }).toEqual({ [key]: right[key] })
  })
