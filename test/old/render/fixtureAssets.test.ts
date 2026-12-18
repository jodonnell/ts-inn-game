import { describe, expect, it } from "vitest"
import { getFixtureAsset } from "@/src/old/render/fixtureAssets"
import bathroomTileset from "@/assets/spritesheets/bathroom_tileset.png"

describe("fixture assets", () => {
  it("uses bathroom tileset frames for the messy bed until cleaning finishes, then the clean bed", () => {
    const messyBed = {
      source: bathroomTileset,
      frame: { x: 0, y: 96, width: 64, height: 64 },
    }
    const cleanBed = {
      source: bathroomTileset,
      frame: { x: 64, y: 96, width: 64, height: 64 },
    }

    expect(getFixtureAsset({ type: "bed", state: "dirty" })).toEqual(messyBed)
    expect(getFixtureAsset({ type: "bed", state: "cleaning" })).toEqual(
      messyBed,
    )
    expect(getFixtureAsset({ type: "bed", state: "clean" })).toEqual(cleanBed)
  })
})

it("shows a puddle until containment, then a bucket beneath the still-active leak", () => {
  const wet = getFixtureAsset({ type: "leak", state: "dirty" })
  expect(wet.frame).toEqual({ x: 0, y: 0, width: 64, height: 96 })
  expect(getFixtureAsset({ type: "leak", state: "cleaning" })).toEqual(wet)
  const contained = getFixtureAsset({ type: "leak", state: "contained" })
  expect(contained.source).toBe(wet.source)
  expect(contained.frame).toEqual({ x: 64, y: 0, width: 64, height: 96 })
})

it("renders a small muddy puddle until cleaning finishes", () => {
  const dirty = getFixtureAsset({ type: "mud", state: "dirty" })
  expect(dirty.frame).toEqual({ x: 0, y: 0, width: 24, height: 12 })
  expect(getFixtureAsset({ type: "mud", state: "cleaning" })).toEqual(dirty)
})
