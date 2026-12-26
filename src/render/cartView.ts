import { Vector3 } from "three"
import { cartOnFloor, kindsOnCart } from "@/src/sim/cart"
import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { areaRound } from "./areas"
import type { Crowd } from "./crowd"
import { luggageCart } from "./lobbyThings"
import { LUGGAGE_HEIGHTS } from "./luggage"
import { join } from "@/src/shared/render/shapes"
import { toSpace } from "@/src/shared/render/space"
import { groundPushed, toStanding } from "./stairs"
import type { Stage } from "./stage"

/*
 * The luggage cart, where it was left or before who pushes it, and where each piece on it
 * is: two on its deck, one to each side of its hoop, and one on top of each.
 */

/** How high its deck is, and how far the middle of a piece is from the hoop over it. */
const DECK = { up: 0.225, beside: 0.17 }

/** Where a piece of luggage on the cart is drawn, and which way it is turned. */
export type OnCart = Readonly<{
  at: Vector3
  heading: number
  /** The room that it is in the light of, or null if it is in somebody's hands. */
  room: string | null
}>

export const createCartView = (stage: Stage, pusherOf: Crowd["pusherOf"]) => {
  const { config, inn, material, meshOf, materialOf } = stage
  const { cart } = config.luggage
  const shape = join(luggageCart(areaRound(cart.size, config)))
  const mesh = meshOf(shape, "cart")
  mesh.visible = false
  inn.add(mesh)
  /** The room it stands in, or null while it is pushed. */
  let room: string | null = null

  return {
    show(
      { cart: at, ...state }: GameState,
      maps: readonly string[],
      own: string,
    ) {
      const floor = cartOnFloor({ cart: at }, config)
      if (floor) {
        const middle = middleOf(floor)
        room = roomAt(stage.world, middle)
        mesh.visible = maps.includes(room)
        mesh.material = materialOf(room)
        mesh.castShadow = room === own
        mesh.position.copy(toStanding(stage.world, middle, 0, config))
        return
      }
      room = null
      const pusher = at?.kind === "carried" ? pusherOf(at.by) : null
      mesh.visible = pusher !== null && state.players.length > 0
      if (!pusher) return
      const { x, z, heading } = pusher
      const far = cart.ahead / config.unitsPerTile
      mesh.material = material
      mesh.castShadow = false
      /** The point of the map so many tiles ahead of who pushes it. */
      const before = (tiles: number) => ({
        x: (x + tiles * Math.sin(heading)) * config.unitsPerTile,
        y: (z + tiles * Math.cos(heading)) * config.unitsPerTile,
      })
      const long = cart.size.width / config.unitsPerTile
      const ends = [far - long / 2, far + long / 2].map(before)
      const up = groundPushed(stage.world, before(0), ends, config)
      const { x: right, y, z: down } = toSpace(before(far), up, config)
      mesh.position.set(right, y, down)
      // It stays turned as it is once they let go of it.
      mesh.rotation.y = heading
    },
    /** Where each piece is that is on it now, by its id, if the cart is in view. */
    piecesOn(state: GameState): ReadonlyMap<string, OnCart> {
      if (!mesh.visible) return new Map()
      const heading = mesh.rotation.y
      const pieces = kindsOnCart(state)
      return new Map(
        pieces.map(({ id }, i) => {
          const under = pieces[i - 2]
          const up = DECK.up + (under ? LUGGAGE_HEIGHTS[under.kind] : 0)
          const beside = i % 2 === 0 ? DECK.beside : -DECK.beside
          const at = new Vector3(0, up, beside)
            .applyAxisAngle(new Vector3(0, 1, 0), heading)
            .add(mesh.position)
          return [id, { at, heading, room }]
        }),
      )
    },
  }
}
export type CartView = ReturnType<typeof createCartView>
