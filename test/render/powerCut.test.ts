import { afterAll, describe, expect, it } from "vitest"
import {
  Box3,
  Color,
  type DirectionalLight,
  Light,
  Mesh,
  type Object3D,
  PointLight,
  type ShaderMaterial,
  Vector3,
} from "three"
import { createInnScene } from "@/src/render/innScene"
import { lightsAt } from "@/src/render/powerCut"
import { toSpace } from "@/src/shared/render/space"
import { lampSpots } from "@/src/render/windowsAndLamps"
import { BLACKOUT } from "@/src/sim/blackout"
import { CONFIG } from "@/src/sim/config"
import { minutesAt } from "@/src/sim/clock"
import { strikesWith } from "@/src/sim/lightning"
import { cutPower } from "@/src/sim/power"
import { createGame, type GameState, type Power } from "@/src/sim/state"
import { strikesOf } from "@/src/sim/storm"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { inRoom } from "../places"
import { quietInn as world } from "../quietInn"
import { seenAt } from "../shared/render/looking"
import { still } from "./still"

/*
 * How the inn looks while the power is out: see powerCut.ts.
 */

const SECOND = CONFIG.stepsPerSecond
const LONG = 5 * SECOND

const inn = createInnScene(world)
afterAll(() => inn.dispose())

const at = (room: string, x: number, y: number): Place =>
  inRoom(room, { x: x * CONFIG.unitsPerTile, y: y * CONFIG.unitsPerTile })
const lobby = at("lobby", 10, 8)
const hall = at("hallway", 10, 8)
const byBox: Place = {
  x: middleOf(world.fuseBox!).x,
  y: world.fuseBox!.y + world.fuseBox!.height + CONFIG.unitsPerTile,
}

/** In the storm of the first day, long after any strike and before the next. */
const [quiet] = strikesOf()
  .map(({ step }, i, all) => ({ step, next: all[i + 1]?.step ?? step }))
  .filter(({ step, next }) => step > 6000 && next - step > 3 * LONG)
const NOW = quiet.step + LONG

const game = (
  places: Readonly<Record<string, Place>>,
  changes: Partial<GameState> = {},
): GameState => {
  const state = createGame(world, { seed: 1, players: Object.keys(places) })
  return {
    ...{ ...state, guests: [], mud: [], step: NOW, playFrom: 0 },
    players: Object.entries(places).map(([id, place]) => ({ id, place })),
    ...changes,
  }
}
const outFor = (steps: number): Power => ({ out: NOW - steps, work: 0 })
const show = (state: GameState, isCalm = false) => {
  inn.show(still(state), "ann", isCalm)
  const lights: Light[] = []
  inn.scene.traverseVisible((object) => {
    if (object instanceof Light) lights.push(object)
  })
  const points = lights.filter((light) => light instanceof PointLight)
  return { lights, shining: points.filter(({ intensity }) => intensity > 0) }
}
const find = (name: string) => {
  const found = inn.scene.getObjectByName(name)
  if (!found) throw new Error(`There is no ${name}`)
  return found
}
const lightOf = (object: Object3D) =>
  ((object as Mesh).material as ShaderMaterial).uniforms.uLight.value as Color
const strengthOf = ({ r, g, b }: Color) => r + g + b

