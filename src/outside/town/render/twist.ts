import {
  MeshDepthMaterial,
  RGBADepthPacking,
  Vector4,
  type Material,
} from "three"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { Plan } from "@/src/outside/town/sim/map/plan"
import {
  MAKES_ROOM,
  movesIn,
  slotsIn,
} from "@/src/outside/town/sim/map/twisted"
import { changeShader, replaceIn } from "@/src/shared/render/shaders"
import { STEM } from "./mason"

/*
 * Moves the places of a town that changes: see sim/map/twisted.ts. All of it is built and lit
 * where it is on the plan, and only as it is drawn each corner goes to where its block is now. A
 * place that goes elsewhere sinks into the ground, with firs closing over it, and comes up again
 * in its new slot.
 */

/** How far down it is when it is gone, in tiles: further than anything is high. */
const DEEP = 14
/** How long it takes to sink, and as long to come up, in seconds */
const TAKES = 1.3
/** Out of every picture */
const NOWHERE = -500
/** What hangs over the edge of a block by no more than this goes with it. */
const OVER = 2

const functions = (many: number) => /* glsl */ `
  uniform vec4 uBlocks[ ${many} ];
  // How far each is moved, and from 0 to 1 whether it is there
  uniform vec4 uMoves[ ${many} ];
  uniform float uForest;
  bool isOver( vec4 area, vec2 at, float about ) {
    return at.x > area.x - about && at.y > area.y - about && at.x < area.z + about && at.y < area.w + about;
  }
  vec3 moveOf( vec2 at, vec3 stem ) {
    // Each corner of a tree knows it a bit differently, and all of them have to go together.
    stem.xy = floor( stem.xy * 20.0 + 0.5 ) / 20.0;
    // One way out alone, as some graphics cards warn of more.
    vec3 move = vec3( 0.0, ${NOWHERE}.0, 0.0 );
    if ( at.x > uForest - 0.5 ) {
      float sinks = 0.0;
      if ( stem.z > 0.5 )
        for ( int i = 0; i < ${many}; i ++ )
          if ( isOver( uBlocks[ i ] + uMoves[ i ].xyxy, stem.xy - vec2( uForest, 0.0 ), ${MAKES_ROOM.toFixed(2)} ) )
            sinks = max( sinks, uMoves[ i ].z );
      move = vec3( - uForest, sinks > 0.99 ? ${NOWHERE}.0 : - ${DEEP}.0 * sinks, 0.0 );
    } else {
      bool isFound = false;
      for ( int by = 0; by <= ${OVER}; by ++ )
        for ( int i = 0; i < ${many}; i ++ )
          if ( ! isFound && isOver( uBlocks[ i ], at, float( by ) ) ) {
            isFound = true;
            move = vec3( uMoves[ i ].x, uMoves[ i ].z < 0.01 ? ${NOWHERE}.0 : - ${DEEP}.0 * ( 1.0 - uMoves[ i ].z ), uMoves[ i ].y );
          }
    }
    return move;
  }
  // The other way round, for who walks in the world: where on the plan they are
  vec2 onPlan( vec2 at ) {
    vec2 plan = at + vec2( uForest, 0.0 );
    for ( int i = 0; i < ${many}; i ++ )
      if ( isOver( uBlocks[ i ] + uMoves[ i ].xyxy, at, 0.0 ) ) plan = at - uMoves[ i ].xy;
    return plan;
  }
`

type Twists = NonNullable<Plan["twists"]>

/** What a corner there goes with, as the shader has it: -1 is the forest, and undefined is not drawn. */
export const partAt = ({ blocks, from }: Twists, x: number, z: number) => {
  if (x > from - 0.5) return -1
  for (let by = 0; by <= OVER; by += 1) {
    const i = blocks.findIndex(
      ({ x: left, y: top, width, depth }) =>
        x > left - by &&
        z > top - by &&
        x < left + width + by &&
        z < top + depth + by,
    )
    if (i >= 0) return i
  }
}

