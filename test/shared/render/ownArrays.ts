import { deserialize, serialize } from "node:v8"

/*
 * In tests with a page, Vitest puts the lists of numbers of that page in the place of Node's
 * own. Filling one from a plain list takes twelve times as long then, and to build the inn in
 * 3D fills thousands. In a browser there are only its own. Import this to have Node's back.
 */

const KINDS = [Float32Array, Uint16Array, Uint32Array, Uint8Array] as const

for (const { name } of KINDS) {
  const kind = globalThis[name as "Float32Array"]
  // What Node reads is always of its own kind.
  const { constructor: value } = deserialize(serialize(new kind(1))) as object
  Object.defineProperty(globalThis, name, {
    ...{ value, configurable: true, writable: true },
  })
}