describe("how bright the lamps are", () => {
  const lightsOver = (power: Power, isCalm: boolean, seconds: number) =>
    Array.from({ length: seconds * SECOND }, (_, i) =>
      lightsAt(power, NOW + i, isCalm),
    )
  const over = (power: Power, isCalm: boolean) =>
    lightsOver(power, isCalm, 2).map(({ lamps }) => lamps)
  const failing = (isCalm: boolean) =>
    lightsOver({ out: NOW, work: 0 }, isCalm, 6)
  /** The steps from which it gets brighter after it got darker, and the other way. */
  const turnsOf = (levels: readonly number[]) => {
    const ways = levels.flatMap((level, i) =>
      i === 0 || level === levels[i - 1]
        ? []
        : [{ step: i - 1, up: level > levels[i - 1] }],
    )
    return ways.filter(({ up }, i) => i === 0 || up !== ways[i - 1].up)
  }

  it("is all of it until the power goes out, and nothing a moment later", () => {
    expect(lightsAt(null, NOW, false).lamps).toBe(1)
    for (const isCalm of [false, true]) {
      const all = failing(isCalm)
      expect(all[0].lamps).toBe(1)
      const last = BLACKOUT.clunks.at(-1)! * SECOND
      expect(all[last - 2].lamps).toBeGreaterThan(0)
      for (const { lamps, around } of all.slice(last + 1))
        expect([lamps, around]).toEqual([0, 0])
    }
  })

  it("sags twice as it goes out, and surges before the end", () => {
    const lamps = failing(false).map((each) => each.lamps)
    const turns = turnsOf(lamps)
    expect(turns.map(({ up }) => up)).toEqual([false, true, false, true, false])
    const surge = lamps.indexOf(Math.max(...lamps))
    expect(lamps[surge]).toBeGreaterThan(1.2)
    expect(surge).toBeGreaterThan(turns[3].step)
  })

  it("never changes more than three times in a second, the lightning too", () => {
    const seen = failing(false).map(({ lamps, flash }) => lamps + 5 * flash)
    const turns = turnsOf(seen)
    expect(turns.length).toBeGreaterThan(4)
    for (const { step } of turns) {
      const soon = turns.filter(
        (turn) => turn.step >= step && turn.step < step + SECOND,
      )
      expect(soon.length).toBeLessThanOrEqual(3)
    }
  })

  it("only fades with reduced motion, after a soft flash", () => {
    const [calm, full] = [failing(true), failing(false)]
    expect(turnsOf(calm.map(({ lamps }) => lamps))).toHaveLength(1)
    const most = (all: typeof calm) =>
      Math.max(...all.map(({ flash }) => flash))
    expect(most(full)).toBeGreaterThan(0.9)
    expect(most(calm)).toBeGreaterThan(0)
    expect(most(calm)).toBeLessThan(0.4)
  })

  it("lets nobody see a thing right after, and then more and more", () => {
    for (const isCalm of [false, true]) {
      const all = failing(isCalm)
      const at = (seconds: number) => all[Math.round(seconds * SECOND)].sight
      expect(at(BLACKOUT.clunks.at(-1)! + 0.1)).toBe(0)
      expect(at(BLACKOUT.over - 0.1)).toBe(0)
      expect(at(BLACKOUT.over + 0.4)).toBeGreaterThan(0)
      expect(at(BLACKOUT.over + 0.4)).toBeLessThan(1)
      expect(at(BLACKOUT.over + 2)).toBe(1)
    }
  })

  it("flickers once as it comes back", () => {
    const all = over({ back: NOW }, false)
    expect(all[0]).toBeLessThan(0.1)
    expect(all.at(-1)).toBe(1)
    const drops = all.filter(
      (level, i) =>
        i > 0 && level < all[i - 1] && (i === 1 || all[i - 2] <= all[i - 1]),
    )
    expect(drops).toHaveLength(1)
  })

  it("only goes up with reduced motion", () => {
    const all = over({ back: NOW }, true)
    expect(all).toEqual(all.toSorted((one, other) => one - other))
    expect(all.at(-1)).toBe(1)
  })
})