export const createTwist = ({ blocks, from }: Twists) => {
  const code = functions(blocks.length)
  const uniforms = {
    uBlocks: {
      value: blocks.map(
        ({ x, y, width, depth }) => new Vector4(x, y, x + width, y + depth),
      ),
    },
    uMoves: { value: blocks.map(() => new Vector4()) },
    uForest: { value: from },
  }
  const moves = uniforms.uMoves.value
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  changeShader(
    depth,
    (before) => `${before} twisted ${blocks.length}`,
    (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = replaceIn(
        `attribute vec4 kind;\n${code}\n${shader.vertexShader}`,
        "#include <project_vertex>",
        /* glsl */ `
        vec3 stem = vec3( 0.0 );
        if ( kind.w >= ${STEM.from}.0 )
          stem = vec3( position.xz - ( kind.zw - vec2( ${STEM.x}.0, ${STEM.z}.0 ) ) * ${STEM.step}, 1.0 );
        transformed += moveOf( transformed.xz, stem );
        $&`,
      )
    },
  )
  let last: MapId | undefined

  return {
    /** For the shadows of all that a mason has built. */
    depth,
    /** Has what is built on the plan be drawn where its block is. */
    move: <Any extends Material>(material: Any, isMasons = true): Any => {
      changeShader(
        material,
        (before) => `${before} twisted ${blocks.length}`,
        (shader) => {
          Object.assign(shader.uniforms, uniforms)
          shader.vertexShader = replaceIn(
            `${code}\nvarying vec3 vMoved;\n${shader.vertexShader}`,
            "#include <project_vertex>",
            /* glsl */ `
            vMoved = moveOf( vTown.xz, ${isMasons ? "vStem" : "vec3( 0.0 )"} );
            transformed += vMoved;
            ${isMasons ? "vStem.xy += vMoved.xz;" : ""}
            $&`,
          )
          // Who is before or behind something goes by where they are in the world.
          shader.fragmentShader = isMasons
            ? ["uHero", "uShown[ i ]"].reduce(
                (code, who) =>
                  replaceIn(code, `vTown - ${who}`, `vTown + vMoved - ${who}`),
                `varying vec3 vMoved;\n${shader.fragmentShader}`,
              )
            : shader.fragmentShader
        },
      )
      return material
    },
    /** Has who walks in the world be in the light that there is where they are on the plan. */
    walkIn: <Any extends Material>(material: Any): Any => {
      changeShader(
        material,
        (before) => `${before} in twisted ${blocks.length}`,
        (shader) => {
          Object.assign(shader.uniforms, uniforms)
          shader.vertexShader = replaceIn(
            `${code}\n${shader.vertexShader}`,
            "#include <project_vertex>",
            "vTown.xz = onPlan( vTown.xz );\n$&",
          )
        },
      )
      return material
    },
    /** How far a house of the plan is moved now, in tiles. */
    moveOf(x: number, z: number) {
      const i = blocks.findIndex(
        ({ x: left, y, width, depth: deep }) =>
          x >= left && z >= y && x < left + width && z < y + deep,
      )
      return i < 0 ? { x: -from, z: 0 } : { x: moves[i].x, z: moves[i].y }
    },
    /** Has the places go to where they are on this map: at once the first time. */
    show(map: MapId | undefined, seconds: number) {
      if (!map?.startsWith("twisted ")) return
      const to = movesIn(map as Parameters<typeof slotsIn>[0])
      to.forEach(({ x, y }, i) => {
        const move = moves[i]
        if (last === undefined) return void move.set(x, y, 1, 0)
        const isThere = move.x === x && move.y === y
        const by = seconds / TAKES
        move.z = Math.max(0, Math.min(1, move.z + (isThere ? by : -by)))
        if (move.z === 0 && !isThere) move.set(x, y, 0, 0)
      })
      last = map
    },
    dispose: () => depth.dispose(),
  }
}
export type Twist = ReturnType<typeof createTwist>
