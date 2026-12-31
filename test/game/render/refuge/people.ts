import { readFile } from "node:fs/promises"
import { loadPeople } from "@/src/game/render/refuge/people"

/** Has those who were sculpted there, as the page has before it begins. */
export const havePeople = () =>
  loadPeople(async (name) => {
    const { buffer, byteOffset, byteLength } = await readFile(
      `src/game/render/refuge/people/${name}.bin`,
    )
    return buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer
  })
