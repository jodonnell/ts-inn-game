import type { Object3D } from "three"

/** The names of everything that is shown, in alphabetical order. */
export const shownIn = (scene: Object3D) => {
  const names: string[] = []
  scene.traverseVisible((object) => {
    if (object.name) names.push(object.name)
  })
  return names.sort()
}
