// @vitest-environment jsdom
import { expect, it, vi } from "vitest"
import { renderHook } from "@testing-library/react"
import { createPictures } from "@/src/ui/pictures"
import { useEachPicture } from "@/src/shared/ui/pictures"
import { BY_DOOR, gameWith, pictureOf } from "./inn"

const state = gameWith({ ann: { place: BY_DOOR } })

it("keeps the last picture, and tells everyone watching of each", () => {
  const pictures = createPictures()
  expect(pictures.latest()).toBeNull()
  const seen = vi.fn(() => pictures.latest())
  const stop = pictures.watch(seen)

  const [one, two, three] = [1, 2, 3].map(() => pictureOf(state))
  pictures.show(one)
  expect(pictures.latest()).toBe(one)
  pictures.show(two)
  expect(seen.mock.results.map(({ value }) => value)).toEqual([one, two])
  stop()
  pictures.show(three)
  expect(seen).toHaveBeenCalledTimes(2)
  expect(pictures.latest()).toBe(three)
})

it("calls a component for each picture, once, until it is gone", () => {
  const pictures = createPictures()
  const listener = vi.fn()
  const [one, two, three] = [1, 2, 3].map(() => pictureOf(state))
  pictures.show(one)
  const { rerender, unmount } = renderHook(() =>
    useEachPicture(pictures, listener),
  )
  expect(listener.mock.calls).toEqual([[one]])
  rerender()
  listener.mockClear()
  pictures.show(two)
  expect(listener.mock.calls).toEqual([[two]])
  pictures.show(null)
  expect(listener).toHaveBeenCalledOnce()

  unmount()
  pictures.show(three)
  expect(listener).toHaveBeenCalledOnce()
})
