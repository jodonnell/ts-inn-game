/*
 * What is different for who looks through a camera: its picture is coarse, and seen from high up
 * there are no shadows, which are only worked out near the middle of a picture anyway.
 */

/** No more pixels than this for each CSS pixel, across and down. */
const SHARPEST = 1
/** Shadows begin to fade once all looks this large, where 1 is as usual, and are gone at the other. */
const FADES = { from: 0.55, to: 0.35 }

export const sharpnessFor = (ratio: number, isCamera: boolean): number =>
  isCamera ? Math.min(ratio, SHARPEST) : ratio

/** How much of its shadows a picture has, from 0 to 1. */
export const shadowsAt = (zoom: number): number =>
  Math.max(0, Math.min(1, (zoom - FADES.to) / (FADES.from - FADES.to)))

/** Whether they needn't be worked out at all. */
export const isShadowless = (zoom: number): boolean => zoom <= FADES.to
