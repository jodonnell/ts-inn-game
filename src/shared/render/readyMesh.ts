import { Mesh, type BufferGeometry, type Material } from "three"

/** Which shadows something has a part in. */
type Shadows = Readonly<{ casts?: boolean; receives?: boolean }>
/** Of what is solid, and lit as everything around it */
export const SHADED: Shadows = { casts: true, receives: true }

/** Has a mesh ready to be drawn at any time, by this name. */
export const makeReady = <Any extends Mesh>(
  mesh: Any,
  name: string,
  { casts = false, receives = false }: Shadows = {},
): Any => {
  mesh.name = name
  mesh.castShadow = casts
  mesh.receiveShadow = receives
  // So that the graphics card can take it in before it is in view.
  mesh.frustumCulled = false
  return mesh
}

/** A mesh of this shape that is ready to be drawn at any time. */
export const readyMesh = (
  shape: BufferGeometry,
  material: Material,
  name: string,
  shadows?: Shadows,
) => makeReady(new Mesh(shape, material), name, shadows)
