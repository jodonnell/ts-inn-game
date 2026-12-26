import { Box3, type Object3D } from "three"

/*
 * Things in the inn as it was shown last, for tests that look at many pictures in a row.
 * To look through the whole inn for each picture, or to work out where everything in it
 * is, takes far longer than to show it: these look only at what a test asks for.
 */

const isIn = (scene: Object3D, thing: Object3D | null): boolean =>
  thing === scene || (thing !== null && isIn(scene, thing.parent))

/** Finds things by their name, and looks through all only for what it hasn't found before. */
export const finderIn = (scene: Object3D) => {
  const found = new Map<string, Object3D>()
  return <T extends Object3D>(name: string): T => {
    const known = found.get(name)
    if (known?.name === name && isIn(scene, known)) return known as T
    const thing = scene.getObjectByName(name)!
    found.set(name, thing)
    return thing as T
  }
}

/** How much room a thing takes up where it is now. Other places work themselves out. */
export const boxAround = (thing: Object3D, isPrecise = true): Box3 => {
  thing.updateWorldMatrix(true, true)
  return new Box3().setFromObject(thing, isPrecise)
}
