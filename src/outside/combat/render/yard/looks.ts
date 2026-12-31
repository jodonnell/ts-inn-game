import type { BufferGeometry } from "three"
import type { Head, HeadLook } from "@/src/shared/render/heads"
import type { Area } from "@/src/shared/render/shapes"

/** What somebody looks like. */
export type Look = Readonly<{
  head: HeadLook
  /** Their brows, hair and whatever else they never take off. */
  top: (head: Head) => BufferGeometry[]
  /** What they have on by day, from the neck to the shoes. */
  day: (skin: number) => BufferGeometry[]
}>

/** Somebody who is only there, and has no part in a fight. */
export type Folk = Readonly<{
  id: string
  look: Look | BufferGeometry
  /** Which way they look: see geometry.ts. */
  way: number
  /** Who frets stands with their hands held tight. */
  does: "stands" | "frets" | "lies" | "works" | "sits"
  /** How tall they are. It is missing for who is grown up. */
  size?: number
  /** How well they are: 0 and below is badly. It is missing for who is as ever. */
  mood?: number
}>

/** What all who fight look like, and what they carry: whoever shows a fight says it. */
export type Looks = Readonly<{
  /** Of each player. */
  managers: () => BufferGeometry[]
  /** Those who are against them. They come in their dressing gowns. */
  guests: readonly Pick<Look, "head" | "top">[]
  /** Whom one can free out there, by who they are. */
  freed: Readonly<Record<string, Look>>
  /** What each guest of the inn looks like who may sit out there, by their look from 1 on. */
  strays: readonly Look[]
  /** A piece of luggage without a tag. */
  luggage: (kind: "suitcase" | "holdall", area: Area) => BufferGeometry
}>
