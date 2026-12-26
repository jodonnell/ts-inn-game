import { BufferAttribute, type BufferGeometry } from "three"
import { join } from "@/src/shared/render/shapes"

/**
 * Several shapes in one, for one mesh to draw, of which each can be hidden. So many small
 * things that come and go are as quick to draw as one.
 */
export const createPatchwork = (
  pieces: readonly Readonly<{ id: string; shape: BufferGeometry }>[],
) => {
  let end = 0
  const spans = pieces.map(({ id, shape }) => {
    const from = end
    end += shape.getAttribute("position").count
    return { id, from, count: end - from }
  })
  const shape = join(pieces.map((piece) => piece.shape))
  const position = shape.getAttribute("position") as BufferAttribute
  const all = position.array.slice()
  const hidden = new Set<string>()
  return {
    shape,
    /** Shows those that are to be seen. Only what changed is sent to the graphics card. */
    show(isSeen: (id: string) => boolean) {
      for (const { id, from, count } of spans) {
        if (hidden.has(id) !== isSeen(id)) continue
        const [start, stop] = [from * 3, (from + count) * 3]
        if (isSeen(id)) {
          hidden.delete(id)
          position.array.set(all.subarray(start, stop), start)
        } else {
          hidden.add(id)
          // With all its corners in one place, there is nothing of it to draw.
          for (let i = start; i < stop; i += 1)
            position.array[i] = all[start + ((i - start) % 3)]
        }
        position.addUpdateRange(start, stop - start)
        position.needsUpdate = true
      }
    },
  }
}
