import {
  BufferGeometry,
  Color,
  CustomBlending,
  Float32BufferAttribute,
  LatheGeometry,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
} from "three"
import { join, type Corner, type Corner3 } from "@/src/shared/render/shapes"

/*
 * A small lamp on the front of a machine while it is on: its colour is as full in a dark
 * room as in a bright one, and there is a soft halo of it around the lamp. Both are one
 * shape, so that a lamp is drawn in one go.
 */

/**
 * How far a halo reaches from the middle of its lamp, in how wide that is: less to the
 * sides, where the next lamp is, for them to be counted.
 */
const REACH = { across: 1.65, up: 2.1 }
/** How far before the front of the machine it is: over the panel, and under the lamps. */
const BEFORE = 0.022
/** How much of what is behind it a halo covers, right at its lamp. */
const STRENGTH = 0.85

/** These shapes go by nothing of a room, only by their colour and where in a lamp they are. */
const shining = (
  shape: BufferGeometry,
  radius: number,
  color: Color,
  isHalo: boolean,
): BufferGeometry => {
  const from = shape.toNonIndexed()
  shape.dispose()
  const place = from.getAttribute("position")
  const all = Array.from({ length: place.count }, (_, i) => i)
  return new BufferGeometry()
    .setAttribute("position", place)
    .setAttribute(
      "spot",
      new Float32BufferAttribute(
        all.flatMap((i) => [place.getX(i) / radius, place.getY(i) / radius]),
        2,
      ),
    )
    .setAttribute(
      "tint",
      new Float32BufferAttribute(
        all.flatMap(() => color.toArray()),
        3,
      ),
    )
    .setAttribute(
      "halo",
      new Float32BufferAttribute(
        all.map(() => (isHalo ? 1 : 0)),
        1,
      ),
    )
}

/** A lamp that is on, of this `profile` on a front that faces south, and its halo. */
export const litLamp = (
  at: Corner3,
  profile: readonly Corner[],
  color: number,
): BufferGeometry => {
  const radius = Math.max(...profile.map(([out]) => out))
  const tint = new Color(color)
  const body = new LatheGeometry(
    profile.map(([out, high]) => new Vector2(out, high)),
    20,
  ).rotateX(Math.PI / 2)
  const halo = new PlaneGeometry(
    2 * REACH.across * radius,
    2 * REACH.up * radius,
  ).translate(0, 0, BEFORE)
  // The lamp is drawn over its halo.
  return join([
    shining(halo, radius, tint, true),
    shining(body, radius, tint, false),
  ]).translate(...at)
}

/**
 * What draws all of them. A halo colours what is behind it, as light that is only added
 * would hardly be seen on a white machine.
 */
export const createLampLight = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec2 spot;
      attribute vec3 tint;
      attribute float halo;
      varying vec2 vSpot;
      varying vec3 vTint;
      varying float vHalo;
      void main() {
        vSpot = spot;
        vTint = tint;
        vHalo = halo;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vSpot;
      varying vec3 vTint;
      varying float vHalo;
      void main() {
        float away = length(vSpot);
        float up = away > 0.0 ? abs(vSpot.y) / away : 0.0;
        float reach = mix(${REACH.across.toFixed(3)}, ${REACH.up.toFixed(3)}, up * up);
        float left = clamp((reach - away) / (reach - 1.0), 0.0, 1.0);
        float alpha = vHalo > 0.5 ? ${STRENGTH.toFixed(3)} * left * left : 1.0;
        // Lighter in the middle, as a bulb behind coloured glass
        float heart = vHalo > 0.5 ? 0.0 : 0.45 * (1.0 - smoothstep(0.0, 0.75, away));
        gl_FragColor = vec4(mix(vTint, vec3(1.0), heart), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor *= alpha;
      }
    `,
  })
