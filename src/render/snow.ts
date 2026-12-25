/*
 * Snow as it is drawn in shaders, on the ground around the rooms, over the street and in
 * the windows: see surroundings.ts and shine.ts.
 */

/** Flakes that sway down: so many to a tile, and so fast. It needs `uSeconds`. */
export const FLAKES = /* glsl */ `
  float flakes(vec2 at, float many, float speed) {
    vec2 place = at * many + vec2(0.3 * sin(uSeconds * 0.8 + at.y * 2.0), uSeconds * speed * many * 0.6);
    vec2 cell = floor(place);
    float own = fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5453);
    vec2 middle = 0.25 + 0.5 * vec2(fract(own * 13.0), fract(own * 71.0));
    return step(0.55, own) * smoothstep(0.17, 0.07, length(place - cell - middle));
  }
`
