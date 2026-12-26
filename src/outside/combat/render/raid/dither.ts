import type { Material } from "three"
import { changeShader, replaceIn } from "@/src/shared/render/shaders"

/*
 * Has somebody fade by leaving out more and more dots of them, in a pattern. So they stay
 * solid for the graphics card, and need no other shader in the middle of a walk.
 */

const DOTS = /* glsl */ `
  if ( uShown < 1.0 ) {
    ivec2 dot4 = ivec2( gl_FragCoord.xy ) & 3;
    int mixedUp = dot4.x ^ dot4.y;
    float order = float( ( ( mixedUp & 1 ) << 3 ) | ( ( dot4.y & 1 ) << 2 ) | ( mixedUp & 2 ) | ( ( dot4.y & 2 ) >> 1 ) );
    if ( uShown <= ( order + 0.5 ) / 16.0 ) discard;
  }
`

/** Returns what sets how much of all with this material is drawn, from 0 to 1. */
export const makeFading = (material: Material) => {
  const uShown = { value: 1 }
  changeShader(
    material,
    (before) => `${before} fading`,
    (shader) => {
      shader.uniforms.uShown = uShown
      shader.fragmentShader = replaceIn(
        `uniform float uShown;\n${shader.fragmentShader}`,
        ...(["#include <opaque_fragment>", `${DOTS}\n$&`] as const),
      )
    },
  )
  return (shown: number) => {
    uShown.value = shown
  }
}
