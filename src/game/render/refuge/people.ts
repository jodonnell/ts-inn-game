import type { BufferGeometry } from "three"
import cook from "./people/cook.bin?url"
import friend from "./people/friend.bin?url"
import mechanic from "./people/mechanic.bin?url"
import mother from "./people/mother.bin?url"
import son from "./people/son.bin?url"
import walker from "./people/walker.bin?url"
import { sculpted } from "./sculpted"

/* All who were sculpted: the two who play, and the four they live with. */

const FILES = {
  ...{ walker, friend },
  ...{ mother, son, mechanic, cook },
} as const
export type Name = keyof typeof FILES
export const NAMES = Object.keys(FILES) as readonly Name[]

const shapes = new Map<Name, BufferGeometry>()

const fromHere = async (name: Name): Promise<ArrayBuffer> => {
  const answer = await fetch(FILES[name])
  if (!answer.ok) throw new Error(`No ${name}: ${answer.status}`)
  return answer.arrayBuffer()
}
/** Gets them all, before anybody is shown. */
export const loadPeople = async (
  read: (name: Name) => Promise<ArrayBuffer> = fromHere,
) => {
  await Promise.all(
    NAMES.map(async (name) => shapes.set(name, sculpted(await read(name)))),
  )
}

/** The same each time. */
export const sculptOf = (name: Name): BufferGeometry => {
  const shape = shapes.get(name)
  if (!shape) throw new Error(`${name} isn't loaded yet`)
  return shape
}