describe("the inn with the power out", () => {
  const bulbsIn = (room: string) =>
    lampSpots(world.rooms[room]).map(({ x, y, z }) => new Vector3(x, y, z))
  const isAtLamp = (room: string) => (light: Light) =>
    bulbsIn(room).some((bulb) => light.position.distanceTo(bulb) < 0.5)

  it("has no lamp on in any room", () => {
    for (const place of [lobby, hall, at("room-3", 9, 10)]) {
      const room = roomAt(world, place)
      show(game({ ann: place }))
      expect(strengthOf(lightOf(find("shades")))).toBeGreaterThan(0)
      const { shining } = show(game({ ann: place }, { power: outFor(LONG) }))
      expect(shining.filter(isAtLamp(room))).toEqual([])
      expect(strengthOf(lightOf(find("shades")))).toBe(0)
    }
  })

  describe("as it goes out", () => {
    const [first] = BLACKOUT.clunks
    const last = BLACKOUT.clunks.at(-1)!
    const after = (seconds: number, isCalm = false, place = hall) => {
      const out = NOW - Math.round(seconds * SECOND)
      const state = game({ ann: place }, { power: { out, work: 0 } })
      return show(state, isCalm)
    }
    const { x, z } = toSpace(hall)
    const farthest = ({ shining }: ReturnType<typeof show>) =>
      Math.max(
        ...shining.map(({ position }) =>
          Math.hypot(position.x - x, position.z - z),
        ),
      )
    const around = ({ lights }: ReturnType<typeof show>) =>
      lights
        .filter((light) => !(light instanceof PointLight))
        .reduce((total, { intensity }) => total + intensity, 0)

    it("has the lamps go out towards whoever looks on, one clunk after the other", () => {
      const all = [first - 0.1, ...BLACKOUT.clunks].map((at) => {
        const seen = after(at + 0.05)
        return { far: farthest(seen), lit: seen.shining.length, ...seen }
      })
      const lamps = world.rooms.hallway.lamps.length
      expect(all.map(({ lit }) => lit)).toEqual([lamps, 3, 2, 1, 0])
      const fars = all.slice(0, -1).map(({ far }) => far)
      expect(fars).toEqual(fars.toSorted((one, other) => other - one))
      expect(new Set(fars).size).toBe(fars.length)
    })

    it("gets darker with each of them, also where there is one lamp", () => {
      for (const place of [hall, at("room-3", 9, 10)]) {
        const levels = [first - 0.1, ...BLACKOUT.clunks].map((seconds) =>
          around(after(seconds + 0.05, false, place)),
        )
        expect(levels).toEqual(levels.toSorted((one, other) => other - one))
        expect(new Set(levels).size).toBe(levels.length)
      }
    })

    it("fades everywhere at once with reduced motion", () => {
      const { shining } = after(first + 0.3, true)
      expect(shining).toHaveLength(world.rooms.hallway.lamps.length)
      const { shining: full } = show(game({ ann: hall }))
      const shares = shining.map(({ intensity }, i) =>
        (intensity / full[i].intensity).toFixed(5),
      )
      expect(new Set(shares).size).toBe(1)
    })

    it("is black then, and dark a moment later", () => {
      for (const place of [hall, lobby, at("room-3", 9, 10)]) {
        const black = after(last + 0.2, false, place)
        expect(black.shining).toEqual([])
        const [least, later] = [
          around(black),
          around(after(BLACKOUT.over + 1.2, false, place)),
        ]
        expect(least).toBeLessThan(0.1 * later)
      }
    })

    it("has the lamp of the fuse box start to blink out of the black", () => {
      const lampAt = (seconds: number) => {
        after(seconds, false, byBox)
        return lightOf(find("fuse lamp")).clone()
      }
      expect(strengthOf(lampAt(last + 0.2))).toBe(0)
      const now = lampAt(BLACKOUT.over + 0.05)
      expect(now.r).toBeGreaterThan(1)
    })
  })

  it("is dark whatever the hour, but never black", () => {
    const steps = [NOW, 24, 24 + 7, 24 + 18].map((hours) =>
      hours === NOW ? NOW : Math.round((hours * CONFIG.stepsPerDay) / 24),
    )
    const around = (state: GameState) =>
      show(state)
        .lights.filter((light) => !(light instanceof PointLight))
        // The sun still comes in by the windows.
        .filter((light) => !light.castShadow)
        .reduce((total, { intensity }) => total + intensity, 0)
    for (const step of steps) {
      const on = around(game({ ann: hall }, { step }))
      // Between two flashes
      const power = { out: step - 4.8 * SECOND, work: 0 }
      const out = around(game({ ann: hall }, { step, power }))
      expect(out, `${minutesAt(step, CONFIG)}`).toBeLessThan(on)
      expect(out).toBeGreaterThan(0)
    }
  })

  it("has no light on anyone there, and no light more or less", () => {
    const places = { ann: hall, bob: at("hallway", 14, 8) }
    const on = show(game(places))
    const { shining, lights } = show(game(places, { power: outFor(LONG) }))
    // One more would have every shader made anew.
    expect(lights).toHaveLength(on.lights.length)
    for (const place of Object.values(places)) {
      const { x, z } = toSpace(place)
      const isNear = ({ position }: Light) =>
        Math.hypot(position.x - x, position.z - z) < 1.5
      expect(shining.filter(isNear)).toEqual([])
    }
  })

  it("has only the lamp of the fuse box shine in the hallway, on and off", () => {
    const over = (isCalm: boolean) =>
      Array.from({ length: 4 * SECOND }, (_, i) => {
        const power = { out: NOW - LONG, work: 0 }
        const state = game({ ann: hall }, { step: NOW + i, power })
        const { shining } = show(state, isCalm)
        const { x } = toSpace(middleOf(world.fuseBox!))
        for (const { position } of shining)
          expect(Math.abs(position.x - x)).toBeLessThan(0.5)
        return shining.reduce((sum, { intensity }) => sum + intensity, 0)
      })
    const blinks = over(false)
    const [least, most] = [Math.min(...blinks), Math.max(...blinks)]
    expect(least).toBeLessThan(0.1 * most)
    // Not so fast that it may bother anyone
    const isLit = blinks.map((each) => each > most / 2)
    const changes = isLit.filter((lit, i) => i > 0 && lit !== isLit[i - 1])
    expect(changes.length).toBeGreaterThan(2)
    expect(changes.length).toBeLessThanOrEqual(3 * 4)
    const calm = over(true)
    expect(new Set(calm).size).toBe(1)
    expect(calm[0]).toBe(most)
  })

  it("has each lamp where it was once the power is back", () => {
    const placesOf = ({ shining }: ReturnType<typeof show>) =>
      shining.map(({ position, intensity, color }) => [
        ...position.toArray(),
        ...color.toArray(),
        intensity,
      ])
    const before = placesOf(show(game({ ann: hall })))
    show(game({ ann: hall }, { power: outFor(LONG) }))
    const back = { back: NOW - LONG }
    expect(placesOf(show(game({ ann: hall }, { power: back })))).toEqual(before)
  })

  it("has the lobby lit by its stove, as long as that burns", () => {
    const stove = world.rooms.lobby.furniture.find(
      ({ kind }) => kind === "stove",
    )!
    const byStove = (fed: number) => {
      const state = game({ ann: lobby }, { power: outFor(LONG) })
      const { x, z } = toSpace(middleOf(stove))
      return show({ ...state, fire: { fed, work: 0 } }).shining.filter(
        ({ position }) => Math.hypot(position.x - x, position.z - z) < 1.2,
      )
    }
    const now = Math.floor(minutesAt(NOW, CONFIG))
    expect(byStove(now)).toHaveLength(1)
    expect(byStove(now - 2 * CONFIG.fire.lasts)).toEqual([])
  })

  it("begins with lightning right outside", () => {
    const sunOf = (state: GameState) =>
      Math.max(
        ...show(state)
          .lights.filter((light) => "isDirectionalLight" in light)
          .map((light) => (light as DirectionalLight).intensity),
      )
    const cut = { ...cutPower(game({ ann: hall })), step: NOW + 2 }
    const still = game({ ann: hall }, { step: NOW + 2 })
    expect(sunOf(cut)).toBeGreaterThan(5 * sunOf(still))
  })

  it("is lit up by every flash, in every room, and dark between them", () => {
    const around = (state: GameState, isCalm: boolean) =>
      show(state, isCalm)
        .lights.filter((light) => !(light instanceof PointLight))
        .reduce((total, { intensity }) => total + intensity, 0)
    const out = NOW
    const cutAt = (step: number, place: Place) =>
      game({ ann: place }, { step, power: { out, work: 0 } })
    const strikes = strikesWith(
      [],
      cutAt(NOW + 40 * SECOND, hall),
      CONFIG,
    ).slice(1)
    expect(strikes.length).toBeGreaterThan(4)
    for (const place of [lobby, hall, at("room-3", 9, 10)])
      for (const { step } of strikes) {
        const [before, struck, over] = [-1, 3, 2 * SECOND].map((by) =>
          around(cutAt(step + by, place), false),
        )
        expect(struck).toBeGreaterThan(6 * before)
        expect(over).toBeLessThan(1.2 * before)
        // Slow and gentle for those who asked for that
        const calm = around(cutAt(step + 3, place), true)
        expect(calm).toBeLessThan(0.4 * struck)
      }
  })

  it("has the lamp of the fuse box red, which is green else", () => {
    const { scene } = inn
    const colorIn = (power: Power | null) => {
      show(game({ ann: byBox }, { power }))
      return lightOf(find("fuse lamp")).clone()
    }
    const on = colorIn(null)
    expect(on.g).toBeGreaterThan(on.r)
    const out = colorIn(outFor(LONG))
    expect(out.r).toBeGreaterThan(2 * out.g)
    const box = new Box3().setFromObject(find("fuse box"))
    const front = box.getCenter(new Vector3()).setZ(box.max.z)
    expect(seenAt(scene, front)).toMatch(/^fuse/)
  })

  it("has no red lamp at the fuse box without any fuel, as nothing is wrong there", () => {
    const power: Power = { out: NOW - LONG, work: 0, noFuel: true }
    for (let i = 0; i < 2 * SECOND; i += 1) {
      const { shining } = show(game({ ann: byBox }, { step: NOW + i, power }))
      expect(shining).toEqual([])
      expect(strengthOf(lightOf(find("fuse lamp")))).toBe(0)
    }
  })

  it("has the washer stand still, with its lamps off", () => {
    const now = Math.floor(minutesAt(NOW, CONFIG))
    const closet = { ann: at("supply-closet", 3, 4) }
    const inside = Object.keys(world.rooms).includes("supply-closet")
    expect(inside).toBe(true)
    const washing = game(closet)
    const laundry = {
      ...washing.laundry,
      washer: { sheets: 1, towels: 0, until: now + 20 },
    }
    const turnAt = (step: number, power: Power | null) => {
      show({ ...washing, laundry, step, power })
      const lit = ["red", "orange", "yellow", "green"].filter(
        (color) => find(`washer: ${color}`).visible,
      )
      return { turn: find("washer: laundry").rotation.z, lit }
    }
    expect(turnAt(NOW, null).lit).toContain("red")
    const one = turnAt(NOW, outFor(LONG))
    expect(one.lit).toEqual([])
    expect(turnAt(NOW + 7, outFor(LONG))).toEqual(one)
  })
})

it("has no flash of lightning if somebody has pulled the fuses, or it is out of fuel", () => {
  const { stepsPerSecond } = CONFIG
  const steps = Array.from({ length: 2 * stepsPerSecond }, (_, i) => i)
  const brightest = (power: Power) =>
    Math.max(...steps.map((step) => lightsAt(power, step, false).flash))
  expect(brightest({ out: 0, work: 0 })).toBeGreaterThan(0)
  expect(brightest({ out: 0, work: 0, byHand: true })).toBe(0)
  expect(brightest({ out: 0, work: 0, noFuel: true })).toBe(0)
})
